export async function hashIdentifier(input: string): Promise<string> {
  const data = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest("SHA-256", data);
  const bytes = Array.from(new Uint8Array(digest));
  return bytes
    .slice(0, 12)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export function getClientIdentifier(request: Request): string {
  const cfIp = request.headers.get("CF-Connecting-IP");
  const xff = request.headers.get("X-Forwarded-For")?.split(",")[0]?.trim();
  const session = request.headers.get("X-Session-Id");
  return cfIp || xff || session || "anonymous-local";
}
