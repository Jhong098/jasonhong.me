// The avatar: which clip plays, the hop between sitting and standing, and where his head turns.
import {
  AnimationMixer,
  CanvasTexture,
  Euler,
  FrontSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  Quaternion,
  type AnimationAction,
  type Object3D
} from 'three';
import type { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { cameraAt } from '../camera-path';
import { PANELS } from '../config/timeline';
import { disposeTree } from '../dispose';
import { approach, clamp, mix, RADIANS } from '../math';
import type { Frame, Pose, SceneLayer } from '../types';
import { advance, spring } from './spring';

const POSES: readonly Pose[] = ['idle', 'sit', 'lounge', 'paint', 'walk'];

/** Seconds. He leaves the ground when he sits down or gets up, and changes pose in the air. */
const HOP = { duration: 0.52, height: 0.16, changesAt: 0.13, squash: 0.05, squashSeconds: 0.6 };
const BLEND = { hop: 0.16, quick: 0.25, slow: 0.45, quickBefore: 2 };
const SIT_SPEED = 0.35;
/** A small nod while he works. */
const NOD = { from: 2, rate: 9.4, angle: 0.018 };
/** Radians. The neck takes the first share of a turn and the head the rest. */
const LOOK = { yaw: 0.6, orbit: 0.7, maxYaw: 0.85, pitch: 0.42, up: -0.28, down: 0.35, neckShare: 0.4 };
const LOOK_AT_CAT = { yaw: 0.52, pitch: 0.42 };
/** While we look through his eyes his head is taken away, or it would block the view. */
const HEAD_HIDDEN = { from: 5.17, to: 5.69 };
const BRUSH_DELAY = 0.25;

const low = (pose: Pose) => pose === 'sit' || pose === 'lounge';

/** A soft round shadow for the floor. */
export function floorShadow() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const context = canvas.getContext('2d')!;
  const gradient = context.createRadialGradient(64, 64, 0, 64, 64, 64);
  gradient.addColorStop(0, '#0007');
  gradient.addColorStop(1, '#0000');
  context.fillStyle = gradient;
  context.fillRect(0, 0, 128, 128);
  const shadow = new Mesh(
    new PlaneGeometry(1.2, 1),
    new MeshBasicMaterial({ transparent: true, depthWrite: false, map: new CanvasTexture(canvas) })
  );
  shadow.rotation.x = -Math.PI / 2;
  return shadow;
}

