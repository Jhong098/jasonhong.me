import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { BASIC_LETTERS, missingLetters, MORE_LETTERS } from '../../src/landing/content/letters';
import { createHighlighter } from '../../src/landing/content/highlight';
import { entriesOf } from '../../src/landing/content/yaml-loader';
import { JOBS as PLACES } from '../../src/landing/config/timeline';
import { jobAt, jobStops } from '../../src/landing/sections/engineer/job-stops';
import { JOBS, PAGE } from '../content';

const highlight = createHighlighter(PAGE.colouredWords);

test.each(JOBS)('$company: colouring the key words keeps the text', ({ summary }) => {
  expect(highlight(summary).map(({ text }) => text).join('')).toBe(summary);
});

test('key words get the right colour, as whole words and the longest name first', () => {
  const colour = createHighlighter({
    products: ['AWS', 'Amazon Connect', 'Amazon Connect Contact Lens'],
    tools: ['React', 'C++'],
    verbs: ['Built']
  });
  expect(colour('Built 3M+ Reactive things in React, C++ at Amazon Connect Contact Lens')).toEqual([
    { kind: 'verb', text: 'Built' },
    { kind: 'plain', text: ' ' },
    { kind: 'number', text: '3M+' },
    { kind: 'plain', text: ' Reactive things in ' },
    { kind: 'tool', text: 'React' },
    { kind: 'plain', text: ', ' },
    { kind: 'tool', text: 'C++' },
    { kind: 'plain', text: ' at ' },
    { kind: 'product', text: 'Amazon Connect Contact Lens' }
  ]);
  const plain = createHighlighter({ products: [], tools: [], verbs: [] });
  expect(plain('Built it')).toEqual([{ kind: 'plain', text: 'Built it' }]);
});

describe('content files', () => {
  test.each([
    ['- company: X', /entry 1: "id" is missing/],
    ['- id: a\n- id: a', /two entries have the id "a"/],
    ['- id: "A b"', /entry 1: "id" is missing or has more than/],
    ['a: 1', /must be a list/],
    ['[]', /has no entries/],
    ['- id: a\n  b: [', /not valid YAML/]
  ])('%j is refused with a clear message', (text, message) => {
    expect(() => entriesOf('jobs.yaml', text)).toThrow(message);
    expect(() => entriesOf('jobs.yaml', text)).toThrow('jobs.yaml');
  });

  test('more entries than there is room for are refused, with the reason', () => {
    const text = '- id: a\n- id: b\n- id: c';
    const room = { atMost: 2, because: 'there are two chairs' };
    expect(() => entriesOf('x.yaml', text, room)).toThrow(
      'x.yaml has 3 entries, but there is room for 2: there are two chairs.'
    );
  });

  test('entries keep the order of the file', () => {
    const entries = entriesOf('x.yaml', '- id: b\n- id: a');
    expect(entries.map(([id, { position }]) => [id, position])).toEqual([['b', 0], ['a', 1]]);
  });
});

describe('jobs on the laptop', () => {
  test('five jobs are where the prototype has them', () => {
    [2.25, 2.87, 3.49, 4.11, 4.73].forEach((stop, i) => expect(jobStops(5)[i]).toBeCloseTo(stop, 5));
    // place() in the prototype's desktop.js: waiting, on the way, held, and between jobs
    for (const [time, place] of [
[1.8, -1], [2.03, -0.5], [2.16, 0], [2.34, 0], [2.56, 0.5], [2.78, 1], [3.18, 1.5], [4.64, 4], [5, 4]
    ]) expect(jobAt(time, jobStops(5)), `at ${time}`).toBeCloseTo(place, 2);
  });

  test.each([1, 2, 3, 10, 14])('%i jobs each get their turn, in order', (count) => {
    const stops = jobStops(count);
    expect(stops).toHaveLength(count);
    expect(stops.map((stop) => jobAt(stop, stops))).toEqual(stops.map((_, i) => i));
    expect(jobAt(PLACES.rises, stops)).toBe(-1);
    let before = -1;
    for (let time = 1.8; time < 5.2; time += 0.01) {
      const now = jobAt(time, stops);
      expect(now).toBeGreaterThanOrEqual(before);
      before = now;
    }
    expect(before).toBe(count - 1);
  });
});

test('letters that would fall back to another font are found, accented ones are not', () => {
  expect(missingLetters('Łódź Café, Škoda & Ørsted – “10+” • €')).toEqual([]);
  expect(missingLetters('Acme 漢字 Việt')).toEqual(['漢', '字', 'ệ']);
});

test('the letter list is what the fonts are declared with', () => {
  const css = readFileSync(new URL('../../src/landing/sections/engineer/desktop.css', import.meta.url), 'utf8');
  const declared = [...css.matchAll(/unicode-range:([^;]+);/g)].map(([, list]) => list.trim().replace(/\s+/g, ' '));
  expect(declared).toEqual([BASIC_LETTERS, MORE_LETTERS, MORE_LETTERS]);
});

test('the landing and About pages read the same list of jobs', () => {
  const about = readFileSync(new URL('../../src/pages/about.astro', import.meta.url), 'utf8');
  expect(about).toContain('getJobs()');
});
