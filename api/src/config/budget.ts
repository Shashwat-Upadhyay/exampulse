/**
 * Scenario B — Balanced Mindcase Ingestion Budget Configuration
 * Available credits: $19.92 | 25-day planned spend: ~$5.13 ($0.205/day)
 */
export const SCENARIO_B_BUDGET = {
  search: {
    maxResultsDaily: 120,
    pricePerResultUsd: 0.001,
    dailyAllocationUsd: 0.12,
    maxResultsPerClusterJob: 20, // 6 clusters * 20 = 120 max
  },
  extract: {
    maxPagesDaily: 8,
    pricePerPageUsd: 0.01,
    dailyAllocationUsd: 0.08,
  },
  youtube: {
    maxVideosDaily: 10,
    pricePerVideoUsd: 0.0005,
    dailyAllocationUsd: 0.005,
  },
  totalDailyCapUsd: 0.205,
  planned25DaySpendUsd: 5.125,
} as const;

/**
 * Gemini API Free-Tier Daily Quota Configuration
 * Keeps usage within free-tier request limits ($0 spend) with automatic deterministic fallback.
 */
export const GEMINI_BUDGET = {
  defaultModel: "gemini-2.5-flash",
  maxRequestsDaily: 25,
  dailyCapUsd: 0,
  inputPricePer1MTokensUsd: 0,
  outputPricePer1MTokensUsd: 0,
} as const;

export interface DailyBudgetStatus {
  date: string;
  searchResultsUsed: number;
  searchResultsCap: number;
  extractedPagesUsed: number;
  extractedPagesCap: number;
  youtubeVideosUsed: number;
  youtubeVideosCap: number;
  estimatedSpendUsd: number;
  dailyCapUsd: number;
  emergencyStop: boolean;
  budgetExhausted: boolean;
}

export interface GeminiBudgetStatus {
  date: string;
  requestsUsed: number;
  requestsCap: number;
  inputTokensUsed: number;
  outputTokensUsed: number;
  estimatedSpendUsd: number;
  dailyCapUsd: number;
  emergencyStop: boolean;
  budgetExhausted: boolean;
}
