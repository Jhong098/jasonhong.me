// The landing page's content as written in its files, so tests follow it when it changes.
import { readdirSync, readFileSync } from 'node:fs';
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
  title: string;
  description: string;
  recent: Record<'title' | 'all' | 'card', string>;
  headlines: Record<'engineer' | 'cat' | 'painter' | 'traveller' | 'contact', string>;
  menu: Record<'top' | 'engineer' | 'cat' | 'painter' | 'traveller' | 'contact', string>;
  outfits: Record<'engineer' | 'cat' | 'painter' | 'traveller', string>;
  links: Record<'work' | 'contact', Link[]>;
  colouredWords: { products: string[]; tools: string[]; verbs: string[] };
} = read('page');

const blog = new URL('../src/content/blog/', import.meta.url);
/** Published blog posts, newest first. */
export const POSTS: { id: string; title: string; date: string }[] = readdirSync(blog)
  .filter((file) => /\.mdx?$/.test(file))
  .map((file) => ({
    id: file.replace(/\.mdx?$/, ''),
    ...parse(readFileSync(new URL(file, blog), 'utf8').split(/^---$/m)[1])
  }))
  .filter(({ status = 'published' }) => status === 'published')
  .sort((a, b) => Date.parse(b.date) - Date.parse(a.date));

const projects = new URL('../src/content/projects/', import.meta.url);
/** In the order of the Projects page: newest first, then by file name. */
export const PROJECTS: {
  title: string;
  description: string;
  year: number;
  tags?: string[];
  url?: string;
  github?: string;
  image?: string;
}[] = readdirSync(projects)
  .filter((file) => /\.mdx?$/.test(file))
  .sort()
  .map((file) => parse(readFileSync(new URL(file, projects), 'utf8').split(/^---$/m)[1]))
  .sort((a, b) => b.year - a.year);
