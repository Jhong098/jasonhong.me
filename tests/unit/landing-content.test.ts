import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { createHighlighter } from '../../src/landing/content/highlight';
import { entriesOf } from '../../src/landing/content/yaml-loader';
import { jobStarts } from '../../src/landing/sections/engineer/job-starts';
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

test('jobs start typing evenly, at the prototype\'s pace for six jobs', () => {
  // The prototype's own times
  [1.9, 2.75, 3.15, 3.55, 3.9, 4.25].forEach((start, i) =>
    expect(Math.abs(jobStarts(6)[i] - start)).toBeLessThan(0.051)
  );
  for (const count of [1, 2, 3, 9, 14]) {
    const starts = jobStarts(count);
    expect(starts).toHaveLength(count);
    expect(starts).toEqual([...new Set(starts)].sort((a, b) => a - b));
  }
});

test('the landing and About pages read the same list of jobs', () => {
  const about = readFileSync(new URL('../../src/pages/about.astro', import.meta.url), 'utf8');
  expect(about).toContain('getJobs()');
});
