// One canvas: ink pixels that turn into the real picture where the brush has been.
import {
  BoxGeometry,
  CanvasTexture,
  Group,
  LinearFilter,
  Mesh,
  MeshStandardMaterial,
  PlaneGeometry,
  Quaternion,
  ShaderMaterial,
  SRGBColorSpace,
  Texture,
  Vector3,
  type IUniform
} from 'three';
import { DOTS } from '../../backdrops/pixels';
import { clamp } from '../../math';
import { createSurface, MASK_WIDTH, paintMark, type Spot } from './brushwork';
import type { Picture } from './pictures';

export const BOARD_HEIGHT = 0.52;
const INK_WIDTH = 440;
/** Width of a painted mark, as a share of the canvas. */
const BRUSH = 0.15;
/** Cells that keep count of what is painted, and how far a mark counts. */
const GRID = { columns: 16, rows: 20, reach: 0.075 };
/** Once this much is painted he completes the rest. */
const ENOUGH = 0.8;
/** The unsharp mask that brings the lines out, in pixels. */
const BLUR = { reach: 9, step: 3 };

const SHADER = /* glsl */ `
  varying vec2 vUv;
  uniform sampler2D uInk, uPicture, uOrder, uHand;
  uniform float uPixel, uFinished, uReady;
  ${DOTS}
  void main() {
    float finished = smoothstep(0., .014, uFinished * 1.04 - texture2D(uOrder, vUv).r);
    float painted = max(finished, smoothstep(.35, .55, texture2D(uHand, vUv).a)) * uReady;
    // One dot per screen pixel block, with the ink read at its middle
    vec2 cell = floor(gl_FragCoord.xy / uPixel), inside = gl_FragCoord.xy - cell * uPixel;
    vec2 off = (cell + .5) * uPixel - gl_FragCoord.xy;
    vec2 at = vUv + dFdx(vUv) * off.x + dFdy(vUv) * off.y;
    float ink = dotShape(inside, uPixel) * step(dots8(mod(cell, 8.)) + .001, texture2D(uInk, at).r * uReady);
    vec3 dots = mix(CREAM, vec3(.011, .0103, .0086), ink);
    gl_FragColor = vec4(mix(dots, texture2D(uPicture, vUv).rgb, painted), 1.);
  }
`;

/** Adds up every third neighbour along one direction. */
function sumAlong(from: Float32Array, width: number, height: number, sideways: boolean) {
  const sums = new Float32Array(from.length);
  const [length, stride] = sideways ? [width, 1] : [height, width];
  for (let i = 0; i < from.length; i++) {
    const place = sideways ? i % width : Math.floor(i / width);
    let sum = 0;
    for (let d = -BLUR.reach; d <= BLUR.reach; d += BLUR.step) {
      if (place + d >= 0 && place + d < length) sum += from[i + d * stride];
    }
    sums[i] = sum;
  }
  return sums;
}

/** Dark lines and shadows of the picture, for the dot pattern. */
function inkOf(image: HTMLImageElement) {
  const width = INK_WIDTH;
  const height = Math.round((width * image.naturalHeight) / image.naturalWidth);
  const context = createSurface(width, height);
  context.drawImage(image, 0, 0, width, height);
  const { data } = context.getImageData(0, 0, width, height);
  const light = Float32Array.from({ length: width * height }, (_, i) =>
    (data[i * 4] * 0.3 + data[i * 4 + 1] * 0.59 + data[i * 4 + 2] * 0.11) / 255
  );
  // The blur in two directions, one after the other: a fraction of the work of both at once
  const both = (values: Float32Array) =>
    sumAlong(sumAlong(values, width, height, true), width, height, false);
  const sums = both(light);
  const counts = both(new Float32Array(light.length).fill(1));
  const ink = context.createImageData(width, height);
  for (let i = 0; i < light.length; i++) {
    const sharp = clamp(light[i] + (light[i] - sums[i] / counts[i]) * 1.5, 0, 1);
    ink.data[i * 4] = (1 - sharp) ** 1.9 * 0.92 * 255;
    ink.data[i * 4 + 3] = 255;
  }
  context.putImageData(ink, 0, 0);
  return context.canvas;
}

function maskTexture(canvas: HTMLCanvasElement) {
  const texture = new CanvasTexture(canvas);
  texture.generateMipmaps = false;
  texture.minFilter = LinearFilter;
  return texture;
}

/** What every canvas shares: the finishing order, the pixel size, and materials. */
export function createBoardParts(order: HTMLCanvasElement, wood: MeshStandardMaterial) {
  return {
    uniforms: { uOrder: { value: maskTexture(order) }, uPixel: { value: 3 } },
    wood,
    cloth: new MeshStandardMaterial({ color: '#EFE6D3', roughness: 0.95 }),
    box: new BoxGeometry(1, 1, 1),
    plane: new PlaneGeometry(1, 1)
  };
}
type Parts = ReturnType<typeof createBoardParts>;

