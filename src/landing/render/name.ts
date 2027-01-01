// The name behind him, drawn as a texture so the liquid can recolour it. The heading in the page
// has the same size and place, and stays there for screen readers.
import { CanvasTexture, Vector4 } from 'three';
import { NAME } from '../config/stage';
import { ease } from '../math';
import type { Viewport } from '../types';

const FONT = '900 400px';
const SPACING = -14;
const LINE = 330;
const FIRST_LINE = 320;

function draw(name: string, tall: boolean) {
  const family = getComputedStyle(document.documentElement).getPropertyValue('--font-display');
  const lines = tall ? name.split(' ') : [name];
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d')!;
  const style = () => {
    context.font = `${FONT} ${family}`;
    context.letterSpacing = `${SPACING}px`;
    context.textAlign = 'center';
  };
  style();
  canvas.width = Math.ceil(Math.max(...lines.map((line) => context.measureText(line).width)) + 50);
  canvas.height = FIRST_LINE + (lines.length - 1) * LINE + (tall ? 90 : 110);
  style(); // setting the size clears it
  lines.forEach((line, i) =>
    context.fillText(line, (canvas.width + SPACING) / 2, FIRST_LINE + i * LINE)
  );
  const texture = new CanvasTexture(canvas);
  texture.anisotropy = 8;
  return { texture, aspect: canvas.width / canvas.height };
}

/** `texture` is null until the first resize. `place` is left, bottom, width, height of the screen. */
export function createName(name: string) {
  let drawn: ReturnType<typeof draw> | undefined;
  let wasTall: boolean | undefined;
  const place = new Vector4(0, 0, 1, 1);
  return {
    place,
    get texture() {
      return drawn?.texture ?? null;
    },
    resize({ tall }: Viewport) {
      if (tall === wasTall) return;
      wasTall = tall;
      drawn?.texture.dispose();
      drawn = draw(name, tall);
    },
    update(time: number, { width, height, tall }: Viewport) {
      const most = tall ? NAME.height.tall : NAME.height.wide;
      const top = tall ? NAME.top.tall : NAME.top.wide;
      const { aspect } = drawn!;
      const h = Math.min(most, (NAME.width * width) / height / aspect);
      const w = (h * aspect * height) / width;
      // In very wide windows it is taller and has further to go, or its "g" would stay in view
      const rise = ease(time, NAME.leaves.from, NAME.leaves.to) * Math.max(NAME.leaves.screens, top + h);
      place.set(0.5 - w / 2, 1 - top - h + rise, w, h);
    },
    dispose: () => drawn?.texture.dispose()
  };
}
