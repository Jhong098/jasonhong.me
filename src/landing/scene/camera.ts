// The one camera. It follows the keys in config/timeline.ts, except in Engineer: there it swings
// round into his eyes to read the laptop, and leaves by turning to the cat.
import { PerspectiveCamera, Vector3 } from 'three';
import { cameraAt } from '../camera-path';
import { CAT, EYES, LID, STAGE } from '../config/stage';
import { ease, mix, mixScale, RADIANS } from '../math';
import type { Frame } from '../types';

const HALF_FOV = Math.tan((STAGE.fov / 2) * RADIANS);
/** Screens narrower than this (width by height) step back so he still fits. */
const FITS_FROM = 0.75;
const MARGIN = 1.08;
/** On tall screens the last picture steps back further, until all of them fit side by side. */
const GOODBYE = { from: 13.95, to: 14.95 };
const GOODBYE_WIDTH = 1.66;
/** Radians the camera drifts with the cursor. */
const DRIFT = 0.035;

const INTO_EYES = { from: 1.26, to: 1.78 };
const OUT_OF_EYES = { from: 5.52, to: 5.98 };
const TURN_TO_CAT = { from: 5.2, to: 5.43 };
/** Share of the screen the laptop's lid fills. */
const SCREEN_FILL = { wide: { height: 0.82, width: 0.93 }, tall: { height: 0.63, width: 9 } };
/** How far ahead of the eyes the camera looks while it turns to the cat, in metres. */
const LOOK_AHEAD = 0.72;
/** Raises the picture on phones, where the text covers the lower part. */
const TALL_SHIFT = { amount: -0.34, from: 1.9, to: 2.3 };

/**
 * A section's own camera move, made after the path. `target` is what the path looks at. Returns
 * how far it has taken over, 0 to 1, and how much of the phone's shift upwards to keep.
 */
export type CameraMove = (frame: Frame, target: Vector3) => { share: number; shift: number };

