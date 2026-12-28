// The landing page's content as written in its files, so tests follow it when it changes.
import { readFileSync } from 'node:fs';
import { parse } from 'yaml';

const read = (name: string) =>
  parse(readFileSync(new URL(`../src/content/landing/${name}.yaml`, import.meta.url), 'utf8'));

interface Link {
  label: string;
  href: string;
}
export const JOBS: { id: string; company: string; role: string; summary: string }[] = read('jobs');
export const STOPS: {
  id: string;
  city: string;
  native?: string;
  day?: number;
  post?: string;
  photos: { file: string; alt: string }[];
}[] = read('stops');
export const PICTURES: {
  id: string;
  name: string;
  alt: string;
  kind: string;
  wall: string;
}[] = read('pictures');
export const PAGE: {
  name: string;
  headlines: Record<'engineer' | 'cat' | 'painter' | 'traveller', string>;
  outfits: Record<'engineer' | 'cat' | 'painter' | 'traveller', string>;
  links: Record<'top' | 'work' | 'contact', Link[]>;
  colouredWords: { products: string[]; tools: string[]; verbs: string[] };
} = read('page');
