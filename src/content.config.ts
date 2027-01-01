import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';
import { landingCollections, onLaptop, pictureInPublic } from './landing/content/schema';

const blog = defineCollection({
  loader: glob({ pattern: '**/*.{md,mdx}', base: './src/content/blog' }),
  schema: z.object({
    title: z.string(),
    date: z.coerce.date(),
    description: z.string(),
    tags: z.array(z.string()).default([]),
    status: z.enum(['published', 'draft']).default('published'),
    locations: z
      .array(z.object({ label: z.string(), lat: z.number(), lng: z.number() }))
      .optional(),
  }),
});

const projects = defineCollection({
  loader: glob({ pattern: '**/*.{md,mdx}', base: './src/content/projects' }),
  schema: z.object({
    title: onLaptop(),
    description: onLaptop(),
    year: z.number(),
    tags: z.array(onLaptop()).default([]),
    url: z.string().url().optional(),
    github: z.string().url().optional(),
    /** A picture in public/, for its window on the landing page. */
    image: pictureInPublic.optional(),
    featured: z.boolean().default(false),
  }),
});

export const collections = { blog, projects, ...landingCollections };
