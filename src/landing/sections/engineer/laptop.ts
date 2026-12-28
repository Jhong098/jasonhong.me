// The laptop on his lap. The lid's inside is the work log's desktop picture.
import {
  CanvasTexture,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  SRGBColorSpace
} from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { LID } from '../../config/stage';
import { PALETTE } from '../../palette';

const METAL = '#5b5d63';
const KEYS_IN_ROW = [14, 14, 13, 12, 11];

function drawn(width: number, height: number, draw: (context: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext('2d')!);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

function roundRect(context: CanvasRenderingContext2D, ...box: [number, number, number, number, number]) {
  context.beginPath();
  context.roundRect(...box);
}

function desktopPicture(context: CanvasRenderingContext2D) {
  context.fillStyle = '#14151b';
  context.fillRect(0, 0, 1024, 640);
  roundRect(context, 20, 20, 984, 590, 16);
  context.clip();
  context.fillStyle = PALETTE.blue;
  context.fillRect(0, 0, 1024, 640);
  let seed = 7;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  context.lineCap = 'round';
  for (const [x, y, turn, colour] of [
    [790, 150, -0.5, PALETTE.pink],
    [700, 520, 0.3, '#5FE3B0'],
    [130, 420, -0.2, '#52C7F5']
  ] as const) {
    context.save();
    context.translate(x, y);
    context.rotate(turn);
    context.strokeStyle = colour;
    for (let i = 0; i < 40; i++) {
      context.lineWidth = 3 + random() * 5;
      const line = -75 + i * 3.9;
      context.beginPath();
      context.moveTo(-230 + random() * 60, line + 20);
      context.bezierCurveTo(-80, line - 40, 80, line + 40, 190 + random() * 60, line);
      context.stroke();
    }
    context.restore();
  }
}

function keyboard(context: CanvasRenderingContext2D) {
  context.fillStyle = '#1b1c21';
  let y = 14;
  for (const count of KEYS_IN_ROW) {
    const width = (1000 - (count - 1) * 8) / count;
    for (let i = 0; i < count; i++) {
      roundRect(context, 12 + i * (width + 8), y, width, 60, 9);
      context.fill();
    }
    y += 68;
  }
  for (const [x, width] of [[12, 220], [240, 500], [748, 264]]) {
    roundRect(context, x, y, width, 60, 9);
    context.fill();
  }
  context.fillStyle = '#4c4e54';
  roundRect(context, 330, y + 82, 364, 150, 14);
  context.fill();
}

export function createLaptop() {
  const root = new Group();
  const lid = new Group();
  const metal = new MeshStandardMaterial({ color: METAL, roughness: 0.5, metalness: 0.3 });
  const box = (width: number, height: number, depth: number, radius: number) =>
    new Mesh(new RoundedBoxGeometry(width, height, depth, 3, radius), metal);

  const base = box(LID.width, 0.016, 0.235, 0.006);
  base.position.set(0, 0.295, 0.335);
  const back = box(LID.width, LID.height, 0.009, 0.004);
  back.position.y = LID.height / 2;

  const screen = new Mesh(
    new PlaneGeometry(LID.width - 0.004, LID.height - 0.004),
    new MeshBasicMaterial({ map: drawn(1024, 640, desktopPicture), toneMapped: false })
  );
  screen.rotation.y = Math.PI;
  screen.position.set(0, LID.height / 2, -0.0049);

  const keys = new Mesh(
    new PlaneGeometry(0.31, 0.2),
    new MeshStandardMaterial({ roughness: 0.7, transparent: true, map: drawn(1024, 660, keyboard) })
  );
  keys.rotation.set(-Math.PI / 2, 0, Math.PI);
  keys.position.set(0, 0.3036, 0.333);

  lid.position.set(0, LID.y, LID.z);
  lid.add(back, screen);
  root.add(base, lid, keys);
  root.name = 'laptop';
  return { root, lid };
}
