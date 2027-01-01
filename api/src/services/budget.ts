import {
  GEMINI_BUDGET,
  SCENARIO_B_BUDGET,
  type DailyBudgetStatus,
  type GeminiBudgetStatus,
} from "../config/budget";
import {
  getDailyGeminiUsageTotals,
  getDailyMindcaseUsageTotals,
} from "../db/repositories";
import type { Env } from "../types/env";

export async function getDailyBudgetStatus(
  db: D1Database,
  env: Env,
  utcDate: string
): Promise<DailyBudgetStatus> {
  const totals = await getDailyMindcaseUsageTotals(db, utcDate);
  const configuredCap = Number(env.DAILY_SPEND_CAP_USD);
  const dailyCapUsd =
    Number.isFinite(configuredCap) && configuredCap > 0
      ? configuredCap
      : SCENARIO_B_BUDGET.totalDailyCapUsd;

  const emergencyStop = env.EMERGENCY_STOP?.toLowerCase() === "true";
  const budgetExhausted =
    emergencyStop || totals.estimatedSpendUsd >= dailyCapUsd;

  return {
    date: utcDate,
    searchResultsUsed: totals.searchResultsUsed,
    searchResultsCap: SCENARIO_B_BUDGET.search.maxResultsDaily,
    extractedPagesUsed: totals.extractedPagesUsed,
    extractedPagesCap: SCENARIO_B_BUDGET.extract.maxPagesDaily,
    youtubeVideosUsed: totals.youtubeVideosUsed,
    youtubeVideosCap: SCENARIO_B_BUDGET.youtube.maxVideosDaily,
    estimatedSpendUsd: totals.estimatedSpendUsd,
    dailyCapUsd,
    emergencyStop,
    budgetExhausted,
  };
}

export function remainingSearchAllowance(status: DailyBudgetStatus): number {
  if (status.budgetExhausted) return 0;
  return Math.max(0, status.searchResultsCap - status.searchResultsUsed);
}

export function remainingExtractAllowance(status: DailyBudgetStatus): number {
  if (status.budgetExhausted) return 0;
  return Math.max(0, status.extractedPagesCap - status.extractedPagesUsed);
}

export function remainingYouTubeAllowance(status: DailyBudgetStatus): number {
  if (status.budgetExhausted) return 0;
  return Math.max(0, status.youtubeVideosCap - status.youtubeVideosUsed);
}

export async function getDailyGeminiBudgetStatus(
  db: D1Database,
  env: Env,
  utcDate: string
): Promise<GeminiBudgetStatus> {
  const totals = await getDailyGeminiUsageTotals(db, utcDate);
  const configuredReqCap = Number(env.GEMINI_MAX_REQUESTS_DAILY);
  const requestsCap =
    Number.isFinite(configuredReqCap) && configuredReqCap > 0
      ? Math.floor(configuredReqCap)
      : GEMINI_BUDGET.maxRequestsDaily;

  const configuredUsdCap = Number(env.GEMINI_DAILY_CAP_USD);
  const dailyCapUsd =
    Number.isFinite(configuredUsdCap) && configuredUsdCap > 0
      ? configuredUsdCap
      : GEMINI_BUDGET.dailyCapUsd;

  const emergencyStop = env.EMERGENCY_STOP?.toLowerCase() === "true";
  const usdCapReached =
    dailyCapUsd > 0 && totals.estimatedSpendUsd >= dailyCapUsd;
  const budgetExhausted =
    emergencyStop || totals.requestsUsed >= requestsCap || usdCapReached;

  return {
    date: utcDate,
    requestsUsed: totals.requestsUsed,
    requestsCap,
    inputTokensUsed: totals.inputTokensUsed,
    outputTokensUsed: totals.outputTokensUsed,
    estimatedSpendUsd: totals.estimatedSpendUsd,
    dailyCapUsd,
    emergencyStop,
    budgetExhausted,
  };
}

export function remainingGeminiAllowance(status: GeminiBudgetStatus): number {
  if (status.budgetExhausted) return 0;
  return Math.max(0, status.requestsCap - status.requestsUsed);
}
