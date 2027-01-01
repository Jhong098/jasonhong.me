// Owns the render targets and the order of passes. Nothing else draws to the screen.
//   1. the liquid   2. the scene   3. everything together: colour, name, liquid, scene
import {
  Color,
  ShaderMaterial,
  SRGBColorSpace,
  Vector2,
  WebGLRenderTarget,
  type Camera,
  type Object3D,
  type Scene,
  type Texture,
  type WebGLRenderer
} from 'three';
import { CELLS, DOTS, pixelSize, type Backdrop } from '../backdrops/pixels';
import { approach, ease } from '../math';
import { OUTFITS, type OutfitId } from '../outfits';
import { PALETTE } from '../palette';
import type { Quality } from '../quality';
import type { Frame, Viewport } from '../types';
import { createLiquid } from './liquid';
import { createName } from './name';
import { createPass } from './pass';
import { isImage, type Preparer } from './prepare';
import { FULL_SCREEN, NOISE } from './shaders';

/** The liquid stays on the first screen. */
const LIQUID_LEAVES = { from: 0.3, to: 0.62 };
/** The new section colour spreads from behind him, faster the further it is. */
const WIPE = { speed: 1.3, growth: 2, covers: 3, done: 9 };

/** How fast a section's colour changes, per second. */
const COLOUR_RATE = 3.2;

const NONE = -1;

const compose = (backdrops: Map<OutfitId, Backdrop>) => /* glsl */ `
  varying vec2 vUv;
  uniform sampler2D uScene, uLiquid, uName;
  uniform vec4 uNamePlace;
  uniform float uWipe, uAspect, uTime, uLiquidOn;
  uniform vec2 uCentre;
  uniform float uBackdropBefore, uBackdropAfter;
  uniform vec3 uBefore, uAfter, uNameColour;
  uniform vec3 uBack[4], uNameIn[4], uEdge[4], uShadow[4], uMiddle[4];
  ${NOISE}
  ${backdrops.size ? DOTS + CELLS : ''}
  ${[...backdrops.values()].map(({ shader }) => shader).join('')}

  vec3 backdrop(vec3 colour, float section, float near) {
    ${[...backdrops].map(([id, { call }]) => `if (section == ${id}.) return ${call}(colour, vUv, near);`).join('\n')}
    return colour;
  }
  // The pixels fade out close to him, so he stays easy to see
  float nearHim() {
    if (uBackdropBefore < 0. && uBackdropAfter < 0.) return 0.;
    vec2 x = vec2(1. / uAspect, 0.), y = vec2(0., 1.);
    vec2 up = (x + y) * .0226, down = (x - y) * .0226; // a wide cross and a narrow one between
    x *= .014;
    y *= .014;
    return smoothstep(.05, .6, (
      texture2D(uScene, vUv + x).a + texture2D(uScene, vUv - x).a +
      texture2D(uScene, vUv + y).a + texture2D(uScene, vUv - y).a +
      texture2D(uScene, vUv + up).a + texture2D(uScene, vUv - up).a +
      texture2D(uScene, vUv + down).a + texture2D(uScene, vUv - down).a) / 8.);
  }

  void main() {
    vec2 aspect = vec2(uAspect, 1.);
    float wiped = 1.;
    if (uWipe < ${WIPE.covers}.) {
      float ring = length((vUv - uCentre) * aspect)
        + (cloud((vUv - uCentre) * aspect * 3.2 + uTime * .3) - .5) * .42 * smoothstep(0., .3, uWipe);
      wiped = smoothstep(0., .004, uWipe - ring);
    }
    vec4 him = texture2D(uScene, vUv);
    vec3 behind = uAfter;
    if (him.a < .996) { // only draw what can be seen: not behind him, and not the section that is gone
      float near = nearHim();
      if (wiped > 0.) behind = backdrop(uAfter, uBackdropAfter, near);
      if (wiped < 1.) behind = mix(backdrop(uBefore, uBackdropBefore, near), behind, wiped);
    }

    float shape = 0., most = 0.;
    vec4 dye = vec4(0.);
    if (uLiquidOn > 0.) { // only on the first screen
      dye = texture2D(uLiquid, vUv) * uLiquidOn;
      most = max(max(dye.x, dye.y), max(dye.z, dye.w));
      if (most > 0.) shape = most + (cloud(vUv * aspect * 4.6 + 3.7) - .5) * .36 * smoothstep(0., .3, most);
    }
    vec3 back = uBack[0], nameIn = uNameIn[0], edge = uEdge[0], shadow = uShadow[0], middle = uMiddle[0];
    for (int i = 1; i < 4; i++) if (dye[i] >= most - 1e-5) {
      back = uBack[i]; nameIn = uNameIn[i]; edge = uEdge[i]; shadow = uShadow[i]; middle = uMiddle[i];
    }
    float inside = smoothstep(.40, .412, shape), wet = smoothstep(.372, .384, shape);
    behind = mix(behind, mix(edge, back, inside), wet);

    vec2 q = (vUv - uNamePlace.xy) / uNamePlace.zw;
    float letter = q.x > 0. && q.x < 1. && q.y > 0. && q.y < 1. ? texture2D(uName, q).a : 0.;
    behind = mix(behind, mix(uNameColour, mix(edge, nameIn, inside), wet), letter);

    vec3 colour = him.rgb / max(him.a, 1e-3);
    float light = sqrt(clamp(dot(colour, vec3(.2126, .7152, .0722)), 0., 1.));
    vec3 print = mix(mix(shadow, middle, smoothstep(.30, .40, light)),
                     vec3(.93, .86, .76), smoothstep(.66, .75, light));
    colour = mix(colour, mix(edge, print, inside), wet);

    gl_FragColor = vec4(colour * him.a + behind * (1. - him.a), 1.);
    #include <colorspace_fragment>
  }
`;

