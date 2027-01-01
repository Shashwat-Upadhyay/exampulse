import { z } from "zod";
import { GEMINI_BUDGET } from "../config/budget";
import { EXAM_CONFIGS } from "../config/exams";
import { cleanSourceText } from "../lib/html";
import type { ExamId } from "../types/domain";
import { extractCompleteKeyFacts } from "./briefBuilder";

const GEMINI_BASE_URL = "https://generativelanguage.googleapis.com/v1beta/models";
const GEMINI_TIMEOUT_MS = 12000;

const GeminiExamNoteSchema = z.object({
  exam: z.string(),
  why_it_matters: z.string().default(""),
  analytical_angle: z.string().default(""),
});

const GeminiEnrichmentPayloadSchema = z.object({
  summary: z.string().min(20),
  key_facts: z.array(z.string()).max(4).default([]),
  exam_notes: z.array(GeminiExamNoteSchema).default([]),
});

export interface GeminiExamTarget {
  exam: ExamId;
  subject: string;
}

export interface GeminiEnrichmentResult {
  summary: string;
  keyFacts: string[];
  notesByExam: Partial<
    Record<ExamId, { whyItMatters: string; analyticalAngle: string }>
  >;
  model: string;
  inputTokens: number;
  outputTokens: number;
  estimatedCostUsd: number;
}

export function isGeminiConfigured(apiKey?: string): boolean {
  const trimmed = apiKey?.trim();
  return Boolean(
    trimmed &&
      trimmed !== "AIza_replace_me" &&
      trimmed.length > 10
  );
}

export function estimateGeminiCostUsd(
  inputTokens: number,
  outputTokens: number
): number {
  const inCost =
    (Math.max(0, inputTokens) / 1_000_000) * GEMINI_BUDGET.inputPricePer1MTokensUsd;
  const outCost =
    (Math.max(0, outputTokens) / 1_000_000) * GEMINI_BUDGET.outputPricePer1MTokensUsd;
  return Number((inCost + outCost).toFixed(6));
}

export async function enrichSourceWithGemini(params: {
  apiKey: string;
  model?: string;
  headline: string;
  sourceText: string;
  publisher: string;
  publishedAt: string;
  targets: GeminiExamTarget[];
}): Promise<GeminiEnrichmentResult> {
  const model = params.model?.trim() || GEMINI_BUDGET.defaultModel;
  const cleanHeadline = cleanSourceText(params.headline, { isTitle: true });
  const cleanBody = cleanSourceText(params.sourceText).slice(0, 3500);

  const targetLines = params.targets
    .map((t) => {
      const cfg = EXAM_CONFIGS[t.exam];
      const hasMains = t.exam === "UPSC" || t.exam === "MPSC";
      return `- ${t.exam} (${cfg?.name ?? t.exam}) / Subject: ${t.subject} (${
        hasMains ? "Prelims & Mains GS" : "Objective / Descriptive & Interview"
      })`;
    })
    .join("\n");

  const prompt = [
    "You are an expert competitive exam analyst for Indian civil service, banking, and SSC exams.",
    "Using ONLY the source facts below (never invent numbers, dates, bodies, or claims not present in the source), return a JSON object with:",
    '1. "summary": 2-3 concise, neutral factual sentences summarizing what happened.',
    '2. "key_facts": up to 3 complete, self-contained factual sentences (preferring figures, rates, dates, or official decisions). Return [] if none are clear.',
    '3. "exam_notes": for each target exam listed below, an object { "exam": "<EXAM_ID>", "why_it_matters": "<1-2 concise sentences on syllabus relevance>", "analytical_angle": "<1-2 sentences on policy/regulatory/exam perspective; do NOT mention Mains for Banking/SSC>" }.',
    "",
    `Headline: ${cleanHeadline}`,
    `Publisher: ${params.publisher}`,
    `Published date: ${params.publishedAt}`,
    `Source text: ${cleanBody}`,
    "",
    "Target exams:",
    targetLines,
  ].join("\n");

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), GEMINI_TIMEOUT_MS);

  let response: Response;
  try {
    response = await fetch(
      `${GEMINI_BASE_URL}/${encodeURIComponent(model)}:generateContent`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": params.apiKey.trim(),
        },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.2,
            responseMimeType: "application/json",
          },
        }),
        signal: controller.signal,
      }
    );
  } finally {
    clearTimeout(timer);
  }

  if (!response.ok) {
    throw new Error(`Gemini API failed with status ${response.status}`);
  }

  const rawJson = (await response.json()) as {
    candidates?: Array<{
      content?: { parts?: Array<{ text?: string }> };
    }>;
    usageMetadata?: {
      promptTokenCount?: number;
      candidatesTokenCount?: number;
    };
  };

  const textPart =
    rawJson.candidates?.[0]?.content?.parts
      ?.map((p) => p.text ?? "")
      .join("")
      .trim() ?? "";

  if (!textPart) {
    throw new Error("Gemini API returned an empty response");
  }

  const parsedJson = JSON.parse(textPart) as unknown;
  const validated = GeminiEnrichmentPayloadSchema.parse(parsedJson);

  const summary = cleanSourceText(validated.summary);
  const cleanedFacts = extractCompleteKeyFacts("", validated.key_facts);
  const keyFacts =
    cleanedFacts.length > 0 ? cleanedFacts : extractCompleteKeyFacts(summary);

  const notesByExam: GeminiEnrichmentResult["notesByExam"] = {};
  for (const note of validated.exam_notes) {
    const matchedTarget = params.targets.find(
      (t) => t.exam.toLowerCase() === note.exam.trim().toLowerCase()
    );
    if (!matchedTarget) continue;
    notesByExam[matchedTarget.exam] = {
      whyItMatters: cleanSourceText(note.why_it_matters),
      analyticalAngle: cleanSourceText(note.analytical_angle),
    };
  }

  const inputTokens =
    rawJson.usageMetadata?.promptTokenCount ?? Math.ceil(prompt.length / 4);
  const outputTokens =
    rawJson.usageMetadata?.candidatesTokenCount ?? Math.ceil(textPart.length / 4);
  const estimatedCostUsd = estimateGeminiCostUsd(inputTokens, outputTokens);

  return {
    summary,
    keyFacts,
    notesByExam,
    model,
    inputTokens,
    outputTokens,
    estimatedCostUsd,
  };
}
