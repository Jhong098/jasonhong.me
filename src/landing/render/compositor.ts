// Owns the render targets and the order of passes. Nothing else draws to the screen.
//   1. the liquid   2. the scene   3. everything together: colour, name, liquid, scene, grain
import {
  Color,
  ShaderMaterial,
  SRGBColorSpace,
  Vector2,
  WebGLRenderTarget,
  type Camera,
  type Scene,
  type Texture,
  type WebGLRenderer
} from 'three';
import { DOTS, type Backdrop } from '../backdrops/pixels';
import { approach, ease } from '../math';
import { OUTFITS, type OutfitId } from '../outfits';
import { PALETTE } from '../palette';
import type { Quality } from '../quality';
import type { Frame, Viewport } from '../types';
import { createGrain, GRAIN } from './grain';
import { createLiquid } from './liquid';
import { createName } from './name';
import { createPass } from './pass';
import { FULL_SCREEN, NOISE } from './shaders';

/** The liquid stays on the first screen. */
const LIQUID_LEAVES = { from: 0.3, to: 0.62 };
/** The new section colour spreads from behind him, faster the further it is. */
const WIPE = { speed: 1.3, growth: 2, covers: 3, done: 9 };

/** How fast a section's colour changes, per second. */
const COLOUR_RATE = 3.2;

/** A sheet over the finished picture. It reads the picture from `target`. */
export interface Overlay {
  target: WebGLRenderTarget;
  material: ShaderMaterial;
  readonly visible: boolean;
  /** The same uniforms as the last pass, because the paper lies over everything */
  grain: ReturnType<typeof createGrain>['uniforms'];
  resize(viewport: Viewport): void;
  dispose(): void;
}

const NONE = -1;

const compose = (backdrops: Map<OutfitId, Backdrop>) => /* glsl */ `
  varying vec2 vUv;
  uniform sampler2D uScene, uLiquid, uName;
  uniform vec4 uNamePlace;
  uniform float uWipe, uAspect, uTime, uLiquidOn;
  uniform vec2 uCentre;
  uniform float uBackdropBefore, uBackdropAfter, uPaper;
  uniform vec3 uBefore, uAfter, uNameColour;
  uniform vec3 uBack[4], uNameIn[4], uEdge[4], uShadow[4], uMiddle[4];
  ${NOISE}
  ${GRAIN}
  ${backdrops.size ? DOTS : ''}
  ${[...backdrops.values()].map(({ shader }) => shader).join('')}

  vec3 backdrop(vec3 colour, float section, float near) {
    ${[...backdrops].map(([id, { call }]) => `if (section == ${id}.) return ${call}(colour, vUv, near);`).join('\n')}
    return colour;
  }
  // The pixels fade out close to him, so he stays easy to see
  float nearHim() {
    if (uBackdropBefore < 0. && uBackdropAfter < 0.) return 0.;
    float covered = 0.;
    for (int i = 0; i < 8; i++) {
      float a = float(i) * .785;
      vec2 way = vec2(cos(a) / uAspect, sin(a));
      covered += texture2D(uScene, vUv + way * .014).a + texture2D(uScene, vUv + way * .032).a;
    }
    return smoothstep(.05, .6, covered / 16.);
  }

  void main() {
    vec2 aspect = vec2(uAspect, 1.);
    float ring = length((vUv - uCentre) * aspect)
      + (cloud((vUv - uCentre) * aspect * 3.2 + uTime * .3) - .5) * .42 * smoothstep(0., .3, uWipe);
    float near = nearHim();
    vec3 behind = mix(backdrop(uBefore, uBackdropBefore, near), backdrop(uAfter, uBackdropAfter, near),
                      smoothstep(0., .004, uWipe - ring));

    vec4 dye = texture2D(uLiquid, vUv) * uLiquidOn;
    float most = max(max(dye.x, dye.y), max(dye.z, dye.w));
    float shape = most + (cloud(vUv * aspect * 4.6 + 3.7) - .5) * .36 * smoothstep(0., .3, most);
    vec3 back = uBack[0], nameIn = uNameIn[0], edge = uEdge[0], shadow = uShadow[0], middle = uMiddle[0];
    for (int i = 1; i < 4; i++) if (dye[i] >= most - 1e-5) {
      back = uBack[i]; nameIn = uNameIn[i]; edge = uEdge[i]; shadow = uShadow[i]; middle = uMiddle[i];
    }
    float inside = smoothstep(.40, .412, shape), wet = smoothstep(.372, .384, shape);
    behind = mix(behind, mix(edge, back, inside), wet);

    vec2 q = (vUv - uNamePlace.xy) / uNamePlace.zw;
    float letter = q.x > 0. && q.x < 1. && q.y > 0. && q.y < 1. ? texture2D(uName, q).a : 0.;
    behind = mix(behind, mix(uNameColour, mix(edge, nameIn, inside), wet), letter);

    vec4 him = texture2D(uScene, vUv);
    vec3 colour = him.rgb / max(him.a, 1e-3);
    float light = sqrt(clamp(dot(colour, vec3(.2126, .7152, .0722)), 0., 1.));
    vec3 print = mix(mix(shadow, middle, smoothstep(.30, .40, light)),
                     vec3(.93, .86, .76), smoothstep(.66, .75, light));
    colour = mix(colour, mix(edge, print, inside), wet);

    gl_FragColor = vec4(colour * him.a + behind * (1. - him.a), 1.);
    #include <colorspace_fragment>
    if (uPaper > .5) gl_FragColor.rgb = onPaper(gl_FragColor.rgb);
  }
`;

