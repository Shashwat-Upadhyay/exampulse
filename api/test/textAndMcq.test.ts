import { describe, expect, it } from "vitest";
import { cleanSourceText } from "../src/lib/html";
import {
  buildDeterministicBrief,
  buildQuestionsFromItems,
  extractCompleteKeyFacts,
  isTemplateAnalysisText,
  isTemplateAnalyticalAngle,
  sanitizeBriefResponse,
} from "../src/services/briefBuilder";
import type { BriefResponse, NormalizedSource } from "../src/types/domain";

describe("cleanSourceText", () => {
  it("strips Markdown formatting while preserving numbers and meaning", () => {
    const raw =
      "### Monetary Policy: **RBI** kept the `repo rate` unchanged at _6.50%_ and __CPI__ forecast at 4.5%.";
    expect(cleanSourceText(raw)).toBe(
      "Monetary Policy: RBI kept the repo rate unchanged at 6.50% and CPI forecast at 4.5%."
    );
  });

  it("removes footnote asterisks in titles and stray ellipsis joins", () => {
    expect(
      cleanSourceText("Cabinet approves Green Hydrogen Mission*", {
        isTitle: true,
      })
    ).toBe("Cabinet approves Green Hydrogen Mission");

    expect(
      cleanSourceText("GDP grew 7.2% in Q3...inflation eased to 4.8%.")
    ).toBe("GDP grew 7.2% in Q3 inflation eased to 4.8%.");
  });

  it("preserves underscores inside http/https URLs", () => {
    const raw =
      "Read **full report** at https://pib.gov.in/press_release_2026?doc_id=12_34 for _details_.";
    expect(cleanSourceText(raw)).toBe(
      "Read full report at https://pib.gov.in/press_release_2026?doc_id=12_34 for details."
    );
  });
});

describe("extractCompleteKeyFacts", () => {
  it("keeps only complete, self-contained sentences and prefers figures or decisions", () => {
    const text =
      "However, this may change soon. RBI maintained the repo rate at 6.5% on 31 December 2026. Sign in to read more. Truncated snippet ending...";
    const facts = extractCompleteKeyFacts(text);
    expect(facts).toEqual([
      "RBI maintained the repo rate at 6.5% on 31 December 2026.",
    ]);
  });

  it("returns an empty list when no complete self-contained sentence exists", () => {
    const facts = extractCompleteKeyFacts(
      "short fragment... It depends on the next meeting..."
    );
    expect(facts).toEqual([]);
  });
});

describe("buildQuestionsFromItems (factual MCQs)", () => {
  const makeSource = (
    id: string,
    title: string,
    excerpt: string
  ): NormalizedSource => ({
    id,
    title,
    url: `https://rbi.org.in/${id}`,
    domain: "rbi.org.in",
    publisher: "RBI",
    published_at: "2026-12-31",
    excerpt,
    extracted_json: null,
    fetched_at: "2026-12-31T08:00:00Z",
    verification_status: "excerpt_only",
  });

  it("creates factual MCQs with 4 same-type options, 1 correct, and never uses 'unrelated source'", () => {
    const sources: NormalizedSource[] = [
      makeSource(
        "s1",
        "Monetary Policy Review*",
        "RBI maintained the policy repo rate at 6.50% during the December review."
      ),
      makeSource(
        "s2",
        "Rural Credit Allocation",
        "NABARD announced a Rs 1,200 crore refinance facility for rural cooperative banks."
      ),
      makeSource(
        "s3",
        "Market Regulation Update",
        "SEBI amended the disclosure norms for listed debt securities in India."
      ),
    ];

    const brief = buildDeterministicBrief({
      exam: "UPSC",
      subject: "Economy",
      window: "24h",
      sources,
    });

    expect(brief.questions.length).toBe(3);

    // Rate MCQ: all 4 options must be percentages, one equal to 6.50%
    const q1 = brief.questions[0];
    expect(q1.options).toHaveLength(4);
    expect(q1.options.every((o) => /^\d+\.\d{2}%$/.test(o))).toBe(true);
    expect(q1.options[q1.answer_index]).toBe("6.50%");

    // Monetary MCQ: all 4 options must be Rs ... crore
    const q2 = brief.questions[1];
    expect(q2.options).toHaveLength(4);
    expect(q2.options.every((o) => /^Rs [\d,]+ crore$/.test(o))).toBe(true);
    expect(q2.options[q2.answer_index]).toBe("Rs 1,200 crore");

    // Body MCQ: all 4 options must be financial regulators
    const q3 = brief.questions[2];
    expect(q3.options).toHaveLength(4);
    expect(q3.options[q3.answer_index]).toBe("SEBI");
    expect(
      q3.options.every((o) =>
        ["RBI", "SEBI", "NABARD", "IRDAI", "PFRDA", "NPCI"].includes(o)
      )
    ).toBe(true);

    for (const q of brief.questions) {
      expect(q.options.join(" ")).not.toMatch(/unrelated source/i);
    }
  });

  it("shuffles options deterministically rather than always placing the answer at index 0", () => {
    const items = Array.from({ length: 6 }, (_, i) => ({
      id: `item-${i}`,
      headline: `Policy Note ${i}`,
      what_happened: `RBI set the benchmark rate at ${(5.5 + i * 0.25).toFixed(2)}% in the review meeting.`,
      why_it_matters: "",
      exam: "Banking" as const,
      subject: "Monetary Policy",
      syllabus_tags: ["Banking"],
      prelims_facts: [
        `RBI set the benchmark rate at ${(5.5 + i * 0.25).toFixed(2)}% in the review meeting.`,
      ],
      mains_angle: "",
      source_title: `Policy Note ${i}`,
      source_url: `https://rbi.org.in/${i}`,
      source_domain: "rbi.org.in",
      publisher: "RBI",
      published_at: "2026-12-31",
      fetched_at: "2026-12-31T08:00:00Z",
      verification_status: "excerpt_only" as const,
    }));

    const questions = buildQuestionsFromItems("Banking", "Monetary Policy", items);
    const indices = new Set(questions.map((q) => q.answer_index));
    expect(indices.size).toBeGreaterThan(1);
  });

  it("returns no MCQs when no verifiable factual question can be formed", () => {
    const brief = buildDeterministicBrief({
      exam: "UPSC",
      subject: "Economy",
      window: "24h",
      sources: [
        makeSource(
          "s-empty",
          "General Commentary",
          "Officials discussed broad perspectives on regional cooperation."
        ),
      ],
    });
    expect(brief.questions).toEqual([]);
  });
});

