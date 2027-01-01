// A two-bone arm that can put a wrist anywhere. Make it before the avatar is posed.
import { Matrix4, Quaternion, Vector3, type Object3D } from 'three';

export type Side = 'Left' | 'Right';

/** A hand's axes: which way the fingers point, and which way the palm faces. */
function handTurn(fingers: Vector3, palm: Vector3) {
  const y = palm.clone().normalize();
  const x = fingers.clone().addScaledVector(y, -fingers.dot(y)).normalize();
  return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x, y, x.clone().cross(y)));
}

export const positionOf = (object: Object3D) => object.getWorldPosition(new Vector3());

export function createArm(model: Object3D, side: Side) {
  const bone = (name: string) => model.getObjectByName(side + name)!;
  const [upper, fore, hand] = [bone('Arm'), bone('ForeArm'), bone('Hand')];
  const sign = side === 'Left' ? 1 : -1;
  model.updateMatrixWorld(true);
  // As modelled: fingers down and out, palm in
  const modelled = handTurn(new Vector3(0.514 * sign, -0.857, 0), new Vector3(-0.857 * sign, -0.514, 0))
    .invert()
    .multiply(hand.getWorldQuaternion(new Quaternion()));
  const upperLength = positionOf(upper).distanceTo(positionOf(fore));
  const foreLength = positionOf(fore).distanceTo(positionOf(hand));

  const turn = new Quaternion();
  const parent = new Quaternion();
  function swing(object: Object3D, from: Vector3, to: Vector3) {
    turn.setFromUnitVectors(from.normalize(), to.normalize());
    object.parent!.getWorldQuaternion(parent);
    object.quaternion.premultiply(parent.clone().invert().multiply(turn).multiply(parent));
    object.updateMatrixWorld(true);
  }

  return {
    hand,
    shoulder: () => positionOf(upper),
    /**
     * Moves the wrist towards `goal`. `amount` 0 leaves the clip alone and 1 is all the way;
     * `elbow` is the direction it points; `arc` lifts the hand on the way, in metres.
     */
    reach(goal: Vector3, fingers: Vector3, palm: Vector3, amount: number, elbow: Vector3, arc = 0) {
      const shoulder = positionOf(upper);
      const elbowBefore = positionOf(fore);
      const handBefore = hand.getWorldQuaternion(new Quaternion());
      const wrist = positionOf(hand).lerp(goal, amount);
      wrist.y += Math.sin(amount * Math.PI) * arc;
      const way = wrist.sub(shoulder);
      const distance = Math.min(way.length(), (upperLength + foreLength) * 0.998);
      way.normalize();
      const end = shoulder.clone().addScaledVector(way, distance);

      const pole = elbowBefore.clone().sub(shoulder).normalize().lerp(elbow, amount);
      pole.addScaledVector(way, -pole.dot(way)).normalize();
      const along = (upperLength ** 2 - foreLength ** 2 + distance ** 2) / (2 * distance);
      const elbowAfter = shoulder
        .clone()
        .addScaledVector(way, along)
        .addScaledVector(pole, Math.sqrt(Math.max(0, upperLength ** 2 - along ** 2)));

      swing(upper, elbowBefore.sub(shoulder), elbowAfter.sub(shoulder));
      const joint = positionOf(fore);
      swing(fore, positionOf(hand).sub(joint), end.sub(joint));
      handBefore.slerp(handTurn(fingers, palm).multiply(modelled), amount);
      hand.parent!.getWorldQuaternion(parent);
      hand.quaternion.copy(parent.invert().multiply(handBefore));
      hand.updateMatrixWorld(true);
    }
  };
}

export type Arm = ReturnType<typeof createArm>;
