// Small copies of a post's photos, made while building. The originals in public/ are too large to
// open a whole trip of them at once.
import { existsSync } from 'node:fs';
import sharp from 'sharp';

/** Where astro.config.mjs serves this folder. */
export const DIARY_PATH = '/landing-preview/diary';
/** Longest width of each copy in pixels, for phones and for large screens. */
export const WIDTHS = [800, 1500] as const;
/** Of the projects' pictures, in their windows on the laptop. */
export const PROJECT_WIDTHS = [500, 900] as const;
/** Of the newest post's picture, on the last screen. */
export const COVER_WIDTHS = [480] as const;
const TALLEST = 1300 / 1500;
const QUALITY = 80;

const fileOf = (src: string) => `public${decodeURI(src)}`;
/** Photos in public/ get copies. Others, from other sites for example, stay as they are. */
export const isOurs = (src: string) => src.startsWith('/static/');

export interface Size {
  width: number;
  height: number;
}

/** Fits a photo in a box without enlarging it. */
function fit({ width, height }: Size, box: number): Size {
  const scale = Math.min(1, box / width, (box * TALLEST) / height);
  return { width: Math.round(width * scale), height: Math.round(height * scale) };
}

export interface Copy extends Size {
  path: string;
}
const pathOf = (src: string, box: number) => `${src.slice('/static/'.length)}/${box}.webp`;

/** The sizes of a photo's copies, smallest first. */
export async function copiesOf(src: string, post: string, widths: readonly number[] = WIDTHS): Promise<Copy[]> {
  if (!existsSync(fileOf(src))) {
    throw new Error(`"${post}" shows ${src}, but there is no file ${fileOf(src)}.`);
  }
  const { autoOrient } = await sharp(fileOf(src)).metadata();
  return widths.map((box) => ({
    ...fit(autoOrient, box),
    path: pathOf(src, box)
  }));
}

const PHOTO = /\/static\/[^\s"'()<>]+\.(?:jpe?g|png|webp|avif)/gi;

/** Every photo named in a post's source, however it is written there. */
export const photosNamedIn = (source: string) => [...new Set(source.match(PHOTO) ?? [])];

/** All copies to make for some posts. */
export const copiesToMake = (sources: string[], widths: readonly number[] = WIDTHS) =>
  [...new Set(sources.flatMap(photosNamedIn))]
    .filter((src) => existsSync(fileOf(src)))
    .flatMap((src) => widths.map((box) => ({ src, box, path: pathOf(src, box) })));

export async function makeCopy(src: string, box: number) {
  const image = sharp(fileOf(src)).autoOrient();
  return image
    .resize({ width: box, height: Math.round(box * TALLEST), fit: 'inside', withoutEnlargement: true })
    .webp({ quality: QUALITY })
    .toBuffer();
}