const inks = (key: 'bg' | 'nameColor' | 'edge' | 'shadowInk' | 'midInk') => ({
  value: OUTFITS.map((outfit) => new Color(outfit[key]))
});

export function createCompositor(renderer: WebGLRenderer, nameText: string, calm: boolean) {
  const pass = createPass(renderer);
  const liquid = createLiquid(pass);
  const name = createName(nameText);
  const grain = createGrain(calm);
  // 8 bits a channel in sRGB: half the memory of the prototype's 16 bits, without banding.
  let picture = new WebGLRenderTarget(4, 4, { colorSpace: SRGBColorSpace });

  const uniforms = {
    uScene: { value: picture.texture },
    uLiquid: { value: null as Texture | null },
    uName: { value: null as Texture | null },
    uNamePlace: { value: name.place },
    uWipe: { value: WIPE.done },
    uAspect: { value: 1 },
    uTime: { value: 0 },
    uLiquidOn: { value: 1 },
    uCentre: { value: new Vector2(0.5, 0.5) },
    uBefore: { value: new Color(PALETTE.paper) },
    uAfter: { value: new Color(PALETTE.paper) },
    uBackdropBefore: { value: NONE },
    uBackdropAfter: { value: NONE },
    uPaper: { value: 1 },
    uNameColour: { value: new Color(PALETTE.pink) },
    uBack: inks('bg'),
    uNameIn: inks('nameColor'),
    uEdge: inks('edge'),
    uShadow: inks('shadowInk'),
    uMiddle: inks('midInk'),
    ...grain.uniforms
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
  let overlay: Overlay | undefined;
  let backdrop: OutfitId | null = null;
  let size: Viewport;

  return {
    grain: grain.uniforms,
    get overlay() {
      return overlay;
    },

    /** Draws a world behind a section. Resolves once the graphics card has it ready. */
    addBackdrop(section: OutfitId, added: Backdrop) {
      backdrops.set(section, added);
      Object.assign(uniforms, added.uniforms);
      added.resize(size);
      // One after another, or an older shader could replace a newer one
      building = building.then(async () => {
        const next = build();
        await pass.compile(next);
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
    setOverlay(added: Overlay) {
      overlay = added;
      overlay.resize(size);
    },

    resize(viewport: Viewport, { samples }: Quality) {
      if (picture.samples !== samples) {
        picture.dispose();
        picture = new WebGLRenderTarget(4, 4, { colorSpace: SRGBColorSpace, samples });
        uniforms.uScene.value = picture.texture;
      }
      picture.setSize(viewport.bufferWidth, viewport.bufferHeight);
      size = viewport;
      for (const part of [...backdrops.values(), overlay]) part?.resize(viewport);
      name.resize(viewport);
      uniforms.uName.value = name.texture;
      uniforms.uAspect.value = viewport.width / viewport.height;
      grain.resize(viewport.bufferWidth / viewport.width);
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
      uniforms.uLiquidOn.value = 1 - ease(time, LIQUID_LEAVES.from, LIQUID_LEAVES.to);
      if (uniforms.uLiquidOn.value > 0) liquid.update(frame);
      uniforms.uLiquid.value = liquid.texture;
      name.update(time, viewport);
      grain.update(dt);
    },

    render(scene: Scene, camera: Camera) {
      renderer.setRenderTarget(picture);
      renderer.setClearColor(0, 0);
      renderer.clear();
      renderer.render(scene, camera);
      // The sheet's own picture takes memory only while the sheet is in view
      const covered = Boolean(overlay?.visible);
      overlay?.target.setSize(covered ? size.bufferWidth : 1, covered ? size.bufferHeight : 1);
      uniforms.uPaper.value = Number(!covered);
      pass.draw(material, covered ? overlay!.target : null);
      if (covered) pass.draw(overlay!.material, null);
    },

    dispose() {
      picture.dispose();
      material.dispose();
      for (const part of [liquid, name, grain, pass, overlay, ...backdrops.values()]) part?.dispose();
    }
  };
}

export type Compositor = ReturnType<typeof createCompositor>;
