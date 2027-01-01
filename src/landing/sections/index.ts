// Loads each section when it may soon be needed. Until then, and if one fails to load, the page
// goes on without it; its text is already in the HTML.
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

const TRAVELLER = 3;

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
  },
  // The tags hang on the suitcase all the way, and also when it is tried on
  Contact: {
    load: () => import('./contact'),
    wanted: ({ goal, visitor }) => goal > LOADS_FROM.traveller || visitor.chosen === TRAVELLER
  }
} satisfies Record<string, Entry>;

export type SectionName = keyof typeof SECTIONS;

export function createSections(context: SectionContext) {
  const { gear, load, signal, compositor, camera, prepare, scene, wake } = context;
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
  /** Does the slow part now, not when a section scrolls into view. Covers what hangs on him too. */
  const getReady = async () => {
    await compositor.compile(scene, camera, scene);
    prepare.objects(scene, scene);
  };
  const start = (name: SectionName) => {
    if (started.has(name)) return;
    const task = attempt(name, async () => {
      const layer = await (await SECTIONS[name].load()).create(context);
      if (signal.aborted) return layer.dispose();
      const { visible } = layer.root;
      layer.root.visible = false; // it is not in its place yet
      if (!layer.root.parent) scene.add(layer.root);
      await getReady();
      if (signal.aborted) return layer.dispose();
      layer.root.visible = visible;
      layer.resize?.(viewport);
      ready.set(name, layer);
      wake();
    });
    started.set(name, task);
  };
  const names = Object.keys(SECTIONS) as SectionName[];
  const headphones = attempt('Headphones', async () => {
    gear.addHeadphones((await load(headphonesUrl)).scene);
    await getReady();
    wake();
  });

  return {
    ready,
    /** Loads whatever is missing. Resolves when every section is there or has failed. */
    async loadAll() {
      names.forEach(start);
      await Promise.all([headphones, ...started.values()]);
      wake();
    },
    resize(next: Viewport) {
      viewport = next;
      for (const layer of ready.values()) layer.resize?.(next);
    },
    update(frame: Frame) {
      for (const name of names) if (SECTIONS[name].wanted(frame)) start(name);
      // In the order above: the tags hang on the suitcase, so they come after it
      for (const name of names) ready.get(name)?.update(frame);
    },
    dispose() {
      for (const layer of ready.values()) layer.dispose();
    }
  } satisfies Layer & Record<string, unknown>;
}

export type Sections = ReturnType<typeof createSections>;
