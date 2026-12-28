// The scene at the easel: which canvas stands where, and painting on the big one.
import { MeshStandardMaterial, Quaternion, Ray, Vector3, type PerspectiveCamera } from 'three';
import { approach, clamp, ease, mix } from '../../math';
import type { Avatar } from '../../scene/avatar';
import { createBoard, createBoardParts, type Board } from './board';
import { finishingOrder, finishingSpot, type Spot } from './brushwork';
import { createEasels, type Spot3D } from './easels';
import { createHands } from './hands';
import type { Picture } from './pictures';

/** Seconds. */
const SWAP = 0.6;
const FINISHING = 2.6;
const PEEK = { in: 0.5, out: 0.35 };
/** He starts the picture off himself, which shows what to do: a pause, then strokes. */
const DEMO = { pause: 0.35, strokes: 1.9, ends: 2.3 };
/** How closely the paint follows the pointer, per second, and the shortest mark. */
const POINTER_RATE = 24;
const SHORTEST = 0.004;
/** How far from the canvas the brush hovers, in metres. */
const HOVERS = { painting: 0.004, over: 0.05 };
/** Where his hand waits. */
const REST = { wide: new Vector3(-0.2, 1.07, 0.45), tall: new Vector3(-0.3, 1, 0.42) };
/** The canvas drops onto the easel from this height. */
const DROP = 0.45;

export interface Steps {
  /** 0 to 1: easel unfolded, canvas on it, palette in his hand, and looking through his eyes */
  legs: number;
  canvas: number;
  palette: number;
  eyes: number;
}

