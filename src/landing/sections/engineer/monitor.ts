// Lays an HTML element over the laptop's screen, so the text is real text and its corners follow
// the lid.
import { Matrix3, Vector3, type Camera, type Object3D } from 'three';

type Point = { x: number; y: number };

/** The lit part of the screen on the lid, in metres. */
const SCREEN = { width: 0.3229, top: 0.2064, height: 0.1945, inFront: -0.0055 };
const SHAPE = 1.66;

/** The transform that takes the unit square to any four corners, clockwise from the top left. */
export function toCorners([a, b, c, d]: Point[]) {
  const x = a.x - b.x + c.x - d.x;
  const y = a.y - b.y + c.y - d.y;
  const [x1, x2, y1, y2] = [b.x - c.x, d.x - c.x, b.y - c.y, d.y - c.y];
  const size = x1 * y2 - x2 * y1;
  const g = (x * y2 - x2 * y) / size;
  const h = (x1 * y - x * y1) / size;
  return new Matrix3().set(
    b.x - a.x + g * b.x, d.x - a.x + h * d.x, a.x,
    b.y - a.y + g * b.y, d.y - a.y + h * d.y, a.y,
    g, h, 1
  );
}

export function createMonitor(element: HTMLElement, lid: Object3D, camera: Camera) {
  const point = new Vector3();
  /** Element pixels to screen pixels. */
  const toScreen = new Matrix3();
  const scale = new Matrix3();
  const origin = new Matrix3();

  const onLid = (u: number, v: number, width: number, height: number) => {
    point.set((0.5 - u) * SCREEN.width, SCREEN.top - v * SCREEN.height, SCREEN.inFront);
    lid.localToWorld(point).project(camera);
    return { x: ((point.x + 1) / 2) * width, y: ((1 - point.y) / 2) * height };
  };

  return {
    toScreen,
    place(viewport: { width: number; height: number; tall: boolean }) {
      const parent = element.offsetParent!.getBoundingClientRect();
      const [width, height] = [element.offsetWidth, element.offsetHeight];
      const [left, top] = [parent.x + element.offsetLeft, parent.y + element.offsetTop];
      // On a phone the lid is wider than the screen, so the log uses the middle of it
      const share = viewport.tall ? Math.min(1, width / height / SHAPE) : 1;
      const corners = [[0, 0], [1, 0], [1, 1], [0, 1]].map(([u, v]) =>
        onLid(0.5 + (u - 0.5) * share, v, viewport.width, viewport.height)
      );
      toScreen.copy(toCorners(corners)).multiply(scale.makeScale(1 / width, 1 / height));
      const m = origin.makeTranslation(-left, -top).multiply(toScreen).elements;
      const css = [m[0], m[1], 0, m[2], m[3], m[4], 0, m[5], 0, 0, 1, 0, m[6], m[7], 0, m[8]];
      element.style.transform = `matrix3d(${css.map((value) => (value / m[8]).toFixed(7)).join()})`;
      return { width, height };
    }
  };
}
