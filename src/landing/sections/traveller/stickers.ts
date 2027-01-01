// Stickers on the suitcase, one for some of the stops. A stop without one is fine; a sticker
// whose stop is gone is left out.
import { CanvasTexture, Mesh, MeshStandardMaterial, PlaneGeometry, SRGBColorSpace } from 'three';

const RED = '#D93A48';
const CREAM = '#FBF4E4';
const INK = '#1C1A17';
const WIDTH = 256;
/** Just in front of the side that faces the camera, in metres. */
const FRONT = 0.0131;

interface Sticker {
  /** Metres: size and place on the suitcase */
  width: number;
  height: number;
  x: number;
  y: number;
  turn: number;
  draw(context: CanvasRenderingContext2D, w: number, h: number, write: Write): void;
}
type Write = (text: string, size: number, y: number) => void;

const card = (context: CanvasRenderingContext2D, w: number, h: number, colour: string, corner: number) => {
  context.fillStyle = colour;
  context.beginPath();
  context.roundRect(3, 3, w - 6, h - 6, corner);
  context.fill();
};

/** By stop id. */
const STICKERS: Record<string, Sticker> = {
  taipei: {
    width: 0.115, height: 0.115, x: -0.085, y: 0.43, turn: 0.14,
    draw(context, w, h, write) {
      context.fillStyle = '#FFCB3D';
      context.beginPath();
      context.arc(w / 2, h / 2, w * 0.49, 0, 7);
      context.fill();
      context.fillStyle = INK;
      write('TAIPEI', 58, h * 0.55);
      write('2019', 30, h * 0.74);
      context.fillRect(w * 0.47, h * 0.12, w * 0.06, h * 0.18); // a tower
      context.fillRect(w * 0.42, h * 0.2, w * 0.16, h * 0.1);
    }
  },
  osaka: {
    width: 0.145, height: 0.085, x: 0.075, y: 0.335, turn: -0.1,
    draw(context, w, h, write) {
      card(context, w, h, '#FF4F5E', 20);
      context.fillStyle = CREAM;
      write('OSAKA', 74, h * 0.68);
    }
  },
  kyoto: {
    width: 0.1, height: 0.125, x: -0.08, y: 0.225, turn: -0.07,
    draw(context, w, h, write) {
      card(context, w, h, CREAM, 24);
      context.fillStyle = RED;
      // a shrine gate
      context.fillRect(w * 0.16, h * 0.2, w * 0.68, h * 0.07);
      context.fillRect(w * 0.22, h * 0.33, w * 0.56, h * 0.05);
      context.fillRect(w * 0.26, h * 0.2, w * 0.08, h * 0.5);
      context.fillRect(w * 0.66, h * 0.2, w * 0.08, h * 0.5);
      write('KYOTO', 54, h * 0.88);
    }
  }
};

export function createStickers(stops: string[]) {
  const family = getComputedStyle(document.documentElement).getPropertyValue('--font-display');
  return stops.flatMap((id) => {
    const sticker = STICKERS[id];
    if (!sticker) return [];
    const { width, height, x, y, turn, draw } = sticker;
    const canvas = document.createElement('canvas');
    canvas.width = WIDTH;
    canvas.height = Math.round((WIDTH * height) / width);
    const context = canvas.getContext('2d')!;
    context.textAlign = 'center';
    draw(context, canvas.width, canvas.height, (text, size, top) => {
      context.font = `900 ${size}px ${family}`;
      context.fillText(text, canvas.width / 2, top);
    });
    const map = new CanvasTexture(canvas);
    map.colorSpace = SRGBColorSpace;
    map.anisotropy = 8;
    const made = new Mesh(
      new PlaneGeometry(width, height),
      new MeshStandardMaterial({
        map, transparent: true, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2
      })
    );
    made.position.set(x, y, FRONT);
    made.rotation.z = turn;
    return made;
  });
}
