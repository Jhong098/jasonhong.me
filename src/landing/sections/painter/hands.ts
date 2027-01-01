// His hands while he paints: the brush follows a point on the canvas, and his body leans where the
// arm cannot reach. The other hand holds the palette.
import {
  ExtrudeGeometry,
  Group,
  Mesh,
  MeshStandardMaterial,
  Path,
  Quaternion,
  Shape,
  SphereGeometry,
  Vector3
} from 'three';
import { approach, ease } from '../../math';
import { positionOf } from '../../scene/arm';
import type { Avatar } from '../../scene/avatar';

const v = (x: number, y: number, z: number) => new Vector3(x, y, z);

/** On the brush as it was modelled: its tip, its end, and where he holds it. */
const BRUSH = { tip: v(-0.394, 0.685, 0.089), end: v(-0.52, 0.882, 0.083), grip: v(-0.485, 0.83, 0.085) };
/** Which way the brush points. */
const POINTS = v(0.42, 0.62, 1).normalize();
/** Seen through his eyes the brush is longer, so his hand hides less of the picture. */
const LONGER = 0.75;
/** How fast the hand follows, per second. */
const FOLLOWS = { painting: 30, resting: 7 };
const RIGHT = { fingers: v(0.25, 0.35, 1), palm: v(1, -0.15, -0.2), elbow: v(-1, -0.95, -0.35) };
const LEFT = {
  wrist: v(0.31, 1.125, 0.27), fingers: v(0.12, 0.1, 1), palm: v(0, 1, 0), elbow: v(0.7, -0.7, -0.2)
};
const PAINTS = ['#FF4F5E', '#FFCB3D', '#1E3CAA', '#17694A', '#FBF8F2', '#1C1A17', '#52C7F5'];

function createPalette(wood: MeshStandardMaterial) {
  const palette = new Group();
  const shape = new Shape();
  shape.absellipse(0, 0, 0.105, 0.078, 0, Math.PI * 2);
  const hole = new Path();
  hole.absellipse(-0.06, -0.03, 0.016, 0.013, 0, Math.PI * 2);
  shape.holes.push(hole);
  const board = new Mesh(new ExtrudeGeometry(shape, { depth: 0.006, bevelEnabled: false, curveSegments: 40 }), wood);
  board.rotation.x = -Math.PI / 2;
  palette.add(board);
  PAINTS.forEach((color, i) => {
    const angle = -0.55 + i * 0.62;
    const paint = new Mesh(
      new SphereGeometry(0.0135 + (i % 3) * 0.002, 18, 12),
      new MeshStandardMaterial({ color, roughness: 0.35 })
    );
    paint.scale.y = 0.45;
    paint.position.set(Math.cos(angle) * 0.074, 0.009, -Math.sin(angle) * 0.05);
    palette.add(paint);
  });
  palette.rotation.set(0.32, -0.35, -0.12);
  palette.visible = false;
  return palette;
}

export function createHands({ arms, brush, body }: Avatar, wood: MeshStandardMaterial) {
  const palette = createPalette(wood);
  const hand = brush.parent!;
  const leftHand = arms.left.hand;
  const brushPlace = brush.position.clone();
  const wanted = v(-0.12, 1.04, 0.46);
  const tip = v(0, 0, 0);
  const end = v(0, 0, 0);
  const goal = v(0, 0, 0);
  const lean = v(0, 0, 0);
  /** From the wrist to the tip of the brush, as it was last frame */
  const reach = v(0, 0.03, 0.2);
  const turn = new Quaternion();
  const parent = new Quaternion();
  const none = new Quaternion();

  function lengthenBrush(share: number) {
    const longer = 1 + LONGER * share;
    goal.copy(BRUSH.grip).multiply(brush.scale).applyQuaternion(brush.quaternion).multiplyScalar(1 - longer);
    brush.position.copy(brushPlace).add(goal);
    brush.scale.multiplyScalar(longer);
  }

  function paint(share: number) {
    for (let i = 0; i < 2; i++) {
      goal.copy(wanted).sub(reach);
      arms.right.reach(goal, RIGHT.fingers, RIGHT.palm, share, RIGHT.elbow);
      brush.localToWorld(tip.copy(BRUSH.tip));
      brush.localToWorld(end.copy(BRUSH.end));
      turn.setFromUnitVectors(tip.clone().sub(end).normalize(), POINTS).slerp(none, 1 - share);
      hand.parent!.getWorldQuaternion(parent);
      hand.quaternion.premultiply(parent.clone().invert().multiply(turn).multiply(parent));
      hand.updateMatrixWorld(true);
      brush.localToWorld(tip.copy(BRUSH.tip));
      reach.copy(tip).sub(positionOf(hand));
    }
    lean.copy(wanted).sub(tip).multiplyScalar(share); // what the arm could not reach
    body.position.add(lean);
    body.updateMatrixWorld(true);
  }

  return {
    palette,
    lean,
    /** Everything as the avatar left it. */
    rest() {
      brush.position.copy(brushPlace);
      lean.set(0, 0, 0);
      body.position.x = body.position.z = 0;
      palette.visible = false;
    },
    /** `at` is where the brush should go. `eyes` and `holds` are 0 to 1: how far each hand is in place. */
    update(dt: number, at: Vector3, touching: boolean, eyes: number, holds: number, snap: boolean) {
      body.position.x = body.position.z = 0;
      body.updateMatrixWorld(true);
      wanted.lerp(at, snap ? 1 : approach(touching ? FOLLOWS.painting : FOLLOWS.resting, dt));
      lengthenBrush(eyes);
      palette.visible = holds > 0.01;
      if (palette.visible) {
        arms.left.reach(LEFT.wrist, LEFT.fingers, LEFT.palm, holds, LEFT.elbow);
      }
      lean.set(0, 0, 0);
      if (eyes > 0.01) paint(eyes);
      if (palette.visible) {
        palette.position.copy(positionOf(leftHand)).add(goal.set(0, 0.03, 0.09));
        palette.scale.setScalar(Math.max(0.001, ease(holds, 0.55, 1)));
      }
    }
  };
}