export function createStudio(avatar: Avatar, pictures: Picture[], calm: boolean) {
  const wood = new MeshStandardMaterial({ color: '#B98350', roughness: 0.75 });
  const parts = createBoardParts(finishingOrder(), wood);
  const easels = createEasels(wood, pictures.length - 1);
  const boards = pictures.map((picture, i) => createBoard(picture, i, parts));
  easels.root.add(...boards.map(({ group }) => group));
  const hands = createHands(avatar, wood);
  let current = boards[0];
  let tall = false;

  const at = new Vector3();
  const place = new Vector3();
  const size = new Vector3();
  const turn = new Quaternion();
  const toBoard = new Ray();

  function moveBoard(board: Board, { canvas }: Steps, dt: number, still: boolean) {
    const { group } = board;
    easels.holders[board.place].matrixWorld.decompose(place, turn, size);
    board.arrived = still ? 1 : Math.min(1, board.arrived + dt / SWAP);
    const way = ease(board.arrived, 0, 1);
    group.position.lerpVectors(board.from.position, place, way);
    group.quaternion.slerpQuaternions(board.from.turn, turn, way);
    group.scale.setScalar(mix(board.from.size, size.x, way));
    group.visible = board.place ? easels.isUp(board.place) : canvas > 0.01;
    if (way < 1) {
      // The two pass each other: one over, one under
      const middle = Math.sin(way * Math.PI);
      group.position.y += middle * (board.place ? -0.1 : 0.14);
      group.position.z -= middle * (board.place ? -0.12 : 0.05);
      group.visible = true;
    }
    if (board.place === 0) {
      group.position.y += (1 - canvas) * DROP;
      group.scale.multiplyScalar(Math.max(0.001, clamp(canvas * 2, 0, 1)));
    }
    const peeks = board.place > 0 && (board === studio.pointedAt || tall);
    board.peek = still
      ? Number(peeks)
      : clamp(board.peek + (peeks ? dt / PEEK.in : -dt / PEEK.out), 0, 1);
    board.uniforms.uFinished.value = Math.max(board.finished, ease(board.peek, 0, 1));
    group.updateMatrixWorld(true);
  }

  let tip: Spot | null = null;
  let last: Spot | null = null;
  let byVisitor = false;

  /** Paints this frame's part of the picture. Returns where the brush is, and whether it touches. */
  function paint(dt: number, pointer: Spot | null, eyes: number) {
    const board = current;
    const live = eyes > 0.97 && board.ready && board.arrived >= 1;
    if (Boolean(pointer) !== byVisitor) {
      byVisitor = Boolean(pointer); // a new hand on the brush starts a new mark
      tip = last = null;
    }
    if (board.finishing && board.finished < 1) {
      board.finished = Math.min(1, board.finished + (calm ? 1 : dt / FINISHING));
      last = null;
      return { spot: finishingSpot(board.finished), touching: true };
    }
    if (!live || board.finished === 1 || calm) {
      last = null;
      return { spot: live ? pointer : null, touching: false };
    }

    let target = pointer;
    let touching = Boolean(pointer);
    if (pointer) board.shown = Infinity;
    else if (board.shown < DEMO.ends) {
      board.shown += dt;
      const t = clamp((board.shown - DEMO.pause) / DEMO.strokes, 0, 1);
      target = [0.16 + 0.62 * Math.abs(((t * 3) % 2) - 1), 0.12 + 0.2 * t];
      touching = board.shown > DEMO.pause && t < 1;
    }
    if (!target) {
      last = null;
      return { spot: null, touching: false };
    }
    const share = approach(POINTER_RATE, dt);
    const next: Spot = tip ? [mix(tip[0], target[0], share), mix(tip[1], target[1], share)] : target;
    tip = next;
    if (touching) {
      const from: Spot = last ?? [next[0] - SHORTEST, next[1]];
      if (!last || Math.hypot(next[0] - from[0], next[1] - from[1]) > SHORTEST) {
        board.mark(from, next);
        last = next;
      }
    } else last = null;
    return { spot: next, touching };
  }

  const studio = {
    root: easels.root,
    palette: hands.palette,
    boards,
    /** The small canvas under the pointer or in keyboard focus */
    pointedAt: null as Board | null,
    get current() {
      return current;
    },
    async load() {
      for (const board of boards) {
        await board.load();
        if (calm) board.finished = 1; // nothing to do and nothing to wait for
      }
    },
    setPixel(size: number) {
      parts.uniforms.uPixel.value = size;
    },
    arrange(spots: Spot3D[], isTall: boolean) {
      tall = isTall;
      easels.arrange(spots);
    },
    /** Puts another picture on the big easel; the two change places. */
    pick(next: Board) {
      if (next === current) return;
      for (const board of [current, next]) {
        board.from.position.copy(board.group.position);
        board.from.turn.copy(board.group.quaternion);
        board.from.size = board.group.scale.x;
        board.arrived = 0;
      }
      [current.place, next.place] = [next.place, current.place];
      current = next;
      tip = last = null;
      studio.pointedAt = null;
    },
    /** Where a ray meets the big canvas. */
    spotUnder(ray: Ray): Spot | null {
      const { face, group } = current;
      if (!group.visible) return null;
      toBoard.copy(ray).applyMatrix4(face.matrixWorld.clone().invert());
      const { origin, direction } = toBoard;
      const distance = -origin.z / direction.z;
      const [x, y] = [origin.x + direction.x * distance, origin.y + direction.y * distance];
      return distance > 0 && Math.abs(x) <= 0.5 && Math.abs(y) <= 0.5 ? [x + 0.5, 0.5 - y] : null;
    },
    /** A canvas on the screen, in CSS pixels. */
    boxOf({ face }: Board, camera: PerspectiveCamera, width: number, height: number) {
      const corners = [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]].map(([x, y]) =>
        at.set(x, y, 0).applyMatrix4(face.matrixWorld).project(camera).clone()
      );
      const xs = corners.map(({ x }) => ((x + 1) / 2) * width);
      const ys = corners.map(({ y }) => ((1 - y) / 2) * height);
      const [x, y] = [Math.min(...xs), Math.min(...ys)];
      return { x, y, width: Math.max(...xs) - x, height: Math.max(...ys) - y };
    },
    /** `pointer`: where the visitor points on the big canvas. */
    update(dt: number, steps: Steps, pointer: Spot | null, snap: boolean) {
      const still = snap || calm;
      easels.update(dt, steps.legs, steps.eyes, studio.pointedAt?.place ?? -1, still);
      for (const board of boards) moveBoard(board, steps, dt, still);
      const { spot, touching } = paint(dt, pointer, steps.eyes);
      if (spot) {
        const { face, group } = current;
        at.set((spot[0] - 0.5) * face.scale.x, (0.5 - spot[1]) * face.scale.y, touching ? HOVERS.painting : HOVERS.over);
        group.localToWorld(at);
      } else at.copy(tall ? REST.tall : REST.wide);
      hands.update(dt, at, touching, steps.eyes, steps.palette, still);
    },
    leave() {
      easels.root.visible = false;
      tip = last = null;
      hands.rest();
    },
    dispose() {
      hands.rest();
      boards.forEach((board) => board.dispose());
      parts.uniforms.uOrder.value.dispose();
    }
  };
  return studio;
}
