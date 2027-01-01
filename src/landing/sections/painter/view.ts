// The Painter section's camera: from beside the easel round the canvas into his eyes, and later
// out round his other side. Also places the small easels where they fit the screen.
import { Vector3, type PerspectiveCamera } from 'three';
import { STAGE } from '../../config/stage';
import { ease, mix, mixScale, RADIANS } from '../../math';
import type { CameraMove } from '../../scene/camera';
import type { Frame, Viewport } from '../../types';
import { BOARD_HEIGHT } from './board';
import { EASEL, type Spot3D } from './easels';

/** On the timeline. `still`: for reduced motion, which has no moves */
export const LOOKS = { in: [8.02, 8.65], out: [10.08, 10.6], still: [8.5, 10.3] } as const;
const HALF_FOV = Math.tan((STAGE.fov / 2) * RADIANS);
/** His eyes while he stands and paints. */
const EYES = new Vector3(-0.02, 1.42, 0.12);
const CANVAS = new Vector3(0, EASEL.y, EASEL.z);
/** Share of the screen the canvas may fill. */
const FILLS = { wide: { height: 0.84, width: 0.5 }, tall: { height: 0.6, width: 0.9 } };
/** How much of the phone's picture shift stays while we look at the canvas. */
const SHIFT_KEPT = 0.62;

interface Side {
  /** Where the canvas appears: -1 to 1 across and up */
  x: number;
  y: number;
  distance: number;
  size: number;
}
const SIDES: Record<'wide' | 'tall', Side[]> = {
  wide: [
    { x: -0.74, y: -0.6, distance: 0.98, size: 0.86 },
    { x: 0.74, y: -0.6, distance: 0.98, size: 0.86 }
  ],
  tall: [
    { x: -0.66, y: -0.66, distance: 0.36, size: 0.245 },
    { x: -0.06, y: -0.66, distance: 0.36, size: 0.245 }
  ]
};
/** When pointed at, a small easel moves this far up and inwards, as a share of the view. */
const RISES = { wide: { up: 0.42, inwards: 0.03, turns: 0.8 }, tall: { up: 0.06, inwards: 0, turns: 0.25 } };
/** The tall screen's picture is shifted up, so the small easels sit lower. */
const TALL_SHIFT = 0.21;

/** Distance, angle and height of a point seen from another. */
function polar(point: Vector3, from: Vector3) {
  const way = point.clone().sub(from);
  const distance = way.length();
  return { distance, angle: Math.atan2(way.x, way.z), height: Math.asin(way.y / distance) };
}

/** Half the view's height at one metre, so that the widest picture fits. */
function canvasView(widest: number, aspect: number, tall: boolean) {
  const fills = tall ? FILLS.tall : FILLS.wide;
  const needed = Math.max(BOARD_HEIGHT / fills.height, widest / fills.width / aspect);
  return needed / (2 * EYES.distanceTo(CANVAS));
}

export function smallEasels(widest: number, { width, height, tall }: Viewport): Spot3D[] {
  const aspect = width / height;
  const view = canvasView(widest, aspect, tall);
  const forward = CANVAS.clone().sub(EYES).normalize();
  const right = forward.clone().cross(new Vector3(0, 1, 0)).normalize();
  const up = right.clone().cross(forward);
  const rises = tall ? RISES.tall : RISES.wide;
  return SIDES[tall ? 'tall' : 'wide'].map(({ x, y, distance, size }) => {
    const position = EYES.clone()
      .addScaledVector(forward, distance)
      .addScaledVector(right, x * view * aspect * distance)
      .addScaledVector(up, (y - (tall ? TALL_SHIFT : 0)) * view * distance);
    return {
      position,
      size,
      out: up
        .clone()
        .multiplyScalar(view * distance * rises.up)
        .addScaledVector(right, -Math.sign(x) * view * aspect * distance * rises.inwards),
      yaw: Math.atan2(position.x - EYES.x, position.z - EYES.z) * rises.turns
    };
  });
}

/** How far we are inside his eyes: `coming` and `going`, 0 to 1 each. */
export function lookShares({ time, calm }: Pick<Frame, 'time' | 'calm'>) {
  if (calm) return { coming: Number(time > LOOKS.still[0] && time < LOOKS.still[1]), going: 0 };
  return { coming: ease(time, ...LOOKS.in), going: ease(time, ...LOOKS.out) };
}

export function createCanvasView(camera: PerspectiveCamera, widest: number): CameraMove {
  const look = new Vector3();
  return (frame, target) => {
    const { coming, going } = lookShares(frame);
    if (coming === 0 || going === 1) return { share: 0, shift: 1 };
    const away = going > 0 ? going : 1 - coming;
    const outside = polar(camera.position, target);
    const inside = polar(EYES, CANVAS);
    const near = 1 - ease(away, going > 0 ? 0.3 : 0.22, 1);
    const round = 1 - ease(away, 0, 0.9);
    // Out past his right side, not back the way it came
    const start = going > 0 && outside.angle < 0 ? outside.angle + Math.PI * 2 : outside.angle;
    const angle = mix(start, Math.PI, round);
    const height = mix(outside.height, inside.height, near);
    const distance = mixScale(outside.distance, inside.distance, near);
    look.copy(target).lerp(CANVAS, near);
    camera.position
      .set(Math.sin(angle) * Math.cos(height), Math.sin(height), Math.cos(angle) * Math.cos(height))
      .multiplyScalar(distance)
      .add(look);
    camera.lookAt(look);
    const view = canvasView(widest, camera.aspect, frame.viewport.tall);
    camera.fov = (2 * Math.atan(mix(HALF_FOV, view, near))) / RADIANS;
    const share = coming * (1 - going);
    return { share, shift: mix(1, SHIFT_KEPT, share) };
  };
}
