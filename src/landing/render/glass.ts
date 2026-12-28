// A sheet of glass over the finished picture: blurred, tinted, and bent at its rounded edge.
import {
  Color,
  LinearFilter,
  LinearMipmapLinearFilter,
  Matrix3,
  ShaderMaterial,
  SRGBColorSpace,
  Vector2,
  Vector4,
  WebGLRenderTarget
} from 'three';
import { GRAIN } from './grain';
import type { Overlay } from './compositor';
import { FULL_SCREEN } from './shaders';

/** How much the tint covers what is behind. More on phones, where text runs over the paint. */
const TINT = { wide: 0.42, tall: 0.86 };
const EDGE = { wide: 30, tall: 17 };
const CORNER = 18;

const DRAW = /* glsl */ `
  varying vec2 vUv;
  uniform sampler2D uPicture;
  uniform vec2 uView, uCorners, uLight;
  uniform vec4 uSheet, uLens;
  uniform mat3 uToScreen, uFromScreen; // so a tilted sheet bends in its own plane
  uniform float uOn, uPixels, uEdge, uCover;
  uniform vec3 uTint;
  ${GRAIN}
  float box(vec2 p, vec4 b, float r) { // below zero inside, in CSS pixels
    vec2 h = b.zw * .5, q = abs(p - b.xy - h) - h + r;
    return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r;
  }
  vec2 slope(vec2 p, vec4 b, float r) {
    vec2 e = vec2(.75, 0.);
    return normalize(vec2(box(p + e.xy, b, r) - box(p - e.xy, b, r),
                          box(p + e.yx, b, r) - box(p - e.yx, b, r)) + 1e-5);
  }
  vec3 at(vec2 p, float level) {
    return textureLod(uPicture, vec2(p.x, uView.y - p.y) / uView, level).rgb;
  }
  vec3 blurred(vec2 p, float r) {
    float level = log2(max(r * uPixels, 1.));
    vec3 c = at(p, level) * 2.;
    for (int i = 0; i < 6; i++) {
      float a = float(i) * 1.0472 + .4;
      c += at(p + vec2(cos(a), sin(a)) * r * 1.15, level);
    }
    return c / 8.;
  }
  vec2 onScreen(vec2 q) {
    vec3 h = uToScreen * vec3(q, 1.);
    return h.xy / h.z;
  }
  void main() {
    vec2 here = vec2(vUv.x, 1. - vUv.y) * uView;
    vec3 back = uFromScreen * vec3(here, 1.);
    vec2 p = back.xy / back.z;
    float d = box(p, uSheet, uCorners.x);
    vec3 c = at(here, 0.);
    if (uOn > .001 && d < 1.) {
      float depth = clamp(-d / uEdge, 0., 1.), rim = 1. - depth;
      vec2 n = slope(p, uSheet, uCorners.x);
      vec2 shift = -n * (1. - sqrt(max(0., 1. - rim * rim))) * 64.; // hardly bends inside, folds at the rim
      float inLens = box(p, uLens, uCorners.y), lens = uLens.z > 1. ? smoothstep(.6, -.6, inLens) : 0.;
      if (lens > 0.) {
        float r = 1. - clamp(-inLens / 11., 0., 1.);
        shift -= slope(p, uLens, uCorners.y) * (1. - sqrt(max(0., 1. - r * r))) * 20. * lens;
      }
      float r = mix(.8, 6., smoothstep(0., .9, depth));
      vec3 g; // colours split a little where it bends
      g.g = blurred(onScreen(p + shift), r).g;
      g.r = blurred(onScreen(p + shift * .93), r).r;
      g.b = blurred(onScreen(p + shift * 1.07), r).b;
      float body = smoothstep(0., .75, depth);
      g = mix(g * 1.12, mix(g, uTint, uCover), mix(.30, 1., body));
      float light = dot(g, vec3(.2126, .7152, .0722));
      g *= min(1., mix(.42, .088, body) / max(light, 1e-4)); // never brighter than the text can stand
      g += lens * (.030 + .03 * smoothstep(-14., 0., inLens));
      float f = dot(n, uLight), shine = pow(max(f, 0.), 2.2) + .55 * pow(max(-f, 0.), 3.);
      float line = smoothstep(-2.1, -.9, d) * smoothstep(.4, -.5, d);
      g += line * (.08 + .80 * shine) + pow(rim, 7.) * (.03 + .14 * shine);
      if (lens > 0.) {
        float f2 = dot(slope(p, uLens, uCorners.y), uLight);
        g += smoothstep(-1.7, -.7, inLens) * smoothstep(.4, -.4, inLens)
          * (.05 + .40 * pow(max(f2, 0.), 2.) + .2 * pow(max(-f2, 0.), 3.));
      }
      c = mix(c, g, smoothstep(.6, -.6, d) * uOn);
    }
    gl_FragColor = vec4(c, 1.);
    #include <colorspace_fragment>
    gl_FragColor.rgb = onPaper(gl_FragColor.rgb);
  }
`;

export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

export function createGlass(grain: Overlay['grain']) {
  const target = new WebGLRenderTarget(4, 4, {
    colorSpace: SRGBColorSpace,
    minFilter: LinearMipmapLinearFilter,
    magFilter: LinearFilter,
    generateMipmaps: true,
    depthBuffer: false
  });
  const uniforms = {
    uPicture: { value: target.texture },
    uView: { value: new Vector2(1, 1) },
    uToScreen: { value: new Matrix3() },
    uFromScreen: { value: new Matrix3() },
    uSheet: { value: new Vector4() },
    uLens: { value: new Vector4() },
    uCorners: { value: new Vector2(CORNER, CORNER) },
    uOn: { value: 0 },
    uEdge: { value: EDGE.wide },
    uCover: { value: TINT.wide },
    uTint: { value: new Color('#15298C') },
    uLight: { value: new Vector2(-0.6, -0.8) },
    uPixels: { value: 1 },
    ...grain
  };
  const material = new ShaderMaterial({
    uniforms,
    vertexShader: FULL_SCREEN,
    fragmentShader: DRAW,
    depthTest: false
  });

  return {
    target,
    material,
    grain,
    get visible() {
      return uniforms.uOn.value > 0.004;
    },
    resize({ width, height, bufferWidth, tall }) {
      uniforms.uView.value.set(width, height);
      uniforms.uPixels.value = bufferWidth / width;
      uniforms.uEdge.value = tall ? EDGE.tall : EDGE.wide;
      uniforms.uCover.value = tall ? TINT.tall : TINT.wide;
    },
    hide() {
      uniforms.uOn.value = 0;
    },
    /** `lens` is a second, raised piece of glass on the sheet. `light` is an angle in radians. */
    show(opacity: number, toScreen: Matrix3, sheet: { width: number; height: number }, lens: Box, light: number) {
      uniforms.uOn.value = opacity;
      uniforms.uToScreen.value.copy(toScreen);
      uniforms.uFromScreen.value.copy(toScreen).invert();
      uniforms.uSheet.value.set(0, 0, sheet.width, sheet.height);
      uniforms.uLens.value.set(lens.x, lens.y, lens.width, lens.height);
      uniforms.uCorners.value.y = lens.height / 2;
      uniforms.uLight.value.set(Math.cos(light), Math.sin(light));
    },
    dispose() {
      target.dispose();
      material.dispose();
    }
  } satisfies Overlay & Record<string, unknown>;
}
