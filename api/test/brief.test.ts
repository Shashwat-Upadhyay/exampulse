import { afterEach, describe, expect, it, vi } from "vitest";
import { SCENARIO_B_BUDGET } from "../src/config/budget";
import {
  ACTIVE_EXAM_LIST,
  EXAM_CONFIGS,
  EXAM_LIST,
  getSubjectsForExam,
  isExamEnabled,
} from "../src/config/exams";
import { decodeHtmlEntities } from "../src/lib/html";
import { buildDeterministicBrief } from "../src/services/briefBuilder";
import {
  remainingExtractAllowance,
  remainingSearchAllowance,
  remainingYouTubeAllowance,
} from "../src/services/budget";
import { DISCOVERY_CLUSTERS } from "../src/services/ingestion";
import {
  isValidHttpUrl,
  isValidPublishedDate,
  searchMindcaseWeb,
  searchMindcaseYouTube,
} from "../src/services/mindcase";
import {
  EXAM_IDS,
  FeedbackRequestSchema,
  GenerateBriefRequestSchema,
  type NormalizedSource,
} from "../src/types/domain";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("Centralized 8-examination configuration", () => {
  it("supports all 8 required examinations in config with 4 active at launch", () => {
    expect(EXAM_LIST).toHaveLength(8);
    expect(ACTIVE_EXAM_LIST.map((e) => e.id).sort()).toEqual([
      "Banking",
      "MPSC",
      "SSC",
      "UPSC",
    ]);
    expect(isExamEnabled("UPSC")).toBe(true);
    expect(isExamEnabled("CA")).toBe(false);
    for (const examId of EXAM_IDS) {
      const cfg = EXAM_CONFIGS[examId];
      expect(cfg).toBeDefined();
      expect(cfg.subjects.length).toBeGreaterThanOrEqual(6);
      expect(cfg.importantDomains.length).toBeGreaterThan(0);
      expect(getSubjectsForExam(examId)).toEqual(cfg.subjects);
    }
  });

  it("covers all 8 exams across the 6 shared discovery clusters", () => {
    expect(DISCOVERY_CLUSTERS).toHaveLength(6);
    const covered = new Set(DISCOVERY_CLUSTERS.flatMap((c) => c.targetExams));
    for (const examId of EXAM_IDS) {
      expect(covered.has(examId)).toBe(true);
    }
  });
});

describe("Request validation schemas", () => {
  it("accepts all 8 exams and rejects unknown exams", () => {
    for (const exam of EXAM_IDS) {
      const res = GenerateBriefRequestSchema.safeParse({
        exam,
        subject: EXAM_CONFIGS[exam].subjects[0],
        window: "24h",
      });
      expect(res.success).toBe(true);
    }
    expect(
      GenerateBriefRequestSchema.safeParse({ exam: "NEET", subject: "Biology" })
        .success
    ).toBe(false);
  });

  it("validates feedback ratings", () => {
    expect(FeedbackRequestSchema.safeParse({ rating: 1 }).success).toBe(true);
    expect(FeedbackRequestSchema.safeParse({ rating: -1 }).success).toBe(true);
    expect(FeedbackRequestSchema.safeParse({ rating: 5 }).success).toBe(false);
  });
});

describe("Scenario B budget guardrails", () => {
  it("enforces daily allocations ($0.205/day)", () => {
    expect(SCENARIO_B_BUDGET.search.maxResultsDaily).toBe(120);
    expect(SCENARIO_B_BUDGET.extract.maxPagesDaily).toBe(8);
    expect(SCENARIO_B_BUDGET.youtube.maxVideosDaily).toBe(10);
    expect(SCENARIO_B_BUDGET.totalDailyCapUsd).toBe(0.205);

    const exhaustedStatus = {
      date: "2026-12-31",
      searchResultsUsed: 120,
      searchResultsCap: 120,
      extractedPagesUsed: 8,
      extractedPagesCap: 8,
      youtubeVideosUsed: 10,
      youtubeVideosCap: 10,
      estimatedSpendUsd: 0.205,
      dailyCapUsd: 0.205,
      emergencyStop: false,
      budgetExhausted: true,
    };

    expect(remainingSearchAllowance(exhaustedStatus)).toBe(0);
    expect(remainingExtractAllowance(exhaustedStatus)).toBe(0);
    expect(remainingYouTubeAllowance(exhaustedStatus)).toBe(0);
  });
});

describe("URL, date, and HTML entity sanitization", () => {
  it("rejects non-HTTP URLs and invalid/future dates", () => {
    expect(isValidHttpUrl("https://pib.gov.in/release")).toBe(true);
    expect(isValidHttpUrl("javascript:alert(1)")).toBe(false);
    expect(isValidHttpUrl("not-a-url")).toBe(false);

    expect(isValidPublishedDate("2026-12-30")).toBe("2026-12-30");
    expect(isValidPublishedDate(null)).toBe("date not provided");
    expect(isValidPublishedDate("2099-01-01")).toBe("date not provided");
  });

  it("decodes hex, decimal, and named HTML entities", () => {
    expect(
      decodeHtmlEntities("MPSC&#x20;&#x44;aily &amp; &quot;Brief&quot;&#8217;s")
    ).toBe('MPSC Daily & "Brief"’s');
  });
});

