// Colours the key words of a job summary, like an editor would.

export type TokenKind = 'plain' | 'product' | 'tool' | 'number' | 'verb';

export interface Token {
  kind: TokenKind;
  text: string;
}
export interface ColouredWords {
  products: string[];
  tools: string[];
  verbs: string[];
}

const NUMBER = '\\d[\\d,.]*(?:[kKMB]\\b)?\\+?';
const escape = (word: string) => word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** Whole words only. Longer names come first, because the first match wins. */
const anyOf = (words: string[]) =>
  [...words].sort((a, b) => b.length - a.length).map(escape).join('|') || '(?!)';

/** Returns a function that splits a summary into parts. Joined together they are the summary. */
export function createHighlighter({ products, tools, verbs }: ColouredWords) {
  const pattern = new RegExp(
    `(?<![\\p{L}\\p{N}])(?:(?<product>${anyOf(products)})|(?<tool>${anyOf(tools)})|` +
      `(?<verb>${anyOf(verbs)})|(?<number>${NUMBER}))(?![\\p{L}\\p{N}])`,
    'gu'
  );
  return (summary: string): Token[] => {
    const tokens: Token[] = [];
    let end = 0;
    for (const match of summary.matchAll(pattern)) {
      if (match.index > end) tokens.push({ kind: 'plain', text: summary.slice(end, match.index) });
      const kind = Object.entries(match.groups!).find(([, text]) => text)![0] as TokenKind;
      tokens.push({ kind, text: match[0] });
      end = match.index + match[0].length;
    }
    if (end < summary.length) tokens.push({ kind: 'plain', text: summary.slice(end) });
    return tokens;
  };
}
