import { CAMERA_PATH, type CameraKey } from './config/timeline';
import { easeSoft, mix, mixScale } from './math';

/** The camera keys blended at a position on the timeline. */
export function cameraAt(time: number): CameraKey {
  let i = 0;
  while (i < CAMERA_PATH.length - 2 && time > CAMERA_PATH[i + 1].at) i++;
  const a = CAMERA_PATH[i];
  const b = CAMERA_PATH[i + 1];
  const t = easeSoft(time, a.at, b.at);
  return {
    at: time,
    orbit: mix(a.orbit, b.orbit, t),
    view: mixScale(a.view, b.view, t),
    lookY: mix(a.lookY, b.lookY, t),
    cameraY: mix(a.cameraY, b.cameraY, t),
    x: mix(a.x, b.x, t),
    headLock: mix(a.headLock, b.headLock, t),
    slide: mix(a.slide, b.slide, t)
  };
}
