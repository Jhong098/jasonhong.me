import type { CollectionEntry } from 'astro:content';
import { getPage } from '../content';
import { photosNamedIn } from './photos';

/** The picture page.yaml names for a post, or else its first photo. Undefined without photos. */
export async function coverOf({ id, body = '' }: CollectionEntry<'blog'>): Promise<string | undefined> {
  const { recent } = await getPage();
  return recent.covers[id] ?? photosNamedIn(body)[0];
}
