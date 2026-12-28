// What should be true at each point of the page: his pose, outfit, section colour and text.
import {
  BACKTRACK,
  BACKTRACK_SIT,
  BACKTRACK_TURN,
  PANELS,
  TIMELINE_END,
  TRIGGERS,
  WALK,
  walkDistance
} from './config/timeline';
import { approach, clamp, mix } from './math';
import type { OutfitId } from './outfits';
import type { StoryState } from './types';

export interface StoryStep {
  time: number;
  goal: number;
  dt: number;
  snap: boolean;
  calm: boolean;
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
    walked = clamp((time - WALK.from) / (TIMELINE_END - WALK.from), 0, 1) * walkDistance(stops);
    const speed = dt ? (walked - before) / dt : 0;
    const scrolling = Math.abs(goal - time) > 0.02 && time > WALK.readyFrom;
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
      const { time, snap } = next;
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

      const [catHere, catGone] = [past('catComes'), past('catLeaves')];

      const panel = PANELS.findIndex(({ from, to }) => time > from && time < to);
      return {
        pose: travelling
          ? walking ? 'walk' : 'idle'
          : painting ? 'paint' : away ? 'lounge' : sitting ? 'sit' : 'idle',
        outfit: !leftHero ? 'visitor'
          : !headphones ? 'none'
          : !away ? 0 : !beret ? 1 : !travelGear ? 2 : 3,
        backdrop: !blue ? null : !away ? 0 : !yellow ? 1 : !pink ? 2 : 3,
        panel: panel < 0 ? null : (panel as OutfitId),
        hero: time <= TRIGGERS.leaveHero,
        away,
        cat: catHere && !catGone,
        walked,
        pace
      };
    }
  };
}
