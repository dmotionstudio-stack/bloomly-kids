/**
 * Lowercase, drop apostrophes ("don't" -> "dont"), turn other punctuation into
 * spaces and pad with a space on each side so whole-word matching is a simple
 * `includes(' phrase ')`.
 */
export function normalize(text: string): string {
  const body = text
    .toLowerCase()
    .replace(/[‘’ʼ`']/g, '')
    .replace(/[^a-z0-9@.\s-]/g, ' ')
    .replace(/[.-](?=\s|$)/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return ` ${body} `;
}

/** True when any phrase appears as whole words in already-normalized text. */
export function hasPhrase(normalized: string, phrases: readonly string[]): boolean {
  return phrases.some((p) => normalized.includes(` ${p} `));
}

export function firstPhrase(normalized: string, phrases: readonly string[]): string | null {
  return phrases.find((p) => normalized.includes(` ${p} `)) ?? null;
}

export function matchesAny(normalized: string, patterns: readonly RegExp[]): boolean {
  return patterns.some((re) => re.test(normalized));
}
