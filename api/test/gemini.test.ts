import { afterEach, describe, expect, it, vi } from "vitest";
import { GEMINI_BUDGET, type GeminiBudgetStatus } from "../src/config/budget";
import { remainingGeminiAllowance } from "../src/services/budget";
import {
  enrichSourceWithGemini,
  estimateGeminiCostUsd,
  isGeminiConfigured,
} from "../src/services/gemini";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("Gemini configuration & budget cap", () => {
  it("validates GEMINI_API_KEY configuration", () => {
    expect(isGeminiConfigured(undefined)).toBe(false);
    expect(isGeminiConfigured("")).toBe(false);
    expect(isGeminiConfigured("AIza_replace_me")).toBe(false);
    expect(isGeminiConfigured("AIzaSyTestRealLookingKey12345")).toBe(true);
  });

  it("records $0 cost on Gemini free tier", () => {
    const cost = estimateGeminiCostUsd(1000, 400);
    expect(cost).toBe(0);
  });

  it("enforces daily free-tier request cap and emergency stop", () => {
    const base: GeminiBudgetStatus = {
      date: "2027-01-01",
      requestsUsed: 5,
      requestsCap: GEMINI_BUDGET.maxRequestsDaily,
      inputTokensUsed: 5000,
      outputTokensUsed: 2000,
      estimatedSpendUsd: 0,
      dailyCapUsd: GEMINI_BUDGET.dailyCapUsd,
      emergencyStop: false,
      budgetExhausted: false,
    };
    expect(remainingGeminiAllowance(base)).toBe(20);

    expect(
      remainingGeminiAllowance({
        ...base,
        requestsUsed: GEMINI_BUDGET.maxRequestsDaily,
        budgetExhausted: true,
      })
    ).toBe(0);

    expect(
      remainingGeminiAllowance({
        ...base,
        emergencyStop: true,
        budgetExhausted: true,
      })
    ).toBe(0);
  });
});

describe("enrichSourceWithGemini", () => {
  it("parses structured JSON, cleans text, and computes token cost", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      summary:
                        "**RBI** kept the _repo rate_ unchanged at 6.50% in December 2026.",
                      key_facts: [
                        "RBI maintained the policy repo rate at 6.50% in December 2026.",
                        "Incomplete fragment...",
                      ],
                      exam_notes: [
                        {
                          exam: "UPSC",
                          why_it_matters:
                            "Relevant to GS-III Monetary Policy and inflation targeting.",
                          analytical_angle:
                            "Evaluate the balance between inflation control and GDP growth.",
                        },
                        {
                          exam: "Banking",
                          why_it_matters:
                            "Impacts bank lending rates and liquidity management.",
                          analytical_angle:
                            "Understand how repo rate changes transmit to MCLR.",
                        },
                      ],
                    }),
                  },
                ],
              },
            },
          ],
          usageMetadata: {
            promptTokenCount: 500,
            candidatesTokenCount: 200,
          },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
    );
    vi.stubGlobal("fetch", fetchMock);

    const res = await enrichSourceWithGemini({
      apiKey: "AIzaSyTestRealLookingKey12345",
      headline: "RBI Policy Review*",
      sourceText: "RBI kept repo rate at 6.50%.",
      publisher: "rbi.org.in",
      publishedAt: "2026-12-31",
      targets: [
        { exam: "UPSC", subject: "Economy" },
        { exam: "Banking", subject: "Monetary Policy" },
      ],
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toContain("/models/gemini-2.5-flash:generateContent");
    expect((init.headers as Record<string, string>)["x-goog-api-key"]).toBe(
      "AIzaSyTestRealLookingKey12345"
    );

    expect(res.summary).toBe(
      "RBI kept the repo rate unchanged at 6.50% in December 2026."
    );
    expect(res.keyFacts).toEqual([
      "RBI maintained the policy repo rate at 6.50% in December 2026.",
    ]);
    expect(res.notesByExam.UPSC?.whyItMatters).toContain("GS-III Monetary Policy");
    expect(res.notesByExam.Banking?.analyticalAngle).toContain("MCLR");
    expect(res.inputTokens).toBe(500);
    expect(res.outputTokens).toBe(200);
    expect(res.estimatedCostUsd).toBe(0);
  });

  it("throws on upstream Gemini HTTP errors so callers can fall back", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(new Response("Quota exceeded", { status: 429 }))
    );

    await expect(
      enrichSourceWithGemini({
        apiKey: "AIzaSyTestRealLookingKey12345",
        headline: "RBI Policy Review",
        sourceText: "RBI kept repo rate at 6.50%.",
        publisher: "rbi.org.in",
        publishedAt: "2026-12-31",
        targets: [{ exam: "UPSC", subject: "Economy" }],
      })
    ).rejects.toThrow("Gemini API failed with status 429");
  });
});
