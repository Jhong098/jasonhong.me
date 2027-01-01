// What the content files in src/content/landing may hold. A mistake stops `pnpm check` and the
// build with the entry, the field and what is wrong with it.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { defineCollection, z, type SchemaContext } from 'astro:content';
import { INCLUDED } from '../included';
import { missingLetters } from './letters';
import { yamlLoader } from './yaml-loader';

const FOLDER = 'src/content/landing';
const POSTS = 'src/content/blog';

const text = (longest: number) => z.string().trim().min(1, 'is empty').max(longest);
/** Text on the laptop's screen */
const screenText = (longest: number) =>
  text(longest).refine((value) => !missingLetters(value).length, {
    error: ({ input }) =>
      `has letters the laptop fonts lack: ${missingLetters(String(input)).join(' ')}. ` +
      'src/landing/content/letters.ts lists the ones they have'
  });
/** Added to the site's projects, for their windows on the laptop. */
export const onLaptop = (longest = 1000) => screenText(longest);
/** A picture in public/, by its address. */
export const pictureInPublic = z
  .string()
  .regex(/^\/static\/.+\.(jpe?g|png|webp|avif)$/i, 'must look like /static/images/name.jpg')
  .refine((src) => existsSync(`public${src}`), {
    error: ({ input }) => `there is no file public${input}`
  });

const colour = z.string().regex(/^#[0-9a-f]{6}$/i, 'must look like #1E3CAA');
/** Place in the file. The loader adds it. */
const position = z.number();

const job = z.strictObject({
  id: z.string(),
  position,
  company: screenText(28),
  role: screenText(40),
  years: screenText(16),
  summary: screenText(320),
  aboutSummary: text(400).optional()
});

/** Pictures the Painter section has a place for. */
const EASEL_ROOM = 3;

export const STAMP_SHAPES = ['circle', 'hex', 'rect', 'oval', 'diamond', 'octagon'] as const;

/** The post's file, or undefined. Posts are named by their file name without .md or .mdx. */
const postFile = (id: string) =>
  [`${POSTS}/${id}.mdx`, `${POSTS}/${id}.md`].find((path) => existsSync(path));
const postIds = () => readdirSync(POSTS).map((name) => name.replace(/\.mdx?$/, ''));

const postId = z.string().refine((id) => postFile(id), {
  error: ({ input }) => `there is no post "${input}" in ${POSTS}. Posts: ${postIds().join(', ')}`
});

export const dayHeading = (day: number, city: string) => `Day ${day} - ${city}`;

const stop = ({ image }: SchemaContext) =>
  z
    .strictObject({
      id: z.string(),
      position,
      city: text(18),
      native: z
        .string()
        .regex(
          /^[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}ー]{1,5}$/u,
          'must be 1 to 5 Chinese characters or Japanese kana, the only ones in the stamp font. ' +
            'Leave it out for other scripts'
        )
        .optional(),
      country: text(16),
      year: z.number().int().min(1990).max(2100),
      day: z.number().int().positive().optional(),
      post: postId.optional(),
      stamp: z
        .strictObject({
          shape: z.enum(STAMP_SHAPES),
          ink: colour,
          tilt: z.number().min(-20).max(20)
        })
        .optional(),
      photos: z
        .array(z.strictObject({ file: image(), alt: text(120) }))
        .min(1, 'needs at least one photo')
        .max(8)
    })
    .superRefine(({ post, day, city }, context) => {
      const path = post && postFile(post);
      if (!path || !day) return;
      const heading = dayHeading(day, city);
      const headings = readFileSync(path, 'utf8').match(/^#+ .+$/gm) ?? [];
      if (headings.some((line) => line.replace(/^#+ /, '').trim() === heading)) return;
      context.addIssue({
        code: 'custom',
        path: ['day'],
        message: `${path} has no heading "${heading}". Correct the day, or leave it out to link to the whole post`
      });
    });

const picture = ({ image }: SchemaContext) =>
  z.strictObject({
    id: z.string(),
    position,
    file: image(),
    name: text(40),
    alt: text(160),
    kind: text(20),
    wall: colour
  });

const link = z.strictObject({
  label: screenText(30),
  href: z.string().regex(/^(\/|https:\/\/|mailto:)/, 'must start with /, https:// or mailto:'),
  external: z.boolean().optional()
});
const bySection = (longest: number) =>
  z.strictObject({
    engineer: text(longest),
    cat: text(longest),
    painter: text(longest),
    traveller: text(longest)
  });
const words = z.array(z.string().min(1));

const page = z.strictObject({
  name: text(24),
  title: text(70),
  description: text(200),
  pictureAlt: text(200),
  headlines: bySection(60).extend({ contact: text(60) }),
  menu: bySection(14).extend({ top: text(14), contact: text(14) }),
  outfits: bySection(14),
  hint: text(60),
  recent: z.strictObject({ title: text(30), all: text(30), card: text(14), covers: z.record(postId, pictureInPublic).default({}) }),
  links: z.strictObject({
    work: z.array(link).max(3),
    /** As many as there is room for on the suitcase's handle and in the passport */
    contact: z.array(link.extend({ label: text(12) })).min(1).max(6)
  }),
  colouredWords: z.strictObject({ products: words, tools: words, verbs: words })
});

export const landingCollections = {
  jobs: defineCollection({ loader: yamlLoader(`${FOLDER}/jobs.yaml`), schema: job }),
  stops: defineCollection({ loader: yamlLoader(`${FOLDER}/stops.yaml`, { skip: !INCLUDED }), schema: stop }),
  pictures: defineCollection({
    loader: yamlLoader(`${FOLDER}/pictures.yaml`, {
      skip: !INCLUDED,
      atMost: EASEL_ROOM,
      because: 'the easel scene has one big easel and two small ones'
    }),
    schema: picture
  }),
  landing: defineCollection({ loader: yamlLoader(`${FOLDER}/page.yaml`, { single: 'page' }), schema: page })
};
