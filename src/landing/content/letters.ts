// The letters both fonts of the laptop's desktop have: Western and Central European, and common
// signs. Same as the unicode-range of each file in sections/engineer/desktop.css.
export const BASIC_LETTERS =
  'U+0020-007E, U+00A0-00FF, U+0131, U+0152-0153, U+02C6, U+02DA, U+02DC, U+2013-2014, ' +
  'U+2018-201A, U+201C-201E, U+2020, U+2022, U+2026, U+2039-203A, U+20AC, U+2122, U+2212';
export const MORE_LETTERS =
  'U+0100-0130, U+0134-0151, U+0154-017F, U+0192, U+0218-021B, U+1E80-1E85, U+1E9E';

const RANGES = `${BASIC_LETTERS}, ${MORE_LETTERS}`.split(', ').map((range) => {
  const [from, to = from] = range.slice(2).split('-').map((code) => parseInt(code, 16));
  return { from, to };
});

/** Letters in `text` that would show in some other font. */
export const missingLetters = (text: string) =>
  [...new Set(text)].filter((letter) => {
    const code = letter.codePointAt(0)!;
    return !RANGES.some(({ from, to }) => code >= from && code <= to);
  });
