// Serves the small copies of photos that Diary.astro links to.
import type { APIRoute } from 'astro';
import { diaryPosts } from './posts';
import { copiesToMake, makeCopy } from './photos';

export async function getStaticPaths() {
  const posts = await diaryPosts();
  return copiesToMake(posts.map(({ body = '' }) => body)).map(({ path, src, box }) => ({
    params: { file: path },
    props: { src, box }
  }));
}

export const GET: APIRoute = async ({ props: { src, box } }) =>
  new Response(new Uint8Array(await makeCopy(src, box)), { headers: { 'Content-Type': 'image/webp' } });