export function createCamera() {
  const camera = new PerspectiveCamera(STAGE.fov, 1, STAGE.near, STAGE.far);
  const target = new Vector3();
  const pathPosition = new Vector3();
  const pathLook = new Vector3();
  const lidCentre = new Vector3();
  const aim = new Vector3();
  const fromAim = new Vector3();
  const fromLid = new Vector3();
  const toLaptop = new Vector3();
  const toCat = new Vector3();
  const look = new Vector3();
  const eyes = new Vector3(...EYES);
  const cat = new Vector3(...CAT);

  const degrees = (halfHeight: number) => (2 * Math.atan(halfHeight)) / RADIANS;

  function alongPath({ time, calm, pointer, story, viewport }: Frame) {
    const { tall } = viewport;
    const key = cameraAt(time, tall);
    const nearCat = tall && story.away ? 1 - ease(time, 6.65, 7.4) : 0;
    const fit = Math.max(1, FITS_FROM / camera.aspect);
    const goodbye = tall
      ? mix(1, Math.max(1, GOODBYE_WIDTH / fit), ease(time, GOODBYE.from, GOODBYE.to))
      : 1;
    const view = key.view * fit * (1 + 0.2 * nearCat) * goodbye;
    const distance = (view / (2 * HALF_FOV)) * MARGIN;
    const angle = key.orbit * (tall ? 0.5 : 1) * RADIANS + (calm ? 0 : pointer.x * DRIFT);

    target.set(0, key.lookY, 0);
    camera.position.set(Math.sin(angle) * distance, key.cameraY, Math.cos(angle) * distance);
    camera.lookAt(target);
    const slide = key.slide - 0.17 * nearCat;
    camera.position.x -= Math.cos(angle) * slide;
    camera.position.z += Math.sin(angle) * slide;
    return { x: tall ? 0.5 : key.x, distance };
  }

  function throughEyes(inside: number, outside: number, distance: number, frame: Frame) {
    const { time, calm, viewport } = frame;
    camera.updateMatrixWorld();
    pathPosition.copy(camera.position);
    camera.getWorldDirection(pathLook).multiplyScalar(distance).add(pathPosition);

    lidCentre
      .set(0, LID.height / 2, 0)
      .applyAxisAngle(aim.set(1, 0, 0), LID.open)
      .add(aim.set(0, LID.y - 0.009 * inside, LID.z));
    fromLid.copy(eyes).sub(lidCentre);

    // Swing round him: distance, angle and height change separately, so it reads as one move.
    const near = ease(inside, 0, 0.8);
    const around = ease(inside, 0.04, 1);
    aim.copy(target).lerp(lidCentre, ease(inside, 0, 0.6));
    fromAim.copy(camera.position).sub(target);
    const [startRadius, endRadius] = [fromAim.length(), fromLid.length()];
    const radius = mixScale(startRadius, endRadius, near);
    const angle = mix(Math.atan2(fromAim.x, fromAim.z), Math.PI, around);
    const height =
      mix(Math.asin(fromAim.y / startRadius), Math.asin(fromLid.y / endRadius), around) +
      0.25 * Math.sin(around * Math.PI);
    camera.position
      .set(
        Math.sin(angle) * Math.cos(height),
        Math.sin(height),
        Math.cos(angle) * Math.cos(height)
      )
      .multiplyScalar(radius)
      .add(aim);
    camera.lookAt(aim);
    const fill = viewport.tall ? SCREEN_FILL.tall : SCREEN_FILL.wide;
    const lidView =
      Math.max(LID.height / fill.height, LID.width / fill.width / camera.aspect) / (2 * endRadius);
    camera.fov = degrees(mix(HALF_FOV, lidView, near));

    if (calm || time <= TURN_TO_CAT.from) return;
    const turned = ease(time, TURN_TO_CAT.from, TURN_TO_CAT.to);
    toLaptop.copy(aim).sub(camera.position).normalize();
    toCat.copy(cat).sub(camera.position).normalize();
    toLaptop.lerp(toCat, turned);
    toLaptop.y += Math.sin(turned * Math.PI) * 0.1;
    look.copy(camera.position).addScaledVector(toLaptop.normalize(), LOOK_AHEAD);
    camera.position.lerp(pathPosition, outside * outside);
    camera.position.y += Math.sin(outside * Math.PI) * 0.12;
    camera.lookAt(look.lerp(pathLook, outside));
    const catView = degrees(Math.max(0.33, 0.24 / camera.aspect) / LOOK_AHEAD);
    camera.fov = mix(mix(camera.fov, catView, turned), STAGE.fov, ease(outside, 0, 0.55));
  }

  const view = {
    camera,
    /** Set by a section that takes the camera along */
    move: null as CameraMove | null,
    update(frame: Frame) {
      const { time, calm, story, viewport } = frame;
      camera.aspect = viewport.width / viewport.height;
      camera.fov = STAGE.fov;
      const { x, distance } = alongPath(frame);

      const inside = calm
        ? Number(time > 1.5 && !story.away)
        : ease(time, INTO_EYES.from, INTO_EYES.to);
      const outside = calm ? 0 : ease(time, OUT_OF_EYES.from, OUT_OF_EYES.to);
      const throughHisEyes = inside * (1 - outside);
      if (throughHisEyes > 0) throughEyes(inside, outside, distance, frame);

      const { share, shift } = view.move?.(frame, target) ?? { share: 0, shift: 1 };

      // Slide the picture sideways, or up on phones, without turning the camera.
      camera.updateProjectionMatrix();
      const { elements } = camera.projectionMatrix;
      frame.centre = mix(x, 0.5, Math.max(throughHisEyes, share));
      elements[8] = 1 - 2 * frame.centre;
      if (viewport.tall) {
        elements[9] =
          TALL_SHIFT.amount * ease(time, TALL_SHIFT.from, TALL_SHIFT.to) * (1 - throughHisEyes) * shift;
      }
      camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
      camera.updateMatrixWorld();
    }
  };
  return view;
}

export type View = ReturnType<typeof createCamera>;
