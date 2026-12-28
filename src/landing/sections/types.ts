import type { PerspectiveCamera, Scene, WebGLRenderer } from 'three';
import type { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { Page } from '../page';
import type { Compositor } from '../render/compositor';
import type { Preparer } from '../render/prepare';
import type { Avatar } from '../scene/avatar';
import type { View } from '../scene/camera';
import type { Gear } from '../scene/gear';
import type { SceneLayer } from '../types';

/** What a section gets to build itself with. */
export interface SectionContext {
  avatar: Avatar;
  gear: Gear;
  scene: Scene;
  camera: PerspectiveCamera;
  view: View;
  renderer: WebGLRenderer;
  compositor: Compositor;
  page: Page;
  calm: boolean;
  /** Ends when the page goes back to its plain layout */
  signal: AbortSignal;
  load(url: string): Promise<GLTF>;
  /** Gets pictures and models onto the graphics card before they are seen */
  prepare: Preparer;
  /** Something new can be seen, so the page has to draw again */
  wake(): void;
}

/** Each section's module exports `create`. Its `update` runs after the avatar and the camera. */
export type CreateSection = (context: SectionContext) => Promise<SectionLayer>;

export interface SectionLayer extends SceneLayer {
  /** What is going on inside, for the browser tests */
  inspect?(): Record<string, unknown>;
}
