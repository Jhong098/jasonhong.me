// Owns the render targets and the order of passes. Nothing else draws to the screen.
import {
  Mesh,
  NoBlending,
  OrthographicCamera,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  SRGBColorSpace,
  WebGLRenderTarget,
  type Camera,
  type WebGLRenderer
} from 'three';
import type { Quality } from '../quality';
import type { Viewport } from '../types';

const FULL_SCREEN = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0., 1.);
  }
`;

// Colours are stored multiplied by their opacity. They have to be divided before they are
// converted for the screen, or his outline turns dark.
const TO_SCREEN = /* glsl */ `
  varying vec2 vUv;
  uniform sampler2D uPicture;
  void main() {
    vec4 picture = texture2D(uPicture, vUv);
    gl_FragColor = vec4(picture.rgb / max(picture.a, 1e-3), 1.);
    #include <colorspace_fragment>
    gl_FragColor = vec4(gl_FragColor.rgb * picture.a, picture.a);
  }
`;

export function createCompositor(renderer: WebGLRenderer) {
  // 8 bits a channel in sRGB: half the memory of the prototype's 16 bits, without banding.
  let picture = new WebGLRenderTarget(4, 4, { colorSpace: SRGBColorSpace });

  const uniforms = { uPicture: { value: picture.texture } };
  const toScreen = new ShaderMaterial({
    uniforms,
    vertexShader: FULL_SCREEN,
    fragmentShader: TO_SCREEN,
    depthTest: false,
    blending: NoBlending
  });
  const quad = new Mesh(new PlaneGeometry(2, 2), toScreen);
  quad.frustumCulled = false;
  const quadScene = new Scene().add(quad);
  const quadCamera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);

  return {
    resize({ bufferWidth, bufferHeight }: Viewport, { samples }: Quality) {
      if (picture.samples !== samples) {
        picture.dispose();
        picture = new WebGLRenderTarget(4, 4, { colorSpace: SRGBColorSpace, samples });
        uniforms.uPicture.value = picture.texture;
      }
      picture.setSize(bufferWidth, bufferHeight);
    },
    render(scene: Scene, camera: Camera) {
      renderer.setRenderTarget(picture);
      renderer.setClearColor(0, 0);
      renderer.clear();
      renderer.render(scene, camera);
      renderer.setRenderTarget(null);
      renderer.render(quadScene, quadCamera);
    },
    dispose() {
      picture.dispose();
      toScreen.dispose();
      quad.geometry.dispose();
    }
  };
}