export function createAvatar({ scene: model, animations }: GLTF) {
  const root = new Group();
  const body = new Group();
  body.add(model);
  root.add(body, floorShadow());

  const part = (name: string) => {
    const found = model.getObjectByName(name);
    if (!found) throw new Error(`avatar.glb has no "${name}"`);
    return found;
  };
  model.traverse((object) => {
    if (!(object instanceof Mesh)) return;
    object.frustumCulled = false; // clips move him out of the box he was modelled in
    object.material.side = FrontSide;
    if (object.material.name === 'lens') {
      object.material.depthWrite = false;
      object.renderOrder = 2;
    }
  });

  const neck = part('neck');
  const head = part('Head');
  const brush = part('brush');
  const brushSize = brush.scale.clone();
  const brushSpring = spring();

  const mixer = new AnimationMixer(model);
  const clips = Object.fromEntries(
    POSES.map((pose) => {
      const clip = animations.find(({ name }) => name === pose);
      if (!clip) throw new Error(`avatar.glb has no clip "${pose}"`);
      return [pose, { action: mixer.clipAction(clip).play(), weight: pose === 'idle' ? 1 : 0 }];
    })
  ) as Record<Pose, { action: AnimationAction; weight: number }>;

  /** Bones the page turns after the clip. Their clip pose is put back before the next frame. */
  const posed = new Map<Object3D, Quaternion>(
    [neck, head].map((bone) => [bone, bone.quaternion.clone()])
  );

  const parentTurn = new Quaternion();
  const turnBy = new Quaternion();
  const angles = new Euler();
  /** Turns a bone by angles measured in the world, whatever its parents are doing. */
  function turn(bone: Object3D, yaw: number, pitch: number) {
    bone.parent!.getWorldQuaternion(parentTurn);
    turnBy.setFromEuler(angles.set(pitch, yaw, 0, 'YXZ'));
    bone.quaternion.premultiply(parentTurn.clone().invert().multiply(turnBy).multiply(parentTurn));
    bone.updateMatrixWorld(true);
  }

  let pose: Pose = 'idle';
  let hopping = false;
  let sinceHop = Infinity;
  let sincePose = Infinity;
  let turnAmount = 1;
  let catLook = 0;

  function blendClips({ dt, time, snap }: Frame) {
    const seconds = hopping
      ? BLEND.hop
      : pose === 'sit' || time < BLEND.quickBefore ? BLEND.quick : BLEND.slow;
    const started = !hopping || sincePose > HOP.changesAt;
    let sum = 0;
    for (const name of POSES) {
      const clip = clips[name];
      const target = name === pose ? 1 : 0;
      if (snap) clip.weight = target;
      else if (started) {
        clip.weight = clamp(clip.weight + (Math.sign(target - clip.weight) * dt) / seconds, 0, 1);
      }
      sum += clip.weight;
    }
    for (const { action, weight } of Object.values(clips)) {
      action.setEffectiveWeight(weight / (sum || 1));
    }
  }

  function hop() {
    const t = sinceHop / HOP.duration;
    const landed = t - 1;
    body.position.y = t < 1 ? HOP.height * 4 * t * (1 - t) : 0;
    const squash =
      landed > 0 && landed < HOP.squashSeconds
        ? Math.sin((landed / HOP.squashSeconds) * Math.PI) * HOP.squash
        : 0;
    body.scale.set(1 + squash * 0.6, 1 - squash, 1 + squash * 0.6);
  }

  function look({ dt, now, time, snap, calm, pointer, story, viewport }: Frame) {
    const rate = (r: number) => (snap ? 1 : approach(r, dt));
    turnAmount = mix(turnAmount, pose === 'paint' ? 0.35 : 1, rate(5));
    const watching = story.away && time < PANELS[1].to;
    catLook = mix(catLook, watching ? 1 : 0, rate(5));

    // Half the orbit on phones, like the camera
    const orbit = cameraAt(time).orbit * (viewport.tall ? 0.5 : 1) * RADIANS;
    const wanted = calm
      ? { yaw: 0, pitch: 0 }
      : {
          yaw: clamp(pointer.x * LOOK.yaw + orbit * LOOK.orbit, -LOOK.maxYaw, LOOK.maxYaw),
          pitch: clamp(pointer.y * LOOK.pitch, LOOK.up, LOOK.down)
        };
    const yaw = mix(wanted.yaw * turnAmount, LOOK_AT_CAT.yaw, catLook);
    let pitch = mix(wanted.pitch * turnAmount, LOOK_AT_CAT.pitch, catLook);
    if (pose === 'sit' && time > NOD.from && !calm) pitch += Math.sin(now * NOD.rate) * NOD.angle;

    turn(neck, yaw * LOOK.neckShare, pitch * LOOK.neckShare);
    turn(head, yaw * (1 - LOOK.neckShare), pitch * (1 - LOOK.neckShare));
    const hidden = !calm && time > HEAD_HIDDEN.from && time < HEAD_HIDDEN.to;
    head.scale.setScalar(hidden ? 0.001 : 1);
  }

  return {
    root,
    head,
    update(frame) {
      const { dt, snap, calm, story } = frame;
      if (story.pose !== pose) {
        hopping = low(pose) !== low(story.pose) && !snap;
        if (hopping) sinceHop = 0;
        pose = story.pose;
        sincePose = 0;
      }
      if (snap) {
        sinceHop = Infinity;
        hopping = false;
      }
      sincePose += dt;
      sinceHop += dt;
      blendClips(frame);

      const painting = story.pose === 'paint' && (snap || sincePose > BRUSH_DELAY);
      const size = advance(brushSpring, painting ? 1 : 0, dt, snap);
      brush.visible = size > 0.01;
      brush.scale.copy(brushSize).multiplyScalar(Math.max(size, 0.001));

      clips.walk.action.timeScale = story.pace;
      clips.sit.action.timeScale = SIT_SPEED;
      // three.js skips bones whose clip value has not changed. Without this the turns add up
      // and his head spins.
      for (const [bone, clipPose] of posed) bone.quaternion.copy(clipPose);
      mixer.update(calm ? 0 : dt);
      for (const [bone, clipPose] of posed) clipPose.copy(bone.quaternion);

      hop();
      root.updateMatrixWorld(true);
      look(frame);
    },
    dispose() {
      mixer.stopAllAction();
      disposeTree(root);
    }
  } satisfies SceneLayer & { head: Object3D };
}

export type Avatar = ReturnType<typeof createAvatar>;