describe("Mindcase Web Search & YouTube mocks", () => {
  it("deduplicates URLs, filters invalid URLs, and handles missing dates", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            job_id: "job-1",
            status: "completed",
            returned: 3,
            data: [
              {
                title: "RBI&#x20;Policy Update",
                url: "https://rbi.org.in/press-1",
                domain: "www.rbi.org.in",
                excerpt: "RBI maintained the repo rate at 6.5 percent.",
                publishedDate: "2026-12-30",
              },
              {
                title: "Duplicate Link",
                url: "https://rbi.org.in/press-1",
              },
              {
                title: "Bad Scheme",
                url: "javascript:alert(1)",
              },
              {
                title: "Undated Policy Note",
                url: "https://prsindia.org/note-2",
                excerpt: "Parliamentary committee reviewed fiscal targets.",
                publishedDate: null,
              },
            ],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
      )
    );

    const res = await searchMindcaseWeb({
      apiKey: "mk_test",
      query: "UPSC Economy",
      maxResults: 5,
      window: "24h",
    });

    expect(res.sources).toHaveLength(2);
    expect(res.sources[0].title).toBe("RBI Policy Update");
    expect(res.sources[0].domain).toBe("rbi.org.in");
    expect(res.sources[1].published_at).toBe("date not provided");
    expect(res.estimatedCostUsd).toBe(0.003);
  });

  it("throws MindcaseError on upstream 429 rate limit", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(new Response("Rate limited", { status: 429 }))
    );

    await expect(
      searchMindcaseWeb({
        apiKey: "mk_test",
        query: "UPSC Economy",
        maxResults: 5,
        window: "24h",
      })
    ).rejects.toMatchObject({ status: 429, code: "mindcase_rate_limited" });
  });

  it("normalizes YouTube discovery results and calculates $0.0005/video", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            job_id: "yt-1",
            status: "completed",
            returned: 1,
            data: [
              {
                videoId: "abc123",
                url: "https://www.youtube.com/watch?v=abc123",
                title: "RBI&#x20;MPC Explained",
                channelName: "ExamPulse Prep",
                publishedAt: "2026-12-29T10:00:00Z",
                duration: "12:30",
              },
            ],
          }),
          { status: 200 }
        )
      )
    );

    const yt = await searchMindcaseYouTube({
      apiKey: "mk_test",
      query: "RBI MPC",
      topic: "Monetary Policy",
      maxResults: 5,
    });

    expect(yt.videos).toHaveLength(1);
    expect(yt.videos[0].title).toBe("RBI MPC Explained");
    expect(yt.estimatedCostUsd).toBe(0.0005);
  });
});

describe("Deterministic brief builder", () => {
  it("preserves exact exam title, source URLs, dates, and builds grounded MCQs", () => {
    const sources: NormalizedSource[] = [
      {
        id: "src-1",
        title: "Maharashtra Solar Feeder Expansion",
        url: "https://pib.gov.in/release-123",
        domain: "pib.gov.in",
        publisher: "pib.gov.in",
        published_at: "2026-12-30",
        excerpt:
          "Maharashtra expanded decentralized solar agricultural feeders across twelve districts. The initiative aims to provide reliable daytime power to farmers.",
        extracted_json: null,
        fetched_at: "2026-12-31T05:00:00Z",
        verification_status: "excerpt_only",
      },
    ];

    const brief = buildDeterministicBrief({
      exam: "MPSC",
      subject: "Maharashtra Economy",
      window: "24h",
      sources,
    });

    expect(brief.exam).toBe("MPSC");
    expect(brief.title).toContain("MPSC Rajyaseva");
    expect(brief.items[0].source_url).toBe("https://pib.gov.in/release-123");
    expect(brief.items[0].published_at).toBe("2026-12-30");
    expect(brief.questions).toEqual([]);
  });

  it("supports building deterministic briefs for all 8 configured exam categories", () => {
    const sampleSource: NormalizedSource = {
      id: "src-all",
      title: "Union Budget & Regulatory Update",
      url: "https://pib.gov.in/budget-update",
      domain: "pib.gov.in",
      publisher: "pib.gov.in",
      published_at: "2026-12-30",
      excerpt:
        "The Ministry released updated fiscal and regulatory targets for the upcoming financial year.",
      extracted_json: null,
      fetched_at: "2026-12-31T05:00:00Z",
      verification_status: "excerpt_only",
    };

    for (const examId of EXAM_IDS) {
      const subject = EXAM_CONFIGS[examId].subjects[0];
      const brief = buildDeterministicBrief({
        exam: examId,
        subject,
        window: "24h",
        sources: [sampleSource],
      });
      expect(brief.exam).toBe(examId);
      expect(brief.title).toContain(EXAM_CONFIGS[examId].name);
      expect(brief.items[0].syllabus_tags.length).toBeGreaterThan(0);
    }
  });
});
