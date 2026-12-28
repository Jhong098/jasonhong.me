import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { highlight } from '../../src/landing/content/highlight';
import { JOBS } from '../../src/landing/content/jobs';
import { STOPS, stopLink } from '../../src/landing/content/trips';

test.each(JOBS)('$company: colouring the key words keeps the text', ({ summary }) => {
  const tokens = highlight(summary);
  expect(tokens.map((token) => token.text).join('')).toBe(summary);
  expect(tokens.some((token) => token.kind !== 'plain')).toBe(true);
});

test('key words get the right colour', () => {
  expect(highlight('Built 3M things in React at AWS')).toEqual([
    { kind: 'verb', text: 'Built' },
    { kind: 'plain', text: ' ' },
    { kind: 'number', text: '3M' },
    { kind: 'plain', text: ' things in ' },
    { kind: 'tool', text: 'React' },
    { kind: 'plain', text: ' at ' },
    { kind: 'product', text: 'AWS' }
  ]);
});

test('every city name has its characters in the downloaded font', () => {
  const config = readFileSync(new URL('../../astro.config.mjs', import.meta.url), 'utf8');
  const available = config.match(/NATIVE_NAMES = '([^']+)'/)?.[1] ?? '';
  for (const { native } of STOPS) for (const c of native) expect(available).toContain(c);
});

test('jobs are the same as on the About page', () => {
  const about = readFileSync(new URL('../../src/pages/about.astro', import.meta.url), 'utf8');
  for (const { company, role } of JOBS) {
    expect(about).toMatch(new RegExp(`company: '${company}',\\s+role: '${role}'`));
  }
});

test('trip links point to a heading in the blog post', () => {
  const post = readFileSync(
    new URL('../../src/content/blog/asia-trip-19.mdx', import.meta.url),
    'utf8'
  );
  for (const stop of STOPS) {
    expect(post).toMatch(new RegExp(`^### Day ${stop.day} - ${stop.city}$`, 'm'));
    expect(stopLink(stop)).toBe(`/blog/asia-trip-19#day-${stop.day}---${stop.city.toLowerCase()}`);
  }
});
