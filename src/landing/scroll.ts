// Scroll position to timeline and back. Scroll positions are in screens (viewport heights).
import { REST_POINTS, SLOW_ZONES, TIMELINE_END } from './config/timeline';
import { clamp } from './math';

const extra = ({ from, to, speed }: (typeof SLOW_ZONES)[number], time: number) =>
  Math.max(0, Math.min(time, to) - from) * (1 / speed - 1);

export const toScroll = (time: number) =>
  SLOW_ZONES.reduce((screens, zone) => screens + extra(zone, time), time);

export function toTimeline(screens: number) {
  let position = screens;
  for (const zone of SLOW_ZONES) {
    if (position <= zone.from) return position;
    const inPage = (zone.to - zone.from) / zone.speed;
    if (position < zone.from + inPage) return zone.from + (position - zone.from) * zone.speed;
    position -= inPage - (zone.to - zone.from);
  }
  return position;
}

/** Screens to scroll before the closing section arrives. */
export const PAGE_LENGTH = toScroll(TIMELINE_END);

/** Where the timeline should be for a scroll position. */
export function goalFor(screens: number, calm: boolean) {
  const time = clamp(toTimeline(screens), 0, TIMELINE_END);
  if (!calm) return time;
  return REST_POINTS.reduce<number>(
    (best, rest) => (Math.abs(rest - time) < Math.abs(best - time) ? rest : best),
    REST_POINTS[0]
  );
}
