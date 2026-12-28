// Turns a rendered blog post into the diary: an opening, then one part per day or chapter, with
// pictures that follow each other side by side. Nothing is left out except the list of links to
// the post's own headings, which the row of buttons at the top replaces.
import { ELEMENT_NODE, parse, renderSync, TEXT_NODE, type ElementNode, type Node } from 'ultrahtml';

export interface DiaryPart {
  /** The heading's id in the post, so links inside the post keep working */
  id: string;
  title: string;
  day?: number;
  /** City of a day, or the title of a chapter. Days in the same city share one button */
  place: string;
  html: string;
}
export interface Diary {
  hero: string | null;
  opening: string;
  parts: DiaryPart[];
}
/** Writes an <img>. `share` is the part of the text's width it gets, 0 to 1. */
export type DrawPhoto = (src: string, alt: string, share: number) => string;
/** Width by height. */
export type Aspect = (src: string) => number;

const DAY = /^Day (\d+) - (.+)$/;

const isElement = (node: Node): node is ElementNode => node.type === ELEMENT_NODE;
const isBlank = (node: Node) => node.type === TEXT_NODE && !node.value.trim();
const level = (node: Node) => (isElement(node) ? Number(/^h([1-6])$/.exec(node.name)?.[1] ?? 0) : 0);

function textOf(node: Node): string {
  if (node.type === TEXT_NODE) return node.value;
  return 'children' in node ? (node.children as Node[]).map(textOf).join('') : '';
}
function all(node: Node, name: string): ElementNode[] {
  const here = isElement(node) && node.name === name ? [node] : [];
  return 'children' in node ? [...here, ...(node.children as Node[]).flatMap((child) => all(child, name))] : here;
}

export const photosIn = (html: string) => all(parse(html), 'img').map(({ attributes }) => attributes.src);

/** Only links to headings of the same post. */
const isContents = (nodes: Node[]) => {
  const links = nodes.flatMap((node) => all(node, 'a'));
  const text = nodes.map(textOf).join('').replace(/\s+/g, '');
  return (
    links.length > 0 &&
    links.every(({ attributes }) => attributes.href?.startsWith('#')) &&
    links.map(textOf).join('').replace(/\s+/g, '') === text
  );
};

export function structureDiary(html: string, aspect: Aspect, photo: DrawPhoto): Diary {
  const nodes = (parse(html).children as Node[]).filter((node) => !isBlank(node));
  const levels = nodes.map(level).filter(Boolean);
  const top = Math.min(...levels);

  /** Pictures side by side share the width by their shape. */
  function row(images: ElementNode[]) {
    const sum = images.reduce((total, { attributes }) => total + aspect(attributes.src), 0);
    const drawn = images.map(({ attributes: { src, alt = '' } }) => photo(src, alt, aspect(src) / sum));
    return `<div class="photo-row${images.length === 1 ? ' single' : ''}">${drawn.join('')}</div>`;
  }
  function write(content: Node[]) {
    const out: string[] = [];
    let waiting: ElementNode[] = [];
    const flush = () => {
      if (waiting.length) out.push(row(waiting));
      waiting = [];
    };
    for (const node of content) {
      const images = all(node, 'img');
      if (images.length && !textOf(node).trim()) waiting.push(...images);
      else if (!(isElement(node) && node.name === 'hr')) {
        flush();
        out.push(renderSync(node));
      }
    }
    flush();
    return out.join('\n');
  }

  const chapters: { heading: ElementNode | null; content: Node[] }[] = [{ heading: null, content: [] }];
  for (const node of nodes) {
    if (level(node) === top) chapters.push({ heading: node as ElementNode, content: [] });
    else chapters.at(-1)!.content.push(node);
  }

  const [{ content: opening }, ...rest] = chapters;
  const first = opening[0];
  const cover = first && !textOf(first).trim() ? all(first, 'img') : [];
  const hero = cover.length === 1 ? cover[0].attributes : null;
  return {
    hero: hero && photo(hero.src, hero.alt ?? '', 1),
    opening: write(hero ? opening.slice(1) : opening),
    parts: rest
      .filter(({ content }) => !isContents(content))
      .map(({ heading, content }) => {
        const title = textOf(heading!).trim();
        const [, day, city] = DAY.exec(title) ?? [];
        return {
          id: heading!.attributes.id ?? '',
          title,
          day: day ? Number(day) : undefined,
          place: city ?? title.replace(/^Some /, ''),
          html: write(content)
        };
      })
  };
}
