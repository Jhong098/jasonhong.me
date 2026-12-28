import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { photosNamedIn } from '../../src/landing/diary/photos';
import { structureDiary } from '../../src/landing/diary/structure';

const photo = (src: string, alt: string, share: number) => `<img src="${src}" alt="${alt}" data-share="${share.toFixed(2)}">`;
const build = (html: string) => structureDiary(html, (src) => (src.includes('wide') ? 2 : 1), photo);
const picture = (src: string) => `<p><img src="${src}" alt="A photo"></p>`;

describe('a post as a diary', () => {
  test('has one part per day, named after its city', () => {
    const { parts } = build(
      '<h3 id="day-1---taipei">Day 1 - Taipei</h3><p>One</p><h3 id="day-2---taipei">Day 2 - Taipei</h3><p>Two</p>' +
        '<h3 id="some-tips">Some Tips</h3><p>Three</p>'
    );
    expect(parts.map(({ id, day, place }) => [id, day, place])).toEqual([
      ['day-1---taipei', 1, 'Taipei'],
      ['day-2---taipei', 2, 'Taipei'],
      ['some-tips', undefined, 'Tips']
    ]);
  });

  test('puts photos that follow each other side by side, and shares the width by shape', () => {
    const [{ html }] = build(`<h2>Day 1 - Rome</h2>${picture('wide.jpg')}${picture('b.jpg')}<p>Text</p>${picture('c.jpg')}`).parts;
    expect(html.match(/photo-row( single)?/g)).toEqual(['photo-row', 'photo-row single']);
    expect(html.match(/data-share="[^"]+/g)).toEqual(['data-share="0.67', 'data-share="0.33', 'data-share="1.00']);
  });

  test('opens with the first photo, or with the text when there is none', () => {
    expect(build(`${picture('a.jpg')}<p>Hello</p>`)).toMatchObject({ hero: expect.stringContaining('a.jpg'), opening: '<p>Hello</p>' });
    expect(build('<p>Hello</p>')).toMatchObject({ hero: null, opening: '<p>Hello</p>', parts: [] });
  });

  test('leaves out only the list of links to its own headings', () => {
    const links = '<h3>Destinations</h3><ul><li><a href="#a">A</a></li></ul>';
    expect(build(`${links}<h3 id="a">A</h3><p>One</p>`).parts.map(({ title }) => title)).toEqual(['A']);
    const mixed = '<h3>Links</h3><p>Read <a href="#a">this</a></p>';
    expect(build(mixed).parts.map(({ title }) => title)).toEqual(['Links']);
  });

  test('keeps smaller headings, code and pictures from other places', () => {
    const [{ html }] = build('<h2>Day 1 - Rome</h2><h3>Lunch</h3><pre><code>a &lt; b</code></pre><img src="https://x.test/y.png">').parts;
    expect(html).toContain('<h3>Lunch</h3>');
    expect(html).toContain('a &lt; b');
    expect(html).toContain('https://x.test/y.png');
  });
});

test('finds every photo in the source of a post, however it is written', () => {
  const source = readFileSync('src/content/blog/asia-trip-19.mdx', 'utf8');
  const written = source.match(/!\[|<img /g)!.length;
  const named = source.match(/\/static\/images\/[\w./]+/g)!;
  expect(named).toHaveLength(written);
  expect(photosNamedIn(source).sort()).toEqual([...new Set(named)].sort());
});
