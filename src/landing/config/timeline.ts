// Where everything happens. Positions are on the timeline, not the scroll bar: one unit is one
// screen of scrolling, except in the `stretches` below. scroll.ts converts between the two.
import type { OutfitId } from '../outfits';

/** He reaches the end of the walk. After it he parks the suitcase and says goodbye. */
export const TRIP_END = 13.85;

/** The last section, by number after the four outfits. */
export const CONTACT = 4;
export type PanelId = OutfitId | typeof CONTACT;

/**
 * The ending differs: wide screens first go close to the tags on the suitcase, then out to him.
 * Tall ones go straight to him, while the passport turns to a page with the links as stamps.
 */
export const ENDING = {
  /** Where the timeline ends */
  end: { wide: 17.1, tall: 15.75 },
  /** The links are on show: the camera is at the tags, or the stamps have come down */
  links: 14.95,
  /** Wide screens: him, the cat and the suitcase */
  goodbye: 16.7,
  /** Tall screens get to him this much sooner */
  sooner: 1.1,
  /** He lets go of the suitcase, and it rolls to its place */
  letsGo: { from: 13.92, to: 14.08 },
  parks: { from: 14.05, to: 14.5 },
  /** The tags turn round to show their cards, and can be pressed after that */
  turns: { from: 14.2, to: 14.62 },
  /** The passport turns to its last page, on tall screens */
  stamps: 14.05
} as const;

export const timelineEnd = (tall: boolean) => (tall ? ENDING.end.tall : ENDING.end.wide);

/** Where the goodbye would be on a wide screen, so both endings share its timing. */
export const goodbyeTime = (time: number, tall: boolean) => (tall ? time + ENDING.sooner : time);

/** The same moment after the screen was turned, or a window made taller than wide. */
export function afterTurning(time: number, toTall: boolean) {
  if (time <= ENDING.links) return time;
  const turned = toTall ? Math.max(ENDING.links, time - ENDING.sooner) : time + ENDING.sooner;
  return Math.min(turned, timelineEnd(toTall));
}

/** Where the job windows take turns on the laptop's screen. */
export const JOBS = {
  /** The first one starts to come up */
  rises: 1.9,
  first: 2.25,
  last: 4.73,
  /** Each stays in place this long either side, as a share of the way to the next... */
  holds: 0.1452,
  /** ...but no longer than this */
  longestHold: 0.09
} as const;

const OPENING_ENDS = 2.7;

/** What the length of the page depends on. index.ts counts them in the finished page. */
export interface Counts {
  jobs: number;
  stops: number;
}

/** How long things take, in screens of scrolling. */
export const PACE = {
  /** For each further job */
  perJob: 0.5075,
  /** At the easel, painting. Coming and going take another four screens */
  painter: 1.4,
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
  { from: 0.3, to: OPENING_ENDS, screens: 4.8 }, // the opening, at half speed
  {
    // The jobs, from where the opening ends
    from: OPENING_ENDS,
    to: JOBS.last,
    screens: Math.max(PACE.least, (jobs - 1) * PACE.perJob)
  },
  { from: 5, to: 6, screens: 2 }, // the turn to the cat, at half speed
  { from: 7.25, to: 8.65, screens: 2.8 }, // the easel unfolds and we move into his eyes, at half speed
  { from: 8.65, to: 10.05, screens: PACE.painter },
  { from: 10.05, to: 10.65, screens: 1.2 }, // and out again
  { from: WALK.from, to: TRIP_END, screens: Math.max(PACE.least, walkDistance(stops) * PACE.perMetreWalked) }
];

/** Reduced motion shows only these positions: one still per section and stop, two for the ending. */
export const restPoints = ({ stops }: Counts, tall: boolean): readonly number[] => [
  0, 3, 6.25, 9.4,
  ...Array.from({ length: stops }, (_, i) => stopTime(i, stops)),
  ENDING.links,
  ...(tall ? [] : [ENDING.goodbye])
];

/** Where each section's text is on show, by number. */
export const PANELS = [
  { from: 1.62, to: 5.1 },
  { from: 5.88, to: 6.85 },
  { from: 7.4, to: 10.1 },
  { from: 10.95, to: 13.98 },
  { from: 14.4, to: Infinity }
] as const;

/** Where links and the keyboard land in each section. */
export const SECTION_START: Record<PanelId, number> = {
  0: 2.3,
  1: 6.2,
  2: 9.2,
  3: 11.4,
  4: ENDING.links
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
  pink: 10.7,
  /** Back to the colour of paper */
  home: 14.1,
  /** The cat joins them for the goodbye */
  catReturns: 14.49
} as const;

/** Where the parts of the menu start, first screen included, and where the last one ends. */
export const menuBounds = (tall: boolean) => [
  0, TRIGGERS.blue, TRIGGERS.turnToCat, TRIGGERS.yellow, TRIGGERS.pink, TRIGGERS.home,
  timelineEnd(tall)
];

/** Where the first screen and the four sections end, for the colour behind a jump. */
export const JUMP_COLOURS = [0.6, 5.6, TRIGGERS.yellow, TRIGGERS.pink, TRIGGERS.home] as const;

export const BACKTRACK = 0.08;
/** Closer together where the change is hidden from view or the visitor would notice the gap. */
export const BACKTRACK_SIT = 0.03;
export const BACKTRACK_TURN = 0.03;
export const BACKTRACK_CAT = 0.04;

/** Walking through the trip. */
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

/** The passport shows its closed cover until here. */
export const FIRST_PAGE_FROM = 11.12;

/** Metres walked by the end of the trip: past every stop, and a little more. */
export const walkDistance = (stops: number) =>
  WALK.firstStop + Math.max(0, stops - 1) * WALK.stopSpacing + WALK.after;

/** Where on the timeline a stop is on show. */
export function stopTime(index: number, stops: number) {
  const passed = (stop: number) =>
    WALK.from +
    ((stop * WALK.stopSpacing + WALK.firstStop) / walkDistance(stops)) * (TRIP_END - WALK.from);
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

/** The camera eases from each line to the next. In Engineer, scene/camera.ts takes over. */
//    at     orbit         view  lookY cameraY x     slide
const TO_TRIP_END: readonly CameraKey[] = [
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
  // Painter: beside the easel. sections/painter/view.ts then goes into his eyes and out again
  key(7.4,   48,           2.15, 0.96, 1.05, 0.6,  0),
  key(8.8,   48,           2.15, 0.96, 1.05, 0.6,  0),
  key(9.3,   -50,          2.15, 0.96, 0.9,  0.5,  0),
  key(10.6,  -50,          2.15, 0.96, 0.9,  0.5,  0),
  // Traveller
  key(11.25, -50,          2.4,  0.95, 0.6,  0.27, 0),
  key(TRIP_END, -53,       2.4,  0.95, 0.6,  0.27, 0)
];
/** Him, the cat and the suitcase */
const ALL_OF_THEM = [0, 2.05, 0.72, 0.9, 0.5, -0.34] as const;
/** On the suitcase's handle */
const TAGS = [0, 0.66, 0.5, 0.56, 0.5, -0.72] as const;

export const CAMERA_PATH = {
  wide: [
    ...TO_TRIP_END,
    key(14.6, ...TAGS),
    key(15.3, ...TAGS),
    key(16.3, ...ALL_OF_THEM),
    key(ENDING.end.wide, ...ALL_OF_THEM)
  ],
  tall: [...TO_TRIP_END, key(ENDING.links, ...ALL_OF_THEM), key(ENDING.end.tall, ...ALL_OF_THEM)]
} as const satisfies Record<string, readonly CameraKey[]>;
