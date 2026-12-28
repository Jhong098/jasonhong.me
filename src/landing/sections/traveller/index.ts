// Traveller: he walks through the trip, past a landmark for each stop.
import { Group } from 'three';
import { createTrip } from '../../backdrops/trip';
import { WALK } from '../../config/timeline';
import type { Frame } from '../../types';
import type { CreateSection } from '../types';

const TRAVELLER = 3;

export const create: CreateSection = async ({ camera, calm, compositor }) => {
  const stops = [...document.querySelectorAll<HTMLElement>('.stops > li')].map(({ dataset }) => dataset.stop!);
  const trip = await createTrip(stops, calm);
  await compositor.addBackdrop(TRAVELLER, trip);

  return {
    root: new Group(),
    inspect: trip.inspect,
    update({ time, story, viewport }: Frame) {
      if (story.backdrop !== TRAVELLER && !compositor.leaving(TRAVELLER)) return;
      trip.update(camera, (story.walked - WALK.firstStop) / WALK.stopSpacing, time, viewport.tall);
    },
    dispose() {}
  };
};
