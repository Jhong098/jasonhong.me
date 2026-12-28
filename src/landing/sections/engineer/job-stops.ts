// Where on the timeline each job is in place on the laptop's screen, and which one a
// position shows. Works for any number of jobs.
import { JOBS } from '../../config/timeline';
import { clamp, ease } from '../../math';

/** Evenly apart. A single job stays at the first place. */
export const jobStops = (count: number) =>
  Array.from({ length: count }, (_, i) =>
    count > 1 ? JOBS.first + (i * (JOBS.last - JOBS.first)) / (count - 1) : JOBS.first
  );

/** -1: all are still below. 0: the first job is in place, 1: the second... */
export function jobAt(time: number, stops: readonly number[]) {
  const last = stops.length - 1;
  const apart = last > 0 ? stops[1] - stops[0] : JOBS.last - JOBS.first;
  const holds = Math.min(JOBS.holds * apart, JOBS.longestHold);
  const arrived = stops[0] - holds;
  if (time < arrived) return ease(time, JOBS.rises, arrived) - 1;
  const before = clamp(Math.floor((time - stops[0]) / apart), 0, last);
  if (before === last) return last;
  return before + ease(time, stops[before] + holds, stops[before + 1] - holds);
}
