// Brushstrokes at different depths. They show between Painter and Traveller, where they slide past
// each other as the camera swings round.
import { CanvasTexture, Group, Sprite, SpriteMaterial } from 'three';
import { STROKES_SHOW } from '../config/timeline';
import { ease, RADIANS } from '../math';
import type { Frame, SceneLayer } from '../types';

const PATTERNS = 3;

/** Angle round him in degrees (0 is behind him, seen from the start), distance, height, width, tilt. */
const STROKES = [
  { angle: -58, away: 1.5, y: 1.2, width: 1.5, tilt: 0.5, light: true },
  { angle: -30, away: 2.6, y: 0.75, width: 2.3, tilt: -0.25, light: false },
  { angle: -8, away: 1.3, y: 0.35, width: 1.1, tilt: 0.2, light: true },
  { angle: 14, away: 2.4, y: 1.75, width: 2.1, tilt: 0.35, light: false },
  { angle: 36, away: 1.4, y: 0.95, width: 1.2, tilt: -0.5, light: true },
  { angle: 58, away: 2.7, y: 1.5, width: 2.4, tilt: 0.15, light: false },
  { angle: 82, away: 1.6, y: 0.5, width: 1.3, tilt: -0.2, light: true },
  { angle: -84, away: 2.2, y: 1.7, width: 1.8, tilt: -0.4, light: false }
];

function drawStroke(pattern: number) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const context = canvas.getContext('2d')!;
  // The same strokes every time
  let seed = pattern * 97 + 5;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  context.lineCap = 'round';
  context.strokeStyle = '#fff';
  for (let i = 0; i < 46; i++) {
    const t = i / 45;
    const fromMiddle = Math.abs(t - 0.5);
    const y = 60 + t * 136 + (random() - 0.5) * 8;
    const start = 36 + random() * 46 + fromMiddle * 50;
    const end = 476 - random() * 70 - fromMiddle * 70;
    context.lineWidth = 3 + random() * 5;
    context.beginPath();
    context.moveTo(start, y + 22);
    context.bezierCurveTo(170, y - 34 - pattern * 9, 330, y + 30 + pattern * 8, end, y - 14);
    context.stroke();
  }
  return new CanvasTexture(canvas);
}

export function createStrokes(): SceneLayer {
  const root = new Group();
  const patterns = Array.from({ length: PATTERNS }, (_, i) => drawStroke(i));
  const sprites = STROKES.map(({ angle, away, y, width, tilt, light }, i) => {
    const material = new SpriteMaterial({
      map: patterns[i % PATTERNS],
      color: light ? '#fff' : '#000',
      transparent: true,
      depthWrite: false,
      rotation: tilt
    });
    const sprite = new Sprite(material);
    sprite.position.set(Math.sin(angle * RADIANS) * away, y, -Math.cos(angle * RADIANS) * away);
    sprite.scale.set(width, width / 2, 1);
    sprite.renderOrder = -5;
    root.add(sprite);
    return { material, opacity: light ? 0.08 : 0.1 };
  });
  return {
    root,
    update({ time }: Frame) {
      const amount = ease(time, STROKES_SHOW.from, STROKES_SHOW.full) * (1 - ease(time, STROKES_SHOW.fades, STROKES_SHOW.gone));
      root.visible = amount > 0.01;
      for (const { material, opacity } of sprites) material.opacity = amount * opacity;
    },
    dispose() {
      patterns.forEach((pattern) => pattern.dispose());
      sprites.forEach(({ material }) => material.dispose());
    }
  };
}
