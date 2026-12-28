// Colours the key words of a job summary, like an editor would.

export type TokenKind = 'plain' | 'product' | 'tool' | 'number' | 'verb';

export interface Token {
  kind: TokenKind;
  text: string;
}

// Longer names come first: the first match wins.
const KEYWORDS =
  /(?<product>Amazon FP&A|Amazon Connect Contact Lens|Amazon Connect|AWS)|(?<tool>LLM-powered|microservices|Node\.js|TypeScript|React|Python|Flask|Ruby on Rails|Redux|Qt|C\+\+)|(?<number>30k|3M|3000\+|10\+)|(?<verb>Building|built|Built|Implemented|Optimized)/g;

/** Splits a summary into coloured parts. Joined back together they are the summary again. */
export function highlight(summary: string): Token[] {
  const tokens: Token[] = [];
  let end = 0;
  for (const match of summary.matchAll(KEYWORDS)) {
    if (match.index > end) tokens.push({ kind: 'plain', text: summary.slice(end, match.index) });
    const kind = Object.entries(match.groups ?? {}).find(([, text]) => text)?.[0] as TokenKind;
    tokens.push({ kind, text: match[0] });
    end = match.index + match[0].length;
  }
  if (end < summary.length) tokens.push({ kind: 'plain', text: summary.slice(end) });
  return tokens;
}
