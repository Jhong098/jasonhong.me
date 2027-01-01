import { getCollection, getEntry } from 'astro:content';

/** The posts that stops of the trip belong to. */
export async function diaryPosts() {
  const stops = await getCollection('stops');
  const ids = new Set(stops.flatMap(({ data }) => data.post ?? []));
  return Promise.all([...ids].map(async (id) => (await getEntry('blog', id))!));
}