describe("Template suppression & cached brief sanitization", () => {
  it("detects and removes template analysis and analytical angle from cached briefs", () => {
    const templateWhy = "UPSC CSE (Economy): Relevant to Monetary Policy, Fiscal Policy.";
    const templateAngle =
      "Analyze the policy, regulatory, or institutional implications of this development for UPSC CSE (Economy).";

    expect(isTemplateAnalysisText(templateWhy)).toBe(true);
    expect(isTemplateAnalyticalAngle(templateAngle)).toBe(true);

    const legacyBrief: BriefResponse = {
      id: "legacy-1",
      exam: "UPSC",
      subject: "Economy",
      date_window: "24h",
      title: "UPSC CSE Daily Brief: Economy*",
      generation_mode: "shared_ingestion",
      cached: true,
      retrieved_at: "2026-12-31T08:00:00Z",
      items: [
        {
          id: "i1",
          headline: "### **RBI** Policy Update*",
          what_happened: "RBI kept the _repo rate_ at 6.50%...for growth.",
          why_it_matters: templateWhy,
          exam: "UPSC",
          subject: "Economy",
          syllabus_tags: ["UPSC CSE"],
          prelims_facts: ["RBI kept the _repo rate_ at 6.50%...for growth."],
          mains_angle: templateAngle,
          source_title: "RBI Policy Update*",
          source_url: "https://rbi.org.in/press_1",
          source_domain: "rbi.org.in",
          publisher: "RBI",
          published_at: "2026-12-31",
          fetched_at: "2026-12-31T08:00:00Z",
          verification_status: "excerpt_only",
        },
      ],
      questions: [
        {
          id: "old-q",
          question_type: "prelims_mcq",
          question_text: "Old question",
          options: ["Economy — rbi.org.in", "History — unrelated source", "a", "b"],
          answer_index: 0,
          explanation: "Old",
          source_url: "https://rbi.org.in/press_1",
        },
      ],
      videos: [],
    };

    const cleaned = sanitizeBriefResponse(legacyBrief);
    expect(cleaned.title).toBe("UPSC CSE Daily Brief: Economy");
    expect(cleaned.items[0].headline).toBe("RBI Policy Update");
    expect(cleaned.items[0].what_happened).toBe("RBI kept the repo rate at 6.50% for growth.");
    expect(cleaned.items[0].why_it_matters).toBe("");
    expect(cleaned.items[0].mains_angle).toBe("");
    expect(cleaned.questions.length).toBe(1);
    expect(cleaned.questions[0].options.join(" ")).not.toMatch(/unrelated source/i);
  });
});
