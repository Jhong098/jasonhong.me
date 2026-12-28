// The cat cafe behind the Cat section. The room is real 3D (floor, rug, back wall, one row of
// furniture), so the camera can turn and move in it. It is drawn small and shown as square pixels.
import {
  CanvasTexture,
  Color,
  CustomBlending,
  Mesh,
  MeshBasicMaterial,
  NearestFilter,
  NoColorSpace,
  OneFactor,
  OneMinusSrcAlphaFactor,
  Plane,
  PlaneGeometry,
  RepeatWrapping,
  Scene,
  Vector3,
  WebGLRenderTarget,
  type PerspectiveCamera,
  type Texture,
  type WebGLRenderer
} from 'three';
import { disposeTree } from '../../dispose';
import type { Viewport } from '../../types';
import { screenRay } from '../../scene/screen-ray';
import { finePixelSize, type Backdrop } from '../pixels';
import { createPen, type Pen } from './pen';
import { drawFloor, drawFurniture, drawRug, drawWall } from './room';
import { createToys } from './toys';

// Anything at least half lit is solid, so outlines do not break up
const SHADER = /* glsl */ `
  uniform sampler2D uCafe;
  uniform vec2 uCafeView;
  uniform float uCafePixel, uCafeLow;
  vec3 cafe(vec3 colour, vec2 uv, float near) {
    vec2 g = vec2(uv.x, 1. - uv.y) * uCafeView / uCafePixel, cell = floor(g);
    vec3 k = texture2D(uCafe, vec2((cell.x + .5) * uCafePixel / uCafeView.x,
                                   1. - (cell.y + .5) * uCafePixel / uCafeView.y)).rgb;
    k.r *= 1. - uCafeLow * smoothstep(.76, .84, 1. - uv.y); // darker behind the headline on phones
    float room = 1. - near, dotted = dotShape((g - cell) * uCafePixel, uCafePixel);
    colour = mix(colour, vec3(.0048, .0685, .0356), k.b);
    if (k.g > .45 && room > .6) return mix(colour, LAMP, dotted);
    return mix(colour, CREAM, step(dots8(mod(cell, 8.)), (k.r > .5 ? 1. : k.r) * room) * dotted);
  }
`;

/** A drawing upright in the room. Its origin on the drawing is a point of the floor. */
interface Sheet {
  area: { x: number; y: number; width: number; height: number };
  origin: { x: number; y: number };
  /** Metres per unit of the drawing */
  scale: number;
  z: number;
  order: number;
}
const FRONT = { origin: { x: 434, y: 755 }, scale: 0.00189, z: -0.35 };
const WALL: Sheet = {
  area: { x: 180, y: -560, width: 1420, height: 1140 },
  origin: { x: 561, y: 640 }, scale: 0.00274, z: -2.2, order: 2
};
const FURNITURE: Sheet = { ...FRONT, area: { x: -20, y: -460, width: 1480, height: 1240 }, order: 6 };
const TOYS: Sheet = { ...FRONT, area: { x: 850, y: 40, width: 590, height: 850 }, order: 7 };

/** Texture pixels per unit of the drawings. The room is shown in square pixels larger than these. */
const SHEET_DETAIL = 0.5;

const FLOOR = { width: 16, depth: 10.2, tile: 0.42, z: 2.9 };
const RUG = { size: 1.72, x: 0.1, z: 0.12 };
/** Two lines along the bottom of the wall: height and thickness. */
const SKIRTING = [[0.009, 0.018], [0.062, 0.012]];
/** On phones the wall and the furniture move over, so there is something to see beside him. */
const TALL_MOVES = { wall: { x: -1.02, y: 0.5 }, front: { x: -0.95, y: 0 } };
/** The yarn waits here, on the cat tree. */
const YARN_SHELF = [1284, 536] as const;

const material = (map: Texture | null, colour = new Color('white')) =>
  new MeshBasicMaterial({
    map, color: colour, transparent: true, depthTest: false, depthWrite: false, 
    blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor
  });

function drawing(width: number, height: number) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = NoColorSpace;
  texture.premultiplyAlpha = true;
  texture.anisotropy = 4;
  return { pen: createPen(canvas.getContext('2d')!), texture };
}

function upright({ area, origin, scale, z, order }: Sheet, draw: (pen: Pen) => void) {
  const { pen, texture } = drawing(area.width * SHEET_DETAIL, area.height * SHEET_DETAIL);
  const { context } = pen;
  const mesh = new Mesh(new PlaneGeometry(area.width * scale, area.height * scale), material(texture));
  const place = {
    x: (area.x + area.width / 2 - origin.x) * scale,
    y: (origin.y - area.y - area.height / 2) * scale
  };
  mesh.position.set(place.x, place.y, z);
  mesh.renderOrder = order;
  return {
    mesh,
    moveBy({ x, y }: { x: number; y: number }) {
      mesh.position.set(place.x + x, place.y + y, z);
    },
    draw() {
      context.setTransform(SHEET_DETAIL, 0, 0, SHEET_DETAIL, 0, 0);
      context.clearRect(0, 0, area.width, area.height);
      context.translate(-area.x, -area.y);
      context.lineCap = context.lineJoin = 'round';
      draw(pen);
      texture.needsUpdate = true;
    }
  };
}

