// Where everything happens. Positions are on the timeline, not the scroll bar: one unit is one
// screen of scrolling, except in SLOW_ZONES. scroll.ts converts between the two.
import type { OutfitId } from '../outfits';

/**
 * How long the Painter section lasts, in screens of scrolling. Everything after it moves along.
 * It needs at least 1, for the camera to arrive and leave.
 */
const PAINTER_LENGTH = 2.9;
const PAINTER_START = 7.4;
const PAINTER_END = PAINTER_START + PAINTER_LENGTH;
/** A position counted from the end of the Painter section. */
const fromPainterEnd = (distance: number) => Number((PAINTER_END + distance).toFixed(3));

/** The last position. The closing section follows it. */
export const TIMELINE_END = fromPainterEnd(3.55);

/** Stretches where the page scrolls further for the same distance on the timeline. */
export const SLOW_ZONES = [
  { from: 0.3, to: 2.7, speed: 0.5 }, // the opening
  { from: 5, to: 6, speed: 0.5 } // the turn to the cat
] as const;

/** Reduced motion shows only these positions, one still per section. */
export const REST_POINTS = [0, 3, 6.25, fromPainterEnd(-0.3), fromPainterEnd(2.1)] as const;

/** Where each section's text is on show, by outfit id. */
export const PANELS = [
  { from: 1.62, to: 5.1 },
  { from: 5.88, to: 6.85 },
  { from: PAINTER_START, to: PAINTER_END },
  { from: fromPainterEnd(0.65), to: Infinity }
] as const;

/** Where links and the keyboard land in each section, by outfit id. */
export const SECTION_START: Record<OutfitId, number> = {
  0: 2.3,
  1: 6.2,
  2: 7.85,
  3: fromPainterEnd(1.1)
};

/** Where things change. Scrolling back, they change again BACKTRACK earlier, so nothing flickers. */
export const TRIGGERS = {
  leaveHero: 0.3,
  sit: 0.6,
  blue: 0.62,
  headphones: 0.72,
  /** The cat is there between these two, except on the first screen */
  catComes: 5.12,
  turnToCat: 5.43,
  catLeaves: 6.85,
  paint: 7.15,
  yellow: 7.2,
  beret: 7.45,
  travelGear: fromPainterEnd(0.2),
  walk: fromPainterEnd(0.35),
  pink: fromPainterEnd(0.4)
} as const;

/** Where paper, Engineer, Cat and Painter end, for the colour behind a jump. */
export const JUMP_COLOURS = [0.6, 5.6, TRIGGERS.yellow, TRIGGERS.pink] as const;

export const BACKTRACK = 0.08;
/** The camera leaves the wider view it has of him on phones. */
export const LEAVES_PAINTER = [fromPainterEnd(-0.15), fromPainterEnd(0.5)] as const;
/** The brushstrokes that carry the page from Painter to Traveller. */
export const STROKES_SHOW = {
  from: fromPainterEnd(-0.1),
  full: fromPainterEnd(0.4),
  fades: fromPainterEnd(0.7),
  gone: fromPainterEnd(1.3)
} as const;

/** Closer together where the change is hidden from view or the visitor would notice the gap. */
export const BACKTRACK_SIT = 0.03;
export const BACKTRACK_TURN = 0.03;

/** Walking past the trip's landmarks. */
export const WALK = {
  /** Scrolling counts as walking from here, just before he sets off */
  readyFrom: fromPainterEnd(0.3),
  from: fromPainterEnd(0.65),
  /** Metres walked by the end of the page: past every stop, and a little more */
  distance: 15.1,
  /** The first stop's page is on show from here */
  firstShownFrom: fromPainterEnd(1),
  firstStop: 0.5,
  stopSpacing: 2.7,
  /** Metres a second at which the walk plays at its own speed */
  naturalSpeed: 1.15,
  /** How fast his pace follows the scrolling, per second */
  paceRate: 6,
  minPace: 0.7,
  maxPace: 2.2,
  /** Seconds he keeps walking after the scrolling stops */
  stopsAfter: 0.3
} as const;

export interface CameraKey {
  at: number;
  /** Degrees round him; 0 is in front */
  orbit: number;
  /** Metres of him that fit the height of the screen */
  view: number;
  /** Height the camera looks at, and its own height, in metres */
  lookY: number;
  cameraY: number;
  /** Where he stands on a wide screen, 0 left to 1 right */
  x: number;
  /** Metres the camera has moved to his left */
  slide: number;
}

const key = (
  at: number, orbit: number, view: number, lookY: number, cameraY: number,
  x: number, slide: number
): CameraKey => ({ at, orbit, view, lookY, cameraY, x, slide });

const PAINTER_SIDE = 60;

/** The camera eases from each line to the next. In Engineer, scene/camera.ts takes over. */
//    at     orbit         view  lookY cameraY x     slide
export const CAMERA_PATH: readonly CameraKey[] = [
  // landing
  key(0,     0,            0.95, 1.36, 1.42, 0.5,  0),
  key(0.3,   0,            0.95, 1.36, 1.42, 0.5,  0),
  // back up while he sits down, puts his headphones on and opens the laptop
  key(0.64,  10,           1.95, 0.74, 0.9,  0.5,  0),
  key(0.92,  16,           1.42, 0.56, 0.74, 0.5,  0),
  key(1.28,  24,           1.3,  0.5,  0.72, 0.5,  0),
  // Engineer
  key(5.1,   24,           1.3,  0.5,  0.72, 0.5,  0),
  // Cat
  key(5.2,   13,           1.5,  0.47, 0.62, 0.25, 0),
  key(5.85,  13,           1.5,  0.47, 0.62, 0.25, 0),
  key(6.65,  9,            1.5,  0.47, 0.62, 0.25, 0),
  // Painter: he stays to the right and the left side is free
  key(7.65,  PAINTER_SIDE, 2.2,  1,    1.1,  0.5,  0.9),
  key(8,     PAINTER_SIDE, 2.2,  1,    1.1,  0.5,  0.9),
  key(fromPainterEnd(-0.15), PAINTER_SIDE, 2.2, 1, 1.1, 0.5, 0.9),
  // Traveller
  key(fromPainterEnd(0.95), -50, 2.4, 0.95, 0.6, 0.27, 0),
  key(TIMELINE_END, -53, 2.4, 0.95, 0.6, 0.27, 0)
];
