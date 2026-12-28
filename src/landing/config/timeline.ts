// Where everything happens. Positions are on the timeline, not the scroll bar: one unit is one
// screen of scrolling, except in the `stretches` below. scroll.ts converts between the two.
import type { OutfitId } from '../outfits';

/** The last position. The closing section follows it. */
export const TIMELINE_END = 13.85;

/** Where the jobs type themselves, and where the finished list appears. */
export const WORK_LOG = { firstJob: 1.9, secondJob: 2.75, lastJob: 4.25, list: 4.6 } as const;

/** What the length of the page depends on. index.ts counts them in the finished page. */
export interface Counts {
  jobs: number;
  stops: number;
}

/** How long things take, in screens of scrolling. */
export const PACE = {
  perJob: 0.375,
  /** The middle of the Painter section. Coming and going take about one more screen */
  painter: 2,
  perMetreWalked: 2.9 / 15.1,
  /** However few jobs or stops there are, these stretches keep at least this */
  least: 0.35
} as const;

/** A part of the timeline that takes more or fewer screens to scroll than its length. */
export interface Stretch {
  from: number;
  to: number;
  screens: number;
}

/**
 * Positions never move when content is added. Instead these stretches take longer to scroll. Add
 * more here to slow other parts down; keep them in order and apart.
 */
export const stretches = ({ jobs, stops }: Counts): readonly Stretch[] => [
  { from: 0.3, to: 2.7, screens: 4.8 }, // the opening, at half speed
  {
    from: WORK_LOG.secondJob,
    to: WORK_LOG.lastJob,
    screens: Math.max(PACE.least, (jobs - 2) * PACE.perJob)
  },
  { from: 5, to: 6, screens: 2 }, // the turn to the cat, at half speed
  { from: 8, to: 10, screens: PACE.painter },
  { from: WALK.from, to: TIMELINE_END, screens: Math.max(PACE.least, walkDistance(stops) * PACE.perMetreWalked) }
];

/** Reduced motion shows only these positions: one still per section, and one per stop. */
export const restPoints = ({ stops }: Counts): readonly number[] => [
  0, 3, 6.25, 10,
  ...Array.from({ length: stops }, (_, i) => stopTime(i, stops))
];

/** Where each section's text is on show, by outfit id. */
export const PANELS = [
  { from: 1.62, to: 5.1 },
  { from: 5.88, to: 6.85 },
  { from: 7.4, to: 10.3 },
  { from: 10.95, to: Infinity }
] as const;

/** Where links and the keyboard land in each section, by outfit id. */
export const SECTION_START: Record<OutfitId, number> = {
  0: 2.3,
  1: 6.2,
  2: 7.85,
  3: 11.4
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
  travelGear: 10.5,
  walk: 10.65,
  pink: 10.7
} as const;

/** Where paper, Engineer, Cat and Painter end, for the colour behind a jump. */
export const JUMP_COLOURS = [0.6, 5.6, TRIGGERS.yellow, TRIGGERS.pink] as const;

export const BACKTRACK = 0.08;
/** The camera leaves the wider view it has of him on phones. */
export const LEAVES_PAINTER = [10.15, 10.8] as const;
/** The brushstrokes that carry the page from Painter to Traveller. */
export const STROKES_SHOW = {
  from: 10.2,
  full: 10.7,
  fades: 11.0,
  gone: 11.6
} as const;

/** Closer together where the change is hidden from view or the visitor would notice the gap. */
export const BACKTRACK_SIT = 0.03;
export const BACKTRACK_TURN = 0.03;

/** Walking past the trip's landmarks. */
export const WALK = {
  /** Scrolling counts as walking from here, just before he sets off */
  readyFrom: 10.6,
  from: 10.95,
  /** Metres walked after the last stop */
  after: 1.1,
  /** The first stop's page is on show from here */
  firstShownFrom: 11.3,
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

/** Metres walked by the end of the page: past every stop, and a little more. */
export const walkDistance = (stops: number) =>
  WALK.firstStop + Math.max(0, stops - 1) * WALK.stopSpacing + WALK.after;

/** Where on the timeline a stop is on show. */
export function stopTime(index: number, stops: number) {
  const passed = (stop: number) =>
    WALK.from +
    ((stop * WALK.stopSpacing + WALK.firstStop) / walkDistance(stops)) * (TIMELINE_END - WALK.from);
  if (index > 0) return passed(index);
  // He reaches the first stop before its page has settled, so go a little further
  const halfway = (passed(0) + passed(1)) / 2;
  return Math.max(passed(0), Math.min(WALK.firstShownFrom, halfway));
}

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
  key(10.15, PAINTER_SIDE, 2.2, 1, 1.1, 0.5, 0.9),
  // Traveller
  key(11.25, -50, 2.4, 0.95, 0.6, 0.27, 0),
  key(TIMELINE_END, -53, 2.4, 0.95, 0.6, 0.27, 0)
];
