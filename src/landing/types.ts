// Contracts between the landing page modules. See README.md for who implements what.
import type { Object3D } from 'three';
import type { PanelId } from './config/timeline';
import type { OutfitId } from './outfits';
import type { Quality } from './quality';

/** The clips inside avatar.glb. */
export type Pose = 'idle' | 'sit' | 'lounge' | 'paint' | 'walk';

export interface Viewport {
  /** CSS pixels */
  width: number;
  height: number;
  /** Drawing buffer pixels */
  bufferWidth: number;
  bufferHeight: number;
  /** Taller than wide: phones and narrow windows */
  tall: boolean;
}

/**
 * What should be true at this point of the page. Worked out by story.ts from the timeline
 * alone, so it can be tested without a browser.
 */
export interface StoryState {
  pose: Pose;
  /** 'visitor': the landing page, where a click chooses. 'none': no gear on */
  outfit: OutfitId | 'visitor' | 'none';
  /** Section colour; null is paper */
  backdrop: OutfitId | null;
  /** Panel of text on show; null between sections */
  panel: PanelId | null;
  /** The passport can be seen. On tall screens it stays for the links on its last page */
  passport: boolean;
  /** On the landing page, where a click changes his outfit */
  hero: boolean;
  /** He has put the laptop down and turned to the cat */
  away: boolean;
  /** The cat sits beside him. On the first screen the visitor's choice decides instead */
  cat: boolean;
  /** Metres walked through the trip */
  walked: number;
  /** Speed of the walk; below zero he walks backwards */
  pace: number;
}

/** Everything a module may know about the current frame. Built once per frame by index.ts. */
export interface Frame {
  /** Seconds since the last frame, capped at STAGE.maxFrameTime */
  dt: number;
  /** Seconds of animation so far; stands still while nothing is drawn */
  now: number;
  /** Position on the timeline (config/timeline.ts), smoothed. Not the scroll position */
  time: number;
  /** Where `time` is heading */
  goal: number;
  /** Jump straight to the final state: first frame, and after a cut between sections */
  snap: boolean;
  story: StoryState;
  /** Cursor, smoothed: -1 to 1 on both axes, y down. Zero until it first moves */
  pointer: { x: number; y: number };
  /** The cursor as it is now. `inside` is false after a touch ends or the mouse leaves */
  cursor: { x: number; y: number; inside: boolean };
  /** What was tried on in the first screen. The liquid takes the colour of `chosen` */
  visitor: { chosen: OutfitId; picked: boolean };
  /** What he wears; null is nothing extra. Headphones belong to Engineer, not the first screen */
  outfit: OutfitId | null;
  /** Reduced motion: no idle movement, camera drift or bouncing */
  calm: boolean;
  viewport: Viewport;
  /** Where he stands on the screen, 0 left to 1 right */
  centre: number;
  quality: Quality;
}

/** Anything that lives as long as the page and follows the frame. */
export interface Layer {
  resize?(viewport: Viewport): void;
  update(frame: Frame): void;
  /** Frees geometries, materials, textures, render targets and listeners */
  dispose(): void;
}

/** Something in the 3D scene. There is one scene and one camera for the whole page. */
export interface SceneLayer extends Layer {
  root: Object3D;
}
