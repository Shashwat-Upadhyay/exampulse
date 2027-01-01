const NAMED_ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  ndash: "–",
  mdash: "—",
  lsquo: "‘",
  rsquo: "’",
  ldquo: "“",
  rdquo: "”",
  hellip: "…",
};

/**
 * Decodes HTML numeric (decimal & hex) and common named entities
 * returned in scraped web titles/excerpts (e.g., &#x20;, &#x44;, &amp;).
 */
export function decodeHtmlEntities(input: string): string {
  if (!input) return "";

  const decoded = input
    .replace(/&#x([0-9a-fA-F]+);/g, (_match, hex: string) => {
      const code = Number.parseInt(hex, 16);
      return Number.isFinite(code) && code > 0 ? String.fromCodePoint(code) : "";
    })
    .replace(/&#(\d+);/g, (_match, dec: string) => {
      const code = Number.parseInt(dec, 10);
      return Number.isFinite(code) && code > 0 ? String.fromCodePoint(code) : "";
    })
    .replace(/&([a-zA-Z]+);/g, (match, name: string) => {
      const lower = name.toLowerCase();
      return NAMED_ENTITIES[lower] ?? match;
    });

  return decoded.replace(/\s+/g, " ").trim();
}

const URL_PATTERN = /https?:\/\/[^\s<>)"']+/gi;

/**
 * Cleans scraped/extracted source text in one place before it is used for
 * brief cards, key facts, or MCQs:
 * - Decodes HTML entities
 * - Preserves underscores and punctuation inside http(s) URLs
 * - Strips Markdown syntax (_, **, __, *, ###, backticks, [label](url))
 * - Strips footnote asterisks in titles and stray "..." joins
 * - Preserves numbers and meaning
 */
export function cleanSourceText(
  input: string,
  options?: { isTitle?: boolean }
): string {
  if (!input) return "";

  let text = decodeHtmlEntities(input);

  // Protect URLs so underscores, dots, and asterisks inside URLs are preserved.
  const urls: string[] = [];
  text = text.replace(URL_PATTERN, (url) => {
    const token = `@@EPURL${urls.length}@@`;
    urls.push(url);
    return token;
  });

  // Unwrap fenced code blocks and inline backticks
  text = text.replace(/```[a-zA-Z0-9_-]*\s*([\s\S]*?)```/g, " $1 ");
  text = text.replace(/`([^`]*)`/g, "$1");

  // Unwrap markdown links [label](url) -> label
  text = text.replace(/\[([^\]]+)\]\(([^)]+)\)/g, "$1");

  // Remove markdown headings (### Heading)
  text = text.replace(/(^|\s)#{1,6}\s+/g, "$1");

  // Remove markdown bold/italic markers while preserving underscores inside tokens
  text = text.replace(/\*\*([^*]+?)\*\*/g, "$1");
  text = text.replace(/__([^_]+?)__/g, "$1");
  text = text.replace(/(^|[\s([{"'“‘])\*([^*\n]+?)\*(?=$|[\s.,;:!?)\]}"'”’])/g, "$1$2");
  text = text.replace(/(^|[\s([{"'“‘])_([^_\n]+?)_(?=$|[\s.,;:!?)\]}"'”’])/g, "$1$2");

  // Remove stray footnote asterisks (e.g. "Policy Update*", "Title*1", "word *")
  text = text.replace(/([A-Za-z0-9)\]"”’])\*+(?=\s|$|[,.:;!?])/g, "$1");
  text = text.replace(/(^|\s)\*+(?=\s|$)/g, "$1");
  if (options?.isTitle) {
    text = text.replace(/\*+/g, "");
  }

  // Remove stray "..." or "…" joins between clauses/snippets
  text = text.replace(/^\s*(?:\.{3,}|…)\s*/g, "");
  text = text.replace(/(\S)\s*(?:\.{3,}|…)\s*(\S)/g, "$1 $2");

  // Restore protected URLs
  text = text.replace(/@@EPURL(\d+)@@/g, (_m, idxStr: string) => {
    const idx = Number.parseInt(idxStr, 10);
    return urls[idx] ?? "";
  });

  return text.replace(/\s+/g, " ").trim();
}