const inks = (key: 'bg' | 'nameColor' | 'edge' | 'shadowInk' | 'midInk') => ({
  value: OUTFITS.map((outfit) => new Color(outfit[key]))
});

/** `pours`: the liquid follows the cursor. Not where a finger is the way to point. */
export function createCompositor(renderer: WebGLRenderer, prepare: Preparer, nameText: string, pours: boolean) {
  const pass = createPass(renderer);
  const liquid = createLiquid(pass);
  const name = createName(nameText);
  // 8 bits a channel in sRGB: half the memory of the prototype's 16 bits, without banding.
  let picture = new WebGLRenderTarget(4, 4, { colorSpace: SRGBColorSpace });

  const uniforms = {
    uScene: { value: picture.texture },
    uLiquid: { value: null as Texture | null },
    uName: { value: null as Texture | null },
    uNamePlace: { value: name.place },
    uWipe: { value: WIPE.done },
    uAspect: { value: 1 },
    uView: { value: new Vector2(1, 1) },
    uPixel: { value: 3 },
    uNow: { value: 0 },
    uTime: { value: 0 },
    uLiquidOn: { value: 1 },
    uCentre: { value: new Vector2(0.5, 0.5) },
    uBefore: { value: new Color(PALETTE.paper) },
    uAfter: { value: new Color(PALETTE.paper) },
    uBackdropBefore: { value: NONE },
    uBackdropAfter: { value: NONE },
    uNameColour: { value: new Color(PALETTE.pink) },
    uBack: inks('bg'),
    uNameIn: inks('nameColor'),
    uEdge: inks('edge'),
    uShadow: inks('shadowInk'),
    uMiddle: inks('midInk')
  };
  const backdrops = new Map<OutfitId, Backdrop>();
  const colours = new Map<OutfitId, Color>();
  const build = () =>
    new ShaderMaterial({
      uniforms,
      vertexShader: FULL_SCREEN,
      fragmentShader: compose(backdrops),
      depthTest: false
    });
  let material = build();
  let building: Promise<void> = Promise.resolve();
  let backdrop: OutfitId | null = null;
  let size: Viewport;

  /**
   * Compiles the shaders of everything below `root` without stopping the page. They depend on
   * what they draw into, so the picture has to be in place.
   */
  function compile(root: Object3D, camera: Camera, scene: Scene) {
    const before = renderer.getRenderTarget();
    renderer.setRenderTarget(picture);
    const ready = renderer.compileAsync(root, camera, scene);
    renderer.setRenderTarget(before);
    return ready;
  }

  return {
    /** Draws a world behind a section. Resolves once the graphics card has it ready. */
    addBackdrop(section: OutfitId, added: Backdrop) {
      backdrops.set(section, added);
      Object.assign(uniforms, added.uniforms);
      added.resize(size);
      prepare.textures(Object.values(added.uniforms).map(({ value }) => value).filter(isImage));
      // One after another, or an older shader could replace a newer one
      building = building.then(async () => {
        const next = build();
        await pass.compile(next, null);
        material.dispose();
        material = next;
      });
      return building;
    },
    /** This section's backdrop is still being covered by the next colour. */
    leaving: (section: OutfitId) =>
      uniforms.uBackdropBefore.value === section && uniforms.uWipe.value < WIPE.covers,
    /** Lets a section's colour drift to another one while it is on show. */
    setColour(section: OutfitId, colour: string) {
      colours.set(section, new Color(colour));
    },
    /** The colour on show, for the browser tests. */
    colour: () => uniforms.uAfter.value.getHexString(),
    compile,
    /** Everything the first frame needs. */
    start: (scene: Scene, camera: Camera) =>
      Promise.all([compile(scene, camera, scene), pass.compile(material, null), pours && liquid.compile()]),

    resize(viewport: Viewport, { samples }: Quality) {
      if (picture.samples !== samples) {
        picture.dispose();
        picture = new WebGLRenderTarget(4, 4, { colorSpace: SRGBColorSpace, samples });
        uniforms.uScene.value = picture.texture;
      }
      picture.setSize(viewport.bufferWidth, viewport.bufferHeight);
      size = viewport;
      for (const part of backdrops.values()) part.resize(viewport);
      name.resize(viewport);
      uniforms.uName.value = name.texture;
      uniforms.uAspect.value = viewport.width / viewport.height;
      uniforms.uView.value.set(viewport.bufferWidth, viewport.bufferHeight);
      uniforms.uPixel.value = pixelSize(viewport.bufferHeight);
    },

    update(frame: Frame) {
      const { dt, centre, now, time, snap, story, viewport } = frame;
      if (story.backdrop !== backdrop) {
        backdrop = story.backdrop;
        uniforms.uBefore.value.copy(uniforms.uAfter.value);
        uniforms.uAfter.value.set(backdrop === null ? PALETTE.paper : OUTFITS[backdrop].bg);
        uniforms.uBackdropBefore.value = uniforms.uBackdropAfter.value;
        uniforms.uBackdropAfter.value = backdrop ?? NONE;
        uniforms.uWipe.value = 0;
      }
      const colour = backdrop !== null && colours.get(backdrop);
      if (colour) uniforms.uAfter.value.lerp(colour, snap ? 1 : approach(COLOUR_RATE, dt));
      const wipe = uniforms.uWipe.value;
      uniforms.uWipe.value = snap
        ? WIPE.done
        : Math.min(WIPE.done, wipe + dt * (WIPE.speed + wipe * WIPE.growth));
      uniforms.uCentre.value.x = centre;
      uniforms.uTime.value = now;
      if (!frame.calm) uniforms.uNow.value = now;
      uniforms.uLiquidOn.value = pours ? 1 - ease(time, LIQUID_LEAVES.from, LIQUID_LEAVES.to) : 0;
      if (uniforms.uLiquidOn.value > 0) liquid.update(frame);
      uniforms.uLiquid.value = liquid.texture;
      name.update(time, viewport);
    },

    render(scene: Scene, camera: Camera) {
      renderer.setRenderTarget(picture);
      renderer.setClearColor(0, 0);
      renderer.clear();
      renderer.render(scene, camera);
      pass.draw(material, null);
    },

    dispose() {
      picture.dispose();
      material.dispose();
      for (const part of [liquid, name, pass, ...backdrops.values()]) part.dispose();
    }
  };
}

export type Compositor = ReturnType<typeof createCompositor>;
