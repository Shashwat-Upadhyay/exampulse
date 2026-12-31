import type { Env } from "../types/env";

const DEFAULT_DEV_ORIGINS = [
  "http://localhost:5173",
  "http://127.0.0.1:5173",
];

export function resolveAllowedOrigin(request: Request, env: Env): string | null {
  const origin = request.headers.get("Origin");
  if (!origin) return null;

  const allowed = new Set(DEFAULT_DEV_ORIGINS);
  if (env.ALLOWED_ORIGIN) {
    for (const item of env.ALLOWED_ORIGIN.split(",")) {
      const trimmed = item.trim();
      if (trimmed) allowed.add(trimmed);
    }
  }

  return allowed.has(origin) ? origin : null;
}

export function buildCorsHeaders(
  request: Request,
  env: Env
): Record<string, string> {
  const allowedOrigin = resolveAllowedOrigin(request, env);
  const headers: Record<string, string> = {
    "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, X-Session-Id, Authorization",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  };
  if (allowedOrigin) {
    headers["Access-Control-Allow-Origin"] = allowedOrigin;
  }
  return headers;
}

export function jsonResponse(
  data: unknown,
  status: number,
  request: Request,
  env: Env
): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      ...buildCorsHeaders(request, env),
    },
  });
}

export function errorResponse(
  message: string,
  code: string,
  status: number,
  request: Request,
  env: Env
): Response {
  return jsonResponse({ error: { code, message } }, status, request, env);
}
