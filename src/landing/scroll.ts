// Scroll position to timeline and back. Scroll positions are in screens (viewport heights).
import { restPoints, stretches, TIMELINE_END, type Counts, type Stretch } from './config/timeline';
import { clamp } from './math';

/** Screens this stretch adds before `time`, compared with one screen per unit. */
function extra({ from, to, screens }: Stretch, time: number) {
  const length = to - from;
  return (clamp((time - from) / length, 0, 1)) * (screens - length);
}

export function createScroll(counts: Counts) {
  const parts = stretches(counts);
  const rests = restPoints(counts);

  const toScroll = (time: number) => parts.reduce((sum, part) => sum + extra(part, time), time);

  function toTimeline(screens: number) {
    let position = screens;
    for (const { from, to, screens: inPage } of parts) {
      if (position <= from) return position;
      if (position < from + inPage) return from + ((position - from) / inPage) * (to - from);
      position -= inPage - (to - from);
    }
    return position;
  }

  return {
    counts,
    toScroll,
    toTimeline,
    /** Screens to scroll before the closing section arrives. */
    length: toScroll(TIMELINE_END),
    /** Where the timeline should be for a scroll position. */
    goalFor(screens: number, calm: boolean) {
      const time = clamp(toTimeline(screens), 0, TIMELINE_END);
      if (!calm) return time;
      return rests.reduce(
        (best, rest) => (Math.abs(rest - time) < Math.abs(best - time) ? rest : best),
        rests[0]
      );
    }
  };
}

export type Scroll = ReturnType<typeof createScroll>;
