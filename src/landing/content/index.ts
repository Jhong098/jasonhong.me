// The landing page's content, in the order of the files in src/content/landing. For .astro files
// only: the browser reads counts and texts from the finished page.
import { getCollection, getEntry, type CollectionEntry } from 'astro:content';
import { dayHeading } from './schema';

export type Job = CollectionEntry<'jobs'>['data'];
export type Stop = CollectionEntry<'stops'>['data'];
export type Picture = CollectionEntry<'pictures'>['data'];
export type Page = CollectionEntry<'landing'>['data'];
export type Link = Page['links']['contact'][number];

const inOrder = <T extends { data: { position: number } }>(entries: T[]) =>
  entries.map(({ data }) => data as T['data']).sort((a, b) => a.position - b.position);

export const getJobs = async (): Promise<Job[]> => inOrder(await getCollection('jobs'));
export const getStops = async (): Promise<Stop[]> => inOrder(await getCollection('stops'));
export const getPictures = async (): Promise<Picture[]> =>
  inOrder(await getCollection('pictures'));
export const getPage = async (): Promise<Page> => (await getEntry('landing', 'page'))!.data;

export type Project = CollectionEntry<'projects'>['data'] & { id: string };
/** In the order of the Projects page. */
export const getProjects = async (): Promise<Project[]> =>
  (await getCollection('projects'))
    .map(({ id, data }) => ({ ...data, id }))
    .sort((a, b) => b.year - a.year);

/** Astro's own ids for headings: lower case, spaces to dashes, other signs dropped. */
const headingId = (heading: string) =>
  heading.toLowerCase().replace(/[^\p{L}\p{N}\s-]/gu, '').replace(/\s/g, '-');

/** Address of a stop in its blog post: its first day, or the whole post. Null without a post. */
export const stopLink = ({ post, day, city }: Pick<Stop, 'post' | 'day' | 'city'>) =>
  post ? `/blog/${post}${day ? `#${headingId(dayHeading(day, city))}` : ''}` : null;
