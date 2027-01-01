import { Miniflare } from "miniflare";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import sql1 from "../migrations/0001_init_schema.sql?raw";
import sql2 from "../migrations/0002_scenario_b.sql?raw";
import sql3 from "../migrations/0003_gemini_usage.sql?raw";
import worker from "../src/index";
import type { Env } from "../src/types/env";

let mf: Miniflare;
let db: D1Database;

function makeEnv(overrides?: Partial<Env>): Env {
  return {
    DB: db,
    MINDCASE_API_KEY: "mk_test_mock_key",
    DAILY_SPEND_CAP_USD: "0.205",
    EMERGENCY_STOP: "false",
    ADMIN_REFRESH_TOKEN: "secret-admin",
    ...overrides,
  };
}

function mockMindcaseFetch() {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL) => {
      const url = typeof input === "string" ? input : input.toString();
      if (url.includes("/web/search/")) {
        return new Response(
          JSON.stringify({
            job_id: "search-1",
            status: "completed",
            returned: 2,
            data: [
              {
                title: "RBI Monetary Policy Update",
                url: "https://rbi.org.in/news-1",
                domain: "rbi.org.in",
                excerpt:
                  "The Reserve Bank of India kept the policy repo rate unchanged at 6.5 percent to support growth.",
                publishedDate: "2026-12-30",
              },
              {
                title: "Maharashtra Agri Scheme",
                url: "https://maharashtra.gov.in/scheme-2",
                domain: "maharashtra.gov.in",
                excerpt:
                  "Maharashtra announced expanded crop insurance support for smallholder farmers across Vidarbha.",
                publishedDate: "2026-12-30",
              },
            ],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }
      if (url.includes("/web/extract/")) {
        return new Response(
          JSON.stringify({
            job_id: "extract-1",
            status: "completed",
            returned: 1,
            data: [
              {
                url: "https://rbi.org.in/news-1",
                headline: "RBI Monetary Policy Update",
                summary:
                  "The Reserve Bank of India kept the policy repo rate unchanged at 6.5 percent in its latest MPC review.",
                key_facts: ["Repo rate remains 6.5 percent."],
                published_date: "2026-12-30",
              },
            ],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }
      if (url.includes("/youtube/videos/")) {
        return new Response(
          JSON.stringify({
            job_id: "yt-1",
            status: "completed",
            returned: 1,
            data: [
              {
                videoId: "vid-1",
                url: "https://www.youtube.com/watch?v=vid-1",
                title: "RBI MPC Analysis",
                channelName: "ExamPrep",
                publishedAt: "2026-12-30",
                duration: "10:00",
              },
            ],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }
      return new Response("Not found", { status: 404 });
    })
  );
}

beforeAll(async () => {
  mf = new Miniflare({
    modules: true,
    script: "export default { fetch() { return new Response('ok'); } }",
    d1Databases: ["DB"],
  });
  db = await mf.getD1Database("DB");

  const runMigration = async (sql: string) => {
    const cleaned = sql
      .split(/\r?\n/)
      .filter((line) => !line.trim().startsWith("--"))
      .join("\n");
    const statements = cleaned
      .split(";")
      .map((s) => s.trim())
      .filter((s) => s.length > 0);
    for (const stmt of statements) {
      await db.prepare(stmt).run();
    }
  };

  await db.prepare("PRAGMA foreign_keys = ON").run();
  await runMigration(sql1);
  await runMigration(sql2);
  await runMigration(sql3);
});

afterAll(async () => {
  vi.unstubAllGlobals();
  await mf.dispose();
});

describe("End-to-end Worker + Local D1 verification", () => {
  it("1. Public health check exposes no infrastructure details and active exam catalog works", async () => {
    const res = await worker.fetch(
      new Request("http://localhost/api/health"),
      makeEnv()
    );
    expect(res.status).toBe(200);
    const body = (await res.json()) as Record<string, unknown>;
    expect(body).toEqual({ status: "ok" });
    expect(body.d1).toBeUndefined();
    expect(body.redis).toBeUndefined();
    expect(body.mindcaseConfigured).toBeUndefined();

    const examsRes = await worker.fetch(
      new Request("http://localhost/api/exams"),
      makeEnv()
    );
    expect(examsRes.status).toBe(200);
    const examsBody = (await examsRes.json()) as { exams: Array<{ id: string }> };
    expect(examsBody.exams.map((e) => e.id).sort()).toEqual([
      "Banking",
      "MPSC",
      "SSC",
      "UPSC",
    ]);

    const disabledRes = await worker.fetch(
      new Request("http://localhost/api/briefs/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ exam: "CA", subject: "GST", window: "24h" }),
      }),
      makeEnv()
    );
    expect(disabledRes.status).toBe(400);
  });

  it("2. Operator endpoints (/api/usage, /api/admin/health, /api/admin/ingest) fail closed without valid admin token", async () => {
    mockMindcaseFetch();
    for (const [method, path] of [
      ["GET", "/api/usage"],
      ["GET", "/api/admin/health"],
      ["POST", "/api/admin/ingest"],
    ] as const) {
      const resMissing = await worker.fetch(
        new Request(`http://localhost${path}`, { method }),
        makeEnv({ ADMIN_REFRESH_TOKEN: undefined })
      );
      expect(resMissing.status).toBe(503);

      const resWrong = await worker.fetch(
        new Request(`http://localhost${path}`, {
          method,
          headers: { Authorization: "Bearer wrong-token" },
        }),
        makeEnv()
      );
      expect(resWrong.status).toBe(401);
    }
  });

  it("3. Shared ingestion succeeds with PRAGMA foreign_keys = ON", async () => {
    mockMindcaseFetch();
    const res = await worker.fetch(
      new Request("http://localhost/api/admin/ingest", {
        method: "POST",
        headers: { Authorization: "Bearer secret-admin" },
      }),
      makeEnv()
    );
    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      status: string;
      clustersCompleted: number;
      resultsFetched: number;
      pagesExtracted: number;
      videosFetched: number;
    };
    expect(body.status).toBe("completed");
    expect(body.clustersCompleted).toBe(6);
    expect(body.resultsFetched).toBeGreaterThan(0);
    expect(body.pagesExtracted).toBeGreaterThan(0);
    expect(body.videosFetched).toBeGreaterThan(0);
  });

  it("4. Multiple exams reuse shared content without questions.id PK collisions and respect window cache keys", async () => {
    mockMindcaseFetch();
    const env = makeEnv();

    const resMpsc = await worker.fetch(
      new Request("http://localhost/api/briefs/generate", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Session-Id": "sess-1",
        },
        body: JSON.stringify({
          exam: "MPSC",
          subject: "Maharashtra Economy",
          window: "24h",
        }),
      }),
      env
    );
    expect(resMpsc.status).toBe(200);
    const mpscBrief = (await resMpsc.json()) as {
      id: string;
      exam: string;
      title: string;
      date_window: string;
    };
    expect(mpscBrief.exam).toBe("MPSC");
    expect(mpscBrief.title).not.toContain("UPSC");

    const resUpsc = await worker.fetch(
      new Request("http://localhost/api/briefs/generate", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Session-Id": "sess-1",
        },
        body: JSON.stringify({
          exam: "UPSC",
          subject: "Economy",
          window: "24h",
        }),
      }),
      env
    );
    expect(resUpsc.status).toBe(200);

    // Different window ("7d") must NOT return the "24h" cached brief
    const resUpsc7d = await worker.fetch(
      new Request("http://localhost/api/briefs/generate", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Session-Id": "sess-1",
        },
        body: JSON.stringify({
          exam: "UPSC",
          subject: "Economy",
          window: "7d",
        }),
      }),
      env
    );
    expect(resUpsc7d.status).toBe(200);
    const upsc7d = (await resUpsc7d.json()) as { date_window: string };
    expect(upsc7d.date_window).toBe("7d");

    // Save, progress, feedback, and usage endpoints
    const badSave = await worker.fetch(
      new Request("http://localhost/api/saved", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Session-Id": "sess-1",
        },
        body: JSON.stringify({ brief_id: "non-existent-id" }),
      }),
      env
    );
    expect(badSave.status).toBe(404);

    const goodSave = await worker.fetch(
      new Request("http://localhost/api/saved", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Session-Id": "sess-1",
        },
        body: JSON.stringify({ brief_id: mpscBrief.id }),
      }),
      env
    );
    expect(goodSave.status).toBe(201);

    const usageRes = await worker.fetch(
      new Request("http://localhost/api/usage", {
        headers: { Authorization: "Bearer secret-admin" },
      }),
      env
    );
    expect(usageRes.status).toBe(200);
    const usage = (await usageRes.json()) as {
      budget: { estimatedSpendUsd: number };
    };
    expect(usage.budget.estimatedSpendUsd).toBeGreaterThan(0);
  });
});
