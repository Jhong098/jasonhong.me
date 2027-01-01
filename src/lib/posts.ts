import { getCollection } from 'astro:content';

/** The newest published posts, for the home page. */
export async function recentPosts() {
  return (await getCollection('blog', ({ data }) => data.status === 'published'))
    .sort((a, b) => b.data.date.getTime() - a.data.date.getTime())
    .slice(0, 3);
}
