// Loads the sections one after another, in page order, once the avatar is live. A section that
// fails to load is left out; its text is already in the page.
import { Mesh, type Texture } from 'three';
import headphonesUrl from '../models/headphones.glb?url';
import type { Layer } from '../types';
import type { CreateSection, SectionContext } from './types';

const SECTIONS: Record<string, () => Promise<{ create: CreateSection }>> = {
  Engineer: () => import('./engineer')
};

export async function addSections(context: SectionContext, add: (layer: Layer) => void) {
  const { gear, load, signal, renderer, camera, scene } = context;
  const attempt = async (name: string, task: () => Promise<void>) => {
    if (signal.aborted) return;
    try {
      await task();
    } catch (error) {
      if (!signal.aborted) console.error(`${name} could not be loaded.`, error);
    }
  };

  await attempt('Headphones', async () => gear.addHeadphones((await load(headphonesUrl)).scene));
  for (const [name, load] of Object.entries(SECTIONS)) {
    await attempt(name, async () => {
      const layer = await (await load()).create(context);
      if (signal.aborted) return layer.dispose();
      signal.addEventListener('abort', () => layer.dispose());
      // Do the slow part now, not when the section scrolls into view
      await renderer.compileAsync(layer.root, camera, scene);
      layer.root.traverse((object) => {
        const map = object instanceof Mesh && (object.material as { map?: Texture }).map;
        if (map) renderer.initTexture(map);
      });
      if (!signal.aborted) add(layer);
    });
  }
}
