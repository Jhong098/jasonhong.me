// Serves the small copies of photos that Diary.astro and ProjectWindows.astro link to.
import type { APIRoute } from 'astro';
import { getProjects } from '../content';
import { diaryPosts } from './posts';
import { copiesToMake, makeCopy } from './photos';

export async function getStaticPaths() {
  const posts = await diaryPosts();
  const projects = await getProjects();
  const sources = [...posts.map(({ body = '' }) => body), ...projects.map(({ image = '' }) => image)];
  return copiesToMake(sources).map(({ path, src, box }) => ({
    params: { file: path },
    props: { src, box }
  }));
}

export const GET: APIRoute = async ({ props: { src, box } }) =>
  new Response(new Uint8Array(await makeCopy(src, box)), { headers: { 'Content-Type': 'image/webp' } });
