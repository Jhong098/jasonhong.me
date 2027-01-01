// The parts of a luggage tag: leather, stitches, steel rings, a strap and the card in its window.
// Metres, before the tag is scaled.
import {
  BufferGeometry,
  CanvasTexture,
  CapsuleGeometry,
  CatmullRomCurve3,
  ExtrudeGeometry,
  Float32BufferAttribute,
  Path,
  RepeatWrapping,
  Shape,
  SRGBColorSpace,
  TorusGeometry,
  Vector3
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { LinkIcon } from '../../link-icons';
import { clamp } from '../../math';

export const TAG = { width: 0.31, height: 0.44, scale: 0.5 } as const;
/** The eyelet, above the middle of the tag */
export const EYELET = TAG.height / 2 - 0.045;
export const CARD = { width: 0.262, height: 0.285, y: -0.052 } as const;
const CORNER = { cut: 0.07, round: 0.022 };
/** Pixels. Enough for the close-up on a sharp 1080p screen */
const PRINT = { width: 480, height: 522 };
const GRAIN = { size: 256, pebbles: 2600, repeat: 5 };
const INK = '#1C1A17';
const PAPER = '#F6EFDF';

/** The same scatter each time, so the tags never look different after a reload. */
function createRandom(seed: number) {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
}

function drawn(width: number, height: number, paint: (context: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  paint(canvas.getContext('2d')!);
  const texture = new CanvasTexture(canvas);
  texture.anisotropy = 8;
  return texture;
}

/** Many small soft pebbles, used as a height map. */
export function grain() {
  const { size, pebbles, repeat } = GRAIN;
  const random = createRandom(11);
  const texture = drawn(size, size, (context) => {
    context.fillStyle = '#777';
    context.fillRect(0, 0, size, size);
    for (let i = 0; i < pebbles; i++) {
      const [x, y, radius] = [random() * size, random() * size, 2 + random() * 4.5];
      const strength = 0.1 + random() * 0.22;
      const tone = random() < 0.62 ? '255,255,255' : '0,0,0';
      // Once more on the other side, so the edges meet
      for (const dx of [-size, 0, size]) {
        for (const dy of [-size, 0, size]) {
          const [cx, cy] = [x + dx, y + dy];
          if (cx < -9 || cx > size + 9 || cy < -9 || cy > size + 9) continue;
          const soft = context.createRadialGradient(cx, cy, 0, cx, cy, radius);
          soft.addColorStop(0, `rgba(${tone},${strength})`);
          soft.addColorStop(1, `rgba(${tone},0)`);
          context.fillStyle = soft;
          context.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);
        }
      }
    }
  });
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.repeat.set(repeat, repeat);
  return texture;
}

/** Rounded, with the two top corners cut off. */
function outline(width: number, height: number, cut: number, round: number) {
  const [x, y] = [width / 2, height / 2];
  const corners = [[-x, -y], [x, -y], [x, y - cut], [x - cut, y], [-x + cut, y], [-x, y - cut]];
  const shape = new Shape();
  corners.forEach(([cx, cy], i) => {
    const towards = ([tx, ty]: number[]) => {
      const length = Math.hypot(tx - cx, ty - cy);
      return [cx + ((tx - cx) * round) / length, cy + ((ty - cy) * round) / length] as const;
    };
    const before = towards(corners[(i + 5) % 6]);
    const after = towards(corners[(i + 1) % 6]);
    if (i) shape.lineTo(...before);
    else shape.moveTo(...before);
    shape.quadraticCurveTo(cx, cy, ...after);
  });
  shape.closePath();
  return shape;
}

export function bodyShape() {
  const shape = outline(TAG.width, TAG.height, CORNER.cut, CORNER.round);
  const hole = new Path();
  hole.absarc(0, EYELET, 0.014, 0, Math.PI * 2, true);
  shape.holes.push(hole);
  return new ExtrudeGeometry(shape, {
    depth: 0.007, bevelEnabled: true, bevelThickness: 0.0035, bevelSize: 0.0035, bevelSegments: 3,
    curveSegments: 10
  });
}

/** The frame round the card. */
export function frameShape() {
  const shape = outline(CARD.width + 0.02, CARD.height + 0.02, 0.001, 0.012);
  const [x, y] = [CARD.width / 2 - 0.004, CARD.height / 2 - 0.004];
  const hole = new Path();
  hole.moveTo(-x, -y);
  hole.lineTo(-x, y);
  hole.lineTo(x, y);
  hole.lineTo(x, -y);
  hole.closePath();
  shape.holes.push(hole);
  return new ExtrudeGeometry(shape, {
    depth: 0.003, bevelEnabled: true, bevelThickness: 0.0015, bevelSize: 0.0015, bevelSegments: 2
  });
}

/** Both eyelets, front and back, in one. */
export function rings() {
  const ring = new TorusGeometry(0.0175, 0.0045, 10, 28);
  const both = mergeGeometries([
    ring.clone().translate(0, EYELET, 0.0115),
    ring.clone().translate(0, EYELET, -0.0035)
  ]);
  ring.dispose();
  return both;
}

export const buckle = () => new TorusGeometry(0.0088, 0.0014, 6, 4);

const STITCHES = 76;
export const thread = () => new CapsuleGeometry(0.0016, 0.0085, 3, 6);
/** Where each stitch is, and how it is turned. */
export function stitches() {
  const points = outline(TAG.width - 0.022, TAG.height - 0.022, 0.064, 0.018).getSpacedPoints(STITCHES);
  return points.slice(0, STITCHES).map(({ x, y }, i) => {
    const next = points[i + 1];
    return { x, y, turn: Math.atan2(next.y - y, next.x - x) - Math.PI / 2 };
  });
}

/** Over the handle, down to the eyelet and back. */
export function strap(below: number, front: number, inwards: number) {
  const [half, thick, steps] = [0.0062, 0.0009, 70];
  const curve = new CatmullRomCurve3(
    [
      [-below, front + 0.01], [-below * 0.5, front + 0.008], [-0.012, 0.024], [0.017, 0.004],
      [0.004, -0.017], [-0.03, -0.006], [-below * 0.55, front - 0.002], [-below, front - 0.003],
      [-below - 0.006, front + 0.003]
    ].map(([y, z]) => new Vector3(0, y, z)),
    true,
    'centripetal'
  );
  const [positions, uvs, faces]: number[][] = [[], [], []];
  for (let i = 0; i <= steps; i++) {
    const at = (i / steps) % 1;
    const point = curve.getPointAt(at);
    const along = curve.getTangentAt(at);
    for (const [x, side] of [[-half, 1], [half, 1], [half, -1], [-half, -1]]) {
      positions.push(
        x + inwards * clamp(1 + (point.y + 0.012) / (below - 0.012), 0, 1),
        point.y - along.z * thick * side,
        point.z + along.y * thick * side
      );
      uvs.push(x * 16, (i / steps) * below * 9);
    }
    if (i === steps) break;
    for (let j = 0; j < 4; j++) {
      const [a, b] = [i * 4 + j, i * 4 + ((j + 1) % 4)];
      faces.push(a, a + 4, b, b, a + 4, b + 4);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
  geometry.setIndex(faces);
  geometry.computeVertexNormals();
  return geometry;
}

/** The printed card: an icon, a line and the link's name, in the shade of the frame. */
export function card(name: string, { path, line }: LinkIcon, seed: number) {
  const { width, height } = PRINT;
  const random = createRandom(seed);
  const family = getComputedStyle(document.documentElement).getPropertyValue('--font-display');
  const texture = drawn(width, height, (context) => {
    context.fillStyle = PAPER;
    context.fillRect(0, 0, width, height);
    for (let i = 0; i < 3900; i++) {
      context.fillStyle = `rgba(${random() < 0.5 ? '120,96,60' : '255,255,255'},${random() * 0.09})`;
      context.fillRect(random() * width, random() * height, 1 + random() * 4, 1 + random());
    }

    const size = 188;
    context.save();
    context.translate((width - size) / 2, 69);
    context.scale(size / 24, size / 24);
    context.fillStyle = context.strokeStyle = INK;
    context.lineCap = context.lineJoin = 'round';
    context.lineWidth = line ?? 0;
    if (line) context.stroke(new Path2D(path));
    else context.fill(new Path2D(path), 'evenodd');
    context.restore();

    context.fillStyle = `${INK}55`;
    context.fillRect(42, 308, width - 84, 3);
    context.fillStyle = INK;
    context.textAlign = 'center';
    context.letterSpacing = '-4px';
    context.font = `900 107px ${family}`;
    context.fillText(name, width / 2 - 2, 424, width - 39);

    for (const [x, y, toX, toY, dark] of [
      [0, 0, 0, 34, 0.42], [0, 0, 22, 0, 0.3], [width, 0, width - 16, 0, 0.16],
      [0, height, 0, height - 14, 0.12]
    ]) {
      const shade = context.createLinearGradient(x, y, toX, toY);
      shade.addColorStop(0, `rgba(40,28,14,${dark})`);
      shade.addColorStop(1, 'rgba(40,28,14,0)');
      context.fillStyle = shade;
      context.fillRect(0, 0, width, height);
    }
  });
  texture.colorSpace = SRGBColorSpace;
  return texture;
}
