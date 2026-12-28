// Moves the cat's bones: it breathes, looks around, blinks, twitches its ears, swings its tail and
// swipes with a paw. The model has bones but no clips; everything here is worked out per frame.
import {
  Bone,
  CanvasTexture,
  DoubleSide,
  Euler,
  Group,
  Mesh,
  MeshStandardMaterial,
  Quaternion,
  SphereGeometry,
  SRGBColorSpace,
  Vector3,
  type Object3D
} from 'three';
import { approach, clamp, ease, mix } from '../../math';

/** Half shells that hide in the brow and roll down over the painted eyes: position, radius. */
const EYELIDS = [
  [-0.0368, 0.3191, 0.1155, 0.0202],
  [0.0197, 0.3065, 0.1098, 0.0196]
];
const LID_ANGLE = { open: -0.55, shut: 1.62 };
/** Seconds a blink takes. The slow one is how cats greet people they like. */
const BLINK = { quick: 0.22, slow: 1.25 };
const TWITCH = 0.26;
const SWIPE = { up: [0, 0.16], hit: [0.17, 0.27], back: [0.34, 0.55], down: [0.5, 0.75] } as const;
const PURR_RATE = 88;
const TAIL_BONES = 8;
const LONG_AGO = 9;

export interface CatMood {
  /** A point in the cat's own space, in metres, or null to look around by itself */
  look: Vector3 | null;
  /** 0 to 1: ears forward, leaning in, tail awake */
  excited: number;
  /** 0 to 1: being stroked. `press` is how firmly right now */
  petted: number;
  press: number;
  /** How far being stroked shuts its eyes */
  eyes: number;
}

function furTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const context = canvas.getContext('2d')!;
  const gradient = context.createLinearGradient(0, 0, 0, 64);
  for (const [at, colour] of [[0, '#6b5644'], [0.8, '#a08a70'], [0.9, '#3a2d25'], [1, '#191310']] as const) {
    gradient.addColorStop(at, colour);
  }
  context.fillStyle = gradient;
  context.fillRect(0, 0, 256, 64);
  context.lineWidth = 0.8;
  for (let i = 0; i < 620; i++) {
    const x = (i * 97.3) % 256;
    const y = (i * 31.7) % 50;
    context.strokeStyle = i % 3 ? '#4a382b66' : '#d9c6ab55';
    context.beginPath();
    context.moveTo(x, y);
    context.lineTo(x + ((i % 5) - 2) * 0.7, y + 9);
    context.stroke();
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

function eyelids() {
  const fur = new MeshStandardMaterial({ map: furTexture(), roughness: 0.95, side: DoubleSide });
  return EYELIDS.map(([x, y, z, radius]) => {
    const geometry = new SphereGeometry(radius, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2);
    const { uv, position } = geometry.attributes;
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, (position.getX(i) / radius) * 0.5 + 0.5, 0.5 - (position.getZ(i) / radius) * 0.5);
    }
    const lid = new Mesh(geometry, fur);
    lid.position.set(x + 0.02, y - 0.285, z - 0.05);
    lid.frustumCulled = false;
    return lid;
  });
}

/** The same numbers every time, so the cat behaves the same on every visit. */
function randomNumbers() {
  let seed = 7;
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
}

