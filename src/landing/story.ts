// What should be true at each point of the page: his pose, outfit, section colour and text.
import {
  BACKTRACK,
  BACKTRACK_CAT,
  BACKTRACK_SIT,
  BACKTRACK_TURN,
  ENDING,
  PANELS,
  TRIGGERS,
  TRIP_END,
  type PanelId,
  WALK,
  walkDistance
} from './config/timeline';
import { approach, clamp, mix } from './math';
import type { StoryState } from './types';

const TRAVELLER = 3;

export interface StoryStep {
  time: number;
  goal: number;
  dt: number;
  snap: boolean;
  calm: boolean;
  tall: boolean;
}

export function createStory(stops: number) {
  const passed = new Set<string>();
  /** True after `at`; going back, it stays true a little longer. */
  const past = (name: keyof typeof TRIGGERS, backtrack = BACKTRACK) => {
    const at = TRIGGERS[name] - (passed.has(name) ? backtrack : 0);
    if (step.time > at) passed.add(name);
    else passed.delete(name);
    return passed.has(name);
  };

  let step: StoryStep;
  let walked = 0;
  let restingFor = Infinity;
  let pace = 1;

  function walk({ time, goal, dt, snap, calm }: StoryStep) {
    const before = walked;
    walked = clamp((time - WALK.from) / (TRIP_END - WALK.from), 0, 1) * walkDistance(stops);
    const speed = dt ? (walked - before) / dt : 0;
    const scrolling =
      Math.abs(goal - time) > 0.02 && time > WALK.readyFrom && time < ENDING.letsGo.to;
    restingFor = scrolling && !snap ? 0 : restingFor + dt;
    if (scrolling) {
      const target = clamp(Math.abs(speed) / WALK.naturalSpeed, WALK.minPace, WALK.maxPace);
      pace = mix(pace, speed < -0.05 ? -target : target, snap ? 1 : approach(WALK.paceRate, dt));
    }
    return restingFor < WALK.stopsAfter && !calm;
  }

  return {
    advance(next: StoryStep): StoryState {
      step = next;
      const { time, snap, tall } = next;
      if (snap) passed.delete('turnToCat');
      const walking = walk(next);

      const away = past('turnToCat', BACKTRACK_TURN);
      const sitting = past('sit', BACKTRACK_SIT) && !away;
      const painting = past('paint');
      const travelling = past('walk');
      const leftHero = past('leaveHero');
      const headphones = past('headphones');
      const beret = past('beret');
      const travelGear = past('travelGear');
      const [blue, yellow, pink] = [past('blue'), past('yellow'), past('pink')];
      const home = past('home');

      const [catHere, catGone] = [past('catComes'), past('catLeaves')];
      const catBack = past('catReturns', BACKTRACK_CAT);

      const panel = PANELS.findIndex(({ from, to }) => time > from && time < to);
      return {
        pose: travelling
          ? walking ? 'walk' : 'idle'
          : painting ? 'paint' : away ? 'lounge' : sitting ? 'sit' : 'idle',
        outfit: !leftHero ? 'visitor'
          : !headphones ? 'none'
          : !away ? 0 : !beret ? 1 : !travelGear ? 2 : 3,
        backdrop: !blue || home ? null : !away ? 0 : !yellow ? 1 : !pink ? 2 : 3,
        panel: panel < 0 ? null : (panel as PanelId),
        passport: panel === TRAVELLER || (tall && time > PANELS[TRAVELLER].from),
        hero: time <= TRIGGERS.leaveHero,
        away,
        cat: (catHere && !catGone) || catBack,
        walked,
        pace
      };
    }
  };
}