function flat(width: number, depth: number, z: number, order: number, draw: (pen: Pen) => void) {
  const { pen, texture } = drawing(512, 512);
  draw(pen);
  const mesh = new Mesh(new PlaneGeometry(width, depth), material(texture));
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.z = z;
  mesh.renderOrder = order;
  return { mesh, texture };
}

export function createCafe(renderer: WebGLRenderer, camera: PerspectiveCamera, calm: boolean) {
  const scene = new Scene();
  scene.background = new Color(0, 0, 0);
  const floor = flat(FLOOR.width, FLOOR.depth, FLOOR.z, 1, drawFloor);
  floor.texture.wrapS = floor.texture.wrapT = RepeatWrapping;
  floor.texture.repeat.set(FLOOR.width / FLOOR.tile, FLOOR.depth / FLOOR.tile);
  const rug = flat(RUG.size, RUG.size, RUG.z, 4, drawRug);
  rug.mesh.position.x = RUG.x;
  const skirting = SKIRTING.map(([y, height]) => {
    const line = new Mesh(new PlaneGeometry(FLOOR.width, height), material(null, new Color(1, 0, 0)));
    line.position.set(0, y, WALL.z);
    line.renderOrder = 3;
    return line;
  });

  const toys = createToys(calm);
  let tall: boolean | undefined;
  const wall = upright(WALL, drawWall);
  const furniture = upright(FURNITURE, (pen) => drawFurniture(pen, Boolean(tall)));
  const toySheet = upright(TOYS, toys.draw);
  const front = [furniture, toySheet];
  scene.add(floor.mesh, rug.mesh, ...skirting, wall.mesh, furniture.mesh, toySheet.mesh);
  wall.draw();
  toySheet.draw();

  const target = new WebGLRenderTarget(4, 4, {
    minFilter: NearestFilter,
    magFilter: NearestFilter,
    depthBuffer: false
  });
  const uniforms = {
    uCafe: { value: target.texture },
    uCafeView: { value: { x: 1, y: 1 } },
    uCafePixel: { value: 3 },
    uCafeLow: { value: 0 }
  };
  const plane = new Plane(new Vector3(0, 0, 1), -FRONT.z);
  const point = new Vector3();
  const offset = { x: 0, y: 0 };

  /** A point of the furniture drawing on the screen, 0 to 1 from the top left. */
  const onScreen = (x: number, y: number) => {
    point
      .set((x - FRONT.origin.x) * FRONT.scale + offset.x, (FRONT.origin.y - y) * FRONT.scale, FRONT.z)
      .project(camera);
    return { x: (point.x + 1) / 2, y: (1 - point.y) / 2 };
  };

  return {
    shader: SHADER,
    call: 'cafe',
    uniforms,
    target,
    scene,
    /** Size of one square pixel, in CSS pixels */
    cell: 1,
    onScreen,
    shelf: () => onScreen(...YARN_SHELF),
    play: (toy: Parameters<typeof toys.play>[0]) => {
      toys.play(toy);
      toySheet.draw();
    },
    /** Which toy is at a point of the screen, -1 to 1 on both axes, y down. */
    toyAt(x: number, y: number) {
      if (!screenRay(camera, x, y).intersectPlane(plane, point)) return null;
      return toys.at(
        (point.x - offset.x) / FRONT.scale + FRONT.origin.x,
        FRONT.origin.y - point.y / FRONT.scale
      );
    },
    toyPlaces() {
      const { feather, mouse } = toys.places();
      return { feather: onScreen(...feather), mouse: onScreen(...mouse) };
    },
    resize(viewport: Viewport) {
      const { width, bufferWidth, bufferHeight, tall: isTall } = viewport;
      const size = finePixelSize(viewport);
      uniforms.uCafePixel.value = size;
      uniforms.uCafeView.value = { x: bufferWidth, y: bufferHeight };
      this.cell = (size * width) / bufferWidth;
      target.setSize(Math.round(bufferWidth / size), Math.round(bufferHeight / size));
      if (isTall === tall) return;
      tall = isTall;
      const none = { x: 0, y: 0 };
      wall.moveBy(tall ? TALL_MOVES.wall : none);
      Object.assign(offset, tall ? TALL_MOVES.front : none);
      for (const sheet of front) sheet.moveBy(offset);
      furniture.draw();
    },
    /** `shown`: how far the room has appeared. `low`: how much its lower part is dimmed */
    draw(dt: number, shown: number, low: number) {
      uniforms.uCafeLow.value = low;
      for (const { mesh } of [wall, ...front]) {
        mesh.material.opacity = shown;
        mesh.material.color.setScalar(shown);
        mesh.visible = shown > 0.01;
      }
      if (toys.update(dt)) toySheet.draw();
      renderer.setRenderTarget(target);
      renderer.render(scene, camera);
      renderer.setRenderTarget(null);
    },
    dispose() {
      target.dispose();
      disposeTree(scene);
    }
  } satisfies Backdrop & Record<string, unknown>;
}