export function createPuppet(model: Object3D) {
  const bones: Record<string, Object3D> = {};
  const rest: Record<string, Vector3> = {};
  model.traverse((object) => {
    object.frustumCulled = false;
    if (!(object instanceof Bone)) return;
    bones[object.name] = object;
    rest[object.name] = object.position.clone();
  });

  // The bones share one tilted set of axes. These helpers speak in the cat's own axes instead:
  // x right, y up, z forward.
  model.updateMatrixWorld(true);
  const tilt = bones.head
    .getWorldQuaternion(new Quaternion())
    .premultiply(model.getWorldQuaternion(new Quaternion()).invert());
  const untilt = tilt.clone().invert();
  const angles = new Euler();
  const turnBy = new Quaternion();
  const liftBy = new Quaternion();
  const vector = new Vector3();
  const rotate = (bone: Object3D, by: Quaternion) =>
    bone.quaternion.copy(untilt).multiply(by).multiply(tilt);
  const turn = (name: string, x: number, y: number, z: number) =>
    rotate(bones[name], turnBy.setFromEuler(angles.set(x, y, z, 'YXZ')));
  const shift = (name: string, x: number, y: number, z: number) =>
    bones[name].position.copy(rest[name]).add(vector.set(x, y, z).applyQuaternion(untilt));
  const size = (name: string, x: number, y: number, z: number) => {
    vector.set(x, y, z).applyQuaternion(untilt);
    bones[name].scale.set(Math.abs(vector.x), Math.abs(vector.y), Math.abs(vector.z));
  };

  const face = new Group();
  face.quaternion.copy(untilt);
  bones.head.add(face);
  const lids = eyelids();
  face.add(...lids);
  const tail = Array.from({ length: TAIL_BONES }, (_, i) => bones[`tail${i}`]);
  const tailLift = new Vector3(-0.72, 0, -0.69).normalize();
  const up = new Vector3(0, 1, 0);

  const random = randomNumbers();
  let t = 0;
  let sinceSwipe = LONG_AGO;
  let sinceBlink = LONG_AGO;
  let slowBlink = false;
  let nextBlink = 2.2;
  let nextGlance = 0;
  let nextTwitch = 1.4;
  const glance = { yaw: 0, pitch: 0, roll: 0 };
  const sinceTwitch = [LONG_AGO, LONG_AGO];
  let [yaw, pitch, roll, excited, petted, press] = [0, 0, 0, 0, 0, 0];

  function moveHead(dt: number, look: Vector3 | null) {
    let [toYaw, toPitch] = [glance.yaw, glance.pitch];
    if (look) {
      const ahead = Math.max(0.05, look.z - 0.05);
      const side = look.x + 0.02;
      toYaw = Math.atan2(side, ahead);
      toPitch = -Math.atan2(look.y - 0.3, Math.hypot(side, ahead));
    } else if (t > nextGlance) {
      nextGlance = t + 1.6 + random() * 3.2;
      glance.yaw = toYaw = (random() - 0.45) * 1.3;
      glance.pitch = toPitch = (random() - 0.5) * 0.35;
      glance.roll = (random() - 0.5) * 0.24;
    }
    toYaw = mix(clamp(toYaw, -1.05, 1.05), -0.22, petted);
    toPitch = mix(clamp(toPitch, -0.45, 0.62), -0.1 - 0.16 * press, petted);
    const toRoll = petted > 0.3
      ? 0.1 + 0.1 * press
      : look ? clamp(-toYaw * 0.1, -0.1, 0.1) : glance.roll;
    // Quick to a target, lazy otherwise
    const rate = approach(look ? 9 : 3.2, dt);
    yaw = mix(yaw, toYaw, rate);
    pitch = mix(pitch, toPitch, rate);
    roll = mix(roll, toRoll, approach(3, dt));
    turn('chest', pitch * 0.1, yaw * 0.12, 0);
    turn('neck', pitch * 0.35, yaw * 0.33, roll * 0.3);
    turn('head', pitch * 0.55, yaw * 0.55, roll * 0.7);
  }

  function breathe() {
    const breath = Math.sin(t * 2.1);
    const wide = 1 + 0.014 * breath;
    const chest = (1 + 0.009 * breath) / wide;
    size('spine', wide, 1 + 0.005 * breath, wide);
    size('chest', chest, 1 / (1 + 0.005 * breath), chest);
    size('neck', 1 / (1 + 0.009 * breath), 1, 1 / (1 + 0.009 * breath));
    const purr = Math.sin(t * PURR_RATE) * 0.0005 * petted;
    const pressed = press * petted;
    shift(
      'chest',
      -0.008 * pressed + purr,
      0.0016 * breath - 0.012 * excited + 0.007 * pressed,
      0.016 * excited
    );
    const wiggle = sinceSwipe > 0.9 ? ease(excited, 0.55, 0.95) : 0;
    turn(
      'hips',
      0.03 * excited,
      Math.sin(t * 0.45) * 0.025 + Math.sin(t * 17) * 0.022 * excited * wiggle,
      Math.sin(t * 0.45 + 1) * 0.012
    );
  }

  function moveEars(dt: number) {
    if (t > nextTwitch) {
      nextTwitch = t + 0.9 + random() * 3.4;
      sinceTwitch[random() < 0.5 ? 0 : 1] = 0;
    }
    ['earL', 'earR'].forEach((name, i) => {
      sinceTwitch[i] += dt;
      const k = sinceTwitch[i] / TWITCH;
      const twitch = k < 1 ? Math.sin(k * Math.PI * 3) * (1 - k) : 0;
      const side = i ? 1 : -1;
      const fold = petted * (i ? 0.95 : 0.35);
      turn(
        name,
        -0.05 * excited + twitch * 0.1 - 0.22 * press * petted - 0.45 * fold,
        side * (twitch * 0.34 - 0.16 * excited),
        side * (-0.07 * excited - twitch * 0.12 + fold)
      );
    });
  }

  function blink(eyes: number) {
    if (t > nextBlink) {
      nextBlink = t + 2.4 + random() * 4;
      sinceBlink = 0;
      slowBlink = random() < 0.3;
    }
    const k = sinceBlink / (slowBlink ? BLINK.slow : BLINK.quick);
    const blinking = k < 1 ? Math.sin(k * Math.PI) : 0;
    const shut = Math.max(
      slowBlink ? Math.min(1, blinking * 1.35) : blinking,
      petted * eyes * (0.42 + 0.5 * press)
    );
    for (const lid of lids) {
      lid.rotation.x = mix(LID_ANGLE.open, LID_ANGLE.shut, shut);
      lid.visible = shut > 0.02;
    }
  }

  /** The tip never quite rests. It lifts and swings when something moves. */
  function moveTail() {
    const awake = 0.35 + 0.65 * excited;
    tail.forEach((bone, i) => {
      const along = i / (TAIL_BONES - 1);
      const wave = Math.sin(t * (1.5 + excited * 3.2) - i * 0.62);
      const swing = (i < 2 ? 0 : along * (0.05 + 0.13 * awake) * wave) + (i > 1 ? 0.075 * excited : 0);
      const curl = i > 4
        ? 0.1 + 0.1 * awake * (0.5 + 0.5 * Math.sin(t * (1.1 + excited * 2.2) - i * 0.5))
        : 0.03;
      const lift = (i < 3 ? 0 : curl) + 0.05 * excited;
      turnBy.setFromAxisAngle(up, swing).multiply(liftBy.setFromAxisAngle(tailLift, lift));
      rotate(bone, turnBy);
    });
  }

  function movePaw() {
    const raised = ease(sinceSwipe, ...SWIPE.up) * (1 - ease(sinceSwipe, ...SWIPE.down));
    const hit = ease(sinceSwipe, ...SWIPE.hit) * (1 - ease(sinceSwipe, ...SWIPE.back));
    turn('legU', -0.4 * raised - 0.34 * hit, 0.42 * hit * raised, 0);
    turn('legM', -0.85 * raised + 0.55 * hit, 0, 0);
    turn('paw', 0.7 * raised - 0.5 * hit, 0, 0);
  }

  return {
    bones,
    swipe() {
      sinceSwipe = 0;
    },
    /** `dt` 0 keeps it still, for reduced motion */
    update(dt: number, mood: CatMood) {
      t += dt;
      sinceSwipe += dt;
      sinceBlink += dt;
      excited = mix(excited, mood.excited, approach(4, dt));
      petted = mix(petted, mood.petted, approach(3, dt));
      press = mix(press, mood.press, approach(7, dt));
      moveHead(dt, mood.look);
      breathe();
      moveEars(dt);
      blink(mood.eyes);
      moveTail();
      movePaw();
    }
  };
}
