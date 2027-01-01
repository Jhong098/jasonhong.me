// Serves the small copies of photos that Diary.astro and ProjectWindows.astro link to,
// and of the newest post's picture.
import type { APIRoute } from 'astro';
import { getProjects } from '../content';
import { diaryPosts } from './posts';
import { coverOf } from './cover';
import { copiesToMake, COVER_WIDTHS, makeCopy, PROJECT_WIDTHS } from './photos';
import { recentPosts } from '@lib/posts';

export async function getStaticPaths() {
  const posts = await diaryPosts();
  const projects = await getProjects();
  const [newest] = await recentPosts();
  const cover = newest && (await coverOf(newest));
  const copies = [
    ...copiesToMake(posts.map(({ body = '' }) => body)),
    ...copiesToMake(projects.map(({ image = '' }) => image), PROJECT_WIDTHS),
    ...copiesToMake(cover ? [cover] : [], COVER_WIDTHS)
  ];
  return [...new Map(copies.map((copy) => [copy.path, copy])).values()].map(({ path, src, box }) => ({
    params: { file: path },
    props: { src, box }
  }));
}

export const GET: APIRoute = async ({ props: { src, box } }) =>
  new Response(new Uint8Array(await makeCopy(src, box)), { headers: { 'Content-Type': 'image/webp' } });
