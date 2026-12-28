// The laptop's code, reflected in his glasses.
import {
  BufferAttribute,
  CanvasTexture,
  Mesh,
  RepeatWrapping,
  ShaderMaterial,
  SRGBColorSpace,
  Vector2
} from 'three';
import { approach, clamp } from '../../math';
import type { Avatar } from '../../scene/avatar';

const SIZE = 512;
const COLOURS = {
  keyword: '#ff8f9a', name: '#ffd966', call: '#8ff0c4', text: '#ffb38a', plain: '#f4f7ff', note: '#9fb4ff'
};
const LINES: readonly (readonly [string, keyof typeof COLOURS])[][] = [
  [['const ', 'keyword'], ['cat', 'name'], [' = ', 'plain'], ['await ', 'keyword'], ['adopt', 'call'], ['();', 'plain']],
  [['while ', 'keyword'], ['(', 'plain'], ['awake', 'name'], [') {', 'plain']],
  [['  coffee', 'call'], ['.', 'plain'], ['refill', 'name'], ['();', 'plain']],
  [['  ship', 'call'], ['(', 'plain'], ['"it"', 'text'], [');', 'plain']],
  [['}', 'plain']],
  [['if ', 'keyword'], ['(', 'plain'], ['bug', 'name'], [') ', 'plain'], ['fix', 'call'], ['(bug);', 'plain']],
  [['// paint later', 'note']],
  [['return ', 'keyword'], ['trips', 'name'], ['.', 'plain'], ['map', 'call'], ['(go);', 'plain']]
];

function drawCode() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIZE;
  const context = canvas.getContext('2d')!;
  const line = SIZE / LINES.length;
  context.font = '800 47px ui-monospace, Menlo, Consolas, "DejaVu Sans Mono", monospace';
  context.textBaseline = 'middle';
  LINES.forEach((tokens, i) => {
    let x = 14;
    const y = (i + 0.5) * line;
    for (const [text, colour] of tokens) {
      const width = context.measureText(text).width;
      const indent = context.measureText(text.match(/^ */)![0]).width;
      context.fillStyle = COLOURS[colour];
      context.globalAlpha = 0.42;
      context.beginPath();
      context.roundRect(x + indent - 2, y - 21, Math.max(width - indent - 2, 6), 42, 9);
      context.fill();
      context.globalAlpha = 1;
      context.fillText(text, x, y);
      x += width;
    }
  });
  const texture = new CanvasTexture(canvas);
  texture.wrapT = RepeatWrapping;
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

const VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
  }
`;
const FRAGMENT = /* glsl */ `
  varying vec2 vUv;
  uniform sampler2D uCode;
  uniform float uScroll, uOn;
  uniform vec2 uShift;
  void main() {
    vec2 p = vUv - uShift;
    p.y += (p.x - .5) * .10; // the reflection sits slightly tilted
    vec2 q = (p - .5) * vec2(.94, 1.) + .5;
    vec4 code = texture2D(uCode, vec2(1. - q.x, q.y * .62 - uScroll)); // mirrored
    float ink = code.a * step(0., q.x) * step(q.x, 1.);
    gl_FragColor = vec4(mix(vec3(.012, .03, .16), code.rgb, ink), uOn * mix(.46, .95, ink));
    #include <colorspace_fragment>
  }
`;

/** Gives each lens its own 0 to 1 square, measured from its outline. */
function lensSquares(lenses: Avatar['lenses']) {
  const geometry = lenses.geometry.clone();
  const points = geometry.attributes.position;
  const boxes = [0, 1].map(() => ({ left: 1e9, right: -1e9, bottom: 1e9, top: -1e9 }));
  const boxOf = (i: number) => boxes[points.getX(i) > 0 ? 0 : 1];
  for (let i = 0; i < points.count; i++) {
    const box = boxOf(i);
    box.left = Math.min(box.left, points.getX(i));
    box.right = Math.max(box.right, points.getX(i));
    box.bottom = Math.min(box.bottom, points.getY(i));
    box.top = Math.max(box.top, points.getY(i));
  }
  const uv = new Float32Array(points.count * 2);
  for (let i = 0; i < points.count; i++) {
    const { left, right, bottom, top } = boxOf(i);
    uv[i * 2] = (points.getX(i) - left) / (right - left);
    uv[i * 2 + 1] = (points.getY(i) - bottom) / (top - bottom);
  }
  geometry.setAttribute('uv', new BufferAttribute(uv, 2));
  return geometry;
}

export function createReflection({ lenses, look }: Avatar, calm: boolean) {
  const uniforms = {
    uCode: { value: drawCode() },
    uScroll: { value: 0 },
    uShift: { value: new Vector2() },
    uOn: { value: 0 }
  };
  const material = new ShaderMaterial({
    uniforms,
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1
  });
  const mesh = new Mesh(lensSquares(lenses), material);
  mesh.name = 'reflection';
  mesh.renderOrder = 3;
  mesh.frustumCulled = false;
  mesh.visible = false;
  lenses.add(mesh);
  return {
    /** `speed`: how fast the code scrolls by */
    update(dt: number, snap: boolean, on: boolean, speed: number) {
      const share = snap ? 1 : approach(6, dt);
      uniforms.uOn.value += (Number(on) - uniforms.uOn.value) * share;
      mesh.visible = uniforms.uOn.value > 0.01;
      if (!calm) uniforms.uScroll.value = (uniforms.uScroll.value + dt * 0.045 * speed) % 1;
      uniforms.uShift.value.set(
        clamp(look.yaw * 0.22, -0.12, 0.12),
        clamp(-look.pitch * 0.2, -0.08, 0.08)
      );
    },
    dispose() {
      uniforms.uCode.value.dispose();
      mesh.geometry.dispose();
      material.dispose();
      mesh.removeFromParent();
    }
  };
}