export function createBoard({ src, aspect }: Picture, place: number, parts: Parts) {
  const [width, height] = [BOARD_HEIGHT * aspect, BOARD_HEIGHT];
  const empty = new Texture();
  const uniforms: Record<string, IUniform> = {
    uInk: { value: empty },
    uPicture: { value: empty },
    uHand: { value: empty },
    uFinished: { value: 0 },
    uReady: { value: 0 },
    ...parts.uniforms
  };
  const material = new ShaderMaterial({
    uniforms,
    vertexShader:
      'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: SHADER
  });
  const group = new Group();
  const face = new Mesh(parts.plane, material);
  face.scale.set(width, height, 1);
  const piece = (x: number, y: number, z: number, w: number, h: number, d: number, of = parts.wood) => {
    const mesh = new Mesh(parts.box, of);
    mesh.position.set(x, y, z);
    mesh.scale.set(w, h, d);
    return mesh;
  };
  group.add(
    face,
    piece(0, 0, -0.0105, width, height, 0.02, parts.cloth),
    // the wooden frame at the back
    piece(0, height / 2 - 0.015, -0.026, width, 0.03, 0.014),
    piece(0, -height / 2 + 0.015, -0.026, width, 0.03, 0.014),
    piece(width / 2 - 0.015, 0, -0.026, 0.03, height, 0.014),
    piece(-width / 2 + 0.015, 0, -0.026, 0.03, height, 0.014),
    piece(0, 0, -0.026, width, 0.025, 0.014)
  );

  const seen = new Uint8Array(GRID.columns * GRID.rows);
  let hand: CanvasRenderingContext2D | undefined;
  let handTexture: CanvasTexture | undefined;
  let count = 0;

  function countNear([x, y]: Spot) {
    const { columns, rows, reach } = GRID;
    const last = { column: Math.min(columns - 1, Math.floor((x + reach) * columns)), row: Math.min(rows - 1, Math.floor((y + reach) * rows)) };
    for (let row = Math.max(0, Math.floor((y - reach) * rows)); row <= last.row; row++) {
      for (let column = Math.max(0, Math.floor((x - reach) * columns)); column <= last.column; column++) {
        const cell = row * columns + column;
        if (!seen[cell]) count++;
        seen[cell] = 1;
      }
    }
  }

  return {
    group,
    face,
    width,
    uniforms,
    /** 0 is the big easel, 1 and 2 the small ones */
    place,
    /** Where it was when it last changed places, and how far it has come since: 0 to 1 */
    from: { position: new Vector3(), turn: new Quaternion(), size: 1 },
    arrived: 1,
    /** 0 to 1: how much a small easel shows of its colours because it is pointed at */
    peek: 0,
    ready: false,
    /** Share of the finishing pass that is done. At 1 the whole picture shows */
    finished: 0,
    finishing: false,
    /** Seconds he has shown by himself how to paint */
    shown: 0,
    /** Share of the canvas the visitor has painted */
    get painted() {
      return count / seen.length;
    },
    /** Loads the picture and works out its ink version, which takes a moment. */
    async load() {
      const image = new Image();
      image.src = src;
      await image.decode();
      await new Promise<void>((resolve) =>
        'requestIdleCallback' in window
          ? requestIdleCallback(() => resolve(), { timeout: 700 })
          : setTimeout(resolve)
      );
      const picture = new Texture(image);
      picture.colorSpace = SRGBColorSpace;
      picture.anisotropy = 4;
      picture.needsUpdate = true;
      hand = createSurface(MASK_WIDTH, Math.round(MASK_WIDTH / aspect));
      handTexture = maskTexture(hand.canvas);
      uniforms.uInk.value = maskTexture(inkOf(image));
      uniforms.uPicture.value = picture;
      uniforms.uHand.value = handTexture;
      uniforms.uReady.value = 1;
      this.ready = true;
    },
    mark(from: Spot, to: Spot) {
      if (!hand || !handTexture) return;
      paintMark(hand, from, to, MASK_WIDTH * BRUSH, '#000');
      handTexture.needsUpdate = true;
      const steps = Math.ceil(Math.hypot(to[0] - from[0], to[1] - from[1]) / 0.05) || 1;
      for (let i = 1; i <= steps; i++) {
        countNear([from[0] + ((to[0] - from[0]) * i) / steps, from[1] + ((to[1] - from[1]) * i) / steps]);
      }
      if (this.painted > ENOUGH) this.finishing = true;
    },
    restart() {
      this.finished = 0;
      this.finishing = false;
      this.shown = Infinity;
      count = 0;
      seen.fill(0);
      if (!hand || !handTexture) return;
      hand.clearRect(0, 0, hand.canvas.width, hand.canvas.height);
      handTexture.needsUpdate = true;
    },
    dispose() {
      for (const name of ['uInk', 'uPicture', 'uHand']) uniforms[name].value.dispose();
    }
  };
}

export type Board = ReturnType<typeof createBoard>;
