// Contracts between the landing page modules. See README.md for who implements what.
import type { Object3D, PerspectiveCamera, Scene, Texture, WebGLRenderer } from 'three';
import type { OutfitId } from './outfits';

/**
 * Where the visitor is in the scroll story. 'after' is the closing section: panels are
 * released and its links sit above the canvas.
 */
export type SectionState = 'before' | OutfitId | 'after';

export interface Viewport {
  /** CSS pixels */
  width: number;
  height: number;
  /** Drawing buffer pixels */
  bufferWidth: number;
  bufferHeight: number;
  portrait: boolean;
}

/** Everything a module may know about the current frame. Built once per frame by index.ts. */
export interface Frame {
  /** Seconds since the last frame, capped at RENDER.maxFrameTime */
  dt: number;
  /** Seconds since the start */
  elapsed: number;
  /** Smoothed scroll through the photo-to-avatar takeover, 0 to 1 */
  progress: number;
  /** Stays 'before' until progress passes TAKEOVER.sectionsBegin */
  section: SectionState;
  /** Smoothed cursor, -1 to 1 on both axes, y up. Zero when calm */
  pointer: { x: number; y: number };
  /** Reduced motion: no camera drift, idle movement or bouncing */
  calm: boolean;
}

/** Anything that lives as long as the page and follows the frame. */
export interface Layer {
  resize(viewport: Viewport): void;
  update(frame: Frame): void;
  /** Frees geometries, materials, textures and render targets */
  dispose(): void;
}

/** A complete picture: the hero (photo, name) or the avatar in its sections. */
export interface View extends Layer {
  scene: Scene;
  camera: PerspectiveCamera;
}

/** The dye simulation. Runs its own offscreen pass in `simulate`. */
export interface Liquid extends Layer {
  /** Outfit colour the brush paints with; null lifts the brush */
  setDye(id: OutfitId | null): void;
  simulate(renderer: WebGLRenderer): void;
  /** Read after `simulate`: two textures take turns, so do not keep a reference */
  readonly mask: Texture;
}

/**
 * The placeholder and the final model both implement this, so swapping them touches one file.
 * It works out pose, gear, head turn and idle movement from the frame.
 */
export interface Avatar extends Layer {
  root: Object3D;
}

export type LoadAvatar = (signal: AbortSignal) => Promise<Avatar>;

/** Owns every render target and the order of passes. Nothing else draws to the screen. */
export interface Compositor {
  resize(viewport: Viewport): void;
  render(frame: Frame): void;
  dispose(): void;
}

export interface StageEvents {
  onFrame(dt: number, elapsed: number): void;
  onResize(viewport: Viewport): void;
  /** The page goes back to its static layout */
  onContextLost(): void;
}

/** Renderer, environment light, size and loop. Knows nothing about what is drawn. */
export interface Stage {
  renderer: WebGLRenderer;
  /** Shared by both views */
  environment: Texture;
  /** Reports the current size straight away, then starts the loop */
  start(events: StageEvents): void;
  dispose(): void;
}

/** Returns null when WebGL is unavailable. */
export type CreateStage = (canvas: HTMLCanvasElement) => Stage | null;

/**
 * Starts the animated page. Aborting the signal cleans up at any moment, including while
 * assets are still loading. 'static' means the plain page was left as it was.
 */
export type Mount = (root: HTMLElement, signal: AbortSignal) => Promise<'animated' | 'static'>;
