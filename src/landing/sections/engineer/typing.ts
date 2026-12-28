// A job's summary that types itself: settled letters, a few random ones, and room kept for the
// letters still to come.
const GLYPHS = '▯▮|/\\<>{}[]=+*#01';
const randomGlyph = () => GLYPHS[Math.floor(Math.random() * GLYPHS.length)];

/** Letters that are still random at the end of the typed text. */
const UNSETTLED = 5;

export const element = <K extends keyof HTMLElementTagNameMap>(tag: K, name = '', text = '') => {
  const made = document.createElement(tag);
  if (name) made.className = name;
  made.textContent = text;
  return made;
};

export function createCaret() {
  const caret = element('span', 'caret');
  caret.setAttribute('aria-hidden', 'true');
  return caret;
}

/** Splits the coloured words already in `summary`. */
export function createTyping(summary: HTMLElement, caret: HTMLElement) {
  const words = [...summary.childNodes].map((node) => {
    const text = node.textContent!;
    const word = element('span', node instanceof HTMLElement ? node.className : 'plain');
    const [settled, random, waiting] = [element('b'), element('i'), element('u', '', text)];
    word.append(settled, random, waiting);
    node.replaceWith(word);
    return { text, settled, random, waiting, shown: '' };
  });
  const length = summary.textContent!.length;

  return {
    length,
    /** Letters typed so far. */
    typed: 0,
    get done() {
      return this.typed >= length;
    },
    /** `live`: he is typing now, so the last letters are random and the caret is there. */
    show(typed: number, live = false) {
      let left = typed;
      let unsettled = live ? UNSETTLED : 0;
      for (const word of words) {
        const all = word.text.length;
        const settled = Math.max(0, Math.min(all, left));
        const random = left < all ? Math.min(unsettled, all - settled) : 0;
        const now = `${Math.floor(settled)}:${random ? Math.random() : 0}`;
        if (word.shown !== now) {
          word.shown = now;
          word.settled.textContent = word.text.slice(0, settled);
          word.random.textContent = [...word.text.slice(settled, settled + random)]
            .map((letter) => (letter === ' ' ? ' ' : randomGlyph()))
            .join('');
          word.waiting.textContent = word.text.slice(settled + random);
        }
        if (live && left >= 0 && left <= all) word.settled.after(caret);
        left -= all;
        if (left < 0) unsettled -= random;
      }
      this.typed = typed;
    },
    finish() {
      this.show(length);
    }
  };
}

export type Typing = ReturnType<typeof createTyping>;
