// Loads each section when it may soon be needed. Until then, and if one fails to load, the page
// goes on without it; its text is already in the HTML.
import { Mesh, type Texture } from 'three';
import headphonesUrl from '../models/headphones.glb?url';
import type { Frame, Layer, Viewport } from '../types';
import type { CreateSection, SectionContext, SectionLayer } from './types';

interface Entry {
  load(): Promise<{ create: CreateSection }>;
  /** Loads once this is true. Checked every frame */
  wanted(frame: Frame): boolean;
}

/** The visitor is still here and doing something. */
const active = ({ time, cursor, visitor }: Frame) =>
  time > 0 || visitor.picked || cursor.x !== 0 || cursor.y !== 0;

/** On the timeline: early enough to be ready at normal scrolling speed. */
const LOADS_FROM = { painter: 4, traveller: 7 };

const SECTIONS = {
  Engineer: { load: () => import('./engineer'), wanted: () => true },
  // On the first screen one click brings the cat
  Cat: { load: () => import('./cat'), wanted: active },
  Painter: { load: () => import('./painter'), wanted: ({ goal }) => goal > LOADS_FROM.painter },
  // Its gear is another click away on the first screen
  Luggage: { load: () => import('./traveller/gear'), wanted: active },
  Traveller: {
    load: () => import('./traveller'),
    // A link can open the diary straight away
    wanted: ({ goal }) => goal > LOADS_FROM.traveller || location.hash.startsWith('#diary')
  }
} satisfies Record<string, Entry>;

export type SectionName = keyof typeof SECTIONS;

export function createSections(context: SectionContext) {
  const { gear, load, signal, renderer, camera, scene } = context;
  const ready = new Map<string, SectionLayer>();
  let viewport: Viewport;
  const started = new Map<string, Promise<void>>();

  const attempt = async (name: string, task: () => Promise<void>) => {
    try {
      await task();
    } catch (error) {
      if (!signal.aborted) console.error(`${name} could not be loaded.`, error);
    }
  };
  const start = (name: SectionName) => {
    if (started.has(name)) return;
    const task = attempt(name, async () => {
      const layer = await (await SECTIONS[name].load()).create(context);
      if (signal.aborted) return layer.dispose();
      // Do the slow part now, not when the section scrolls into view
      await renderer.compileAsync(layer.root, camera, scene);
      if (signal.aborted) return layer.dispose();
      layer.root.traverse((object) => {
        const map = object instanceof Mesh && (object.material as { map?: Texture }).map;
        if (map) renderer.initTexture(map);
      });
      if (!layer.root.parent) scene.add(layer.root);
      layer.resize?.(viewport);
      ready.set(name, layer);
    });
    started.set(name, task);
  };
  const names = Object.keys(SECTIONS) as SectionName[];
  const headphones = attempt('Headphones', async () =>
    gear.addHeadphones((await load(headphonesUrl)).scene)
  );

  return {
    ready,
    /** Loads whatever is missing. Resolves when every section is there or has failed. */
    async loadAll() {
      names.forEach(start);
      await Promise.all([headphones, ...started.values()]);
    },
    resize(next: Viewport) {
      viewport = next;
      for (const layer of ready.values()) layer.resize?.(next);
    },
    update(frame: Frame) {
      for (const name of names) if (SECTIONS[name].wanted(frame)) start(name);
      for (const layer of ready.values()) layer.update(frame);
    },
    dispose() {
      for (const layer of ready.values()) layer.dispose();
    }
  } satisfies Layer & Record<string, unknown>;
}

export type Sections = ReturnType<typeof createSections>;
