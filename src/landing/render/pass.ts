import {
  Mesh,
  OrthographicCamera,
  PlaneGeometry,
  Scene,
  type ShaderMaterial,
  type WebGLRenderer,
  type WebGLRenderTarget
} from 'three';

/** Draws a material over a whole target, or over the screen when the target is null. */
export function createPass(renderer: WebGLRenderer) {
  const geometry = new PlaneGeometry(2, 2);
  const quad = new Mesh(geometry);
  quad.frustumCulled = false;
  const scene = new Scene().add(quad);
  const camera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  return {
    draw(material: ShaderMaterial, target: WebGLRenderTarget | null) {
      quad.material = material;
      renderer.setRenderTarget(target);
      renderer.render(scene, camera);
      renderer.setRenderTarget(null);
    },
    /** Prepares a material without stopping the page. It depends on what it will draw into. */
    compile(material: ShaderMaterial, target: WebGLRenderTarget | null) {
      renderer.setRenderTarget(target);
      const ready = renderer.compileAsync(new Mesh(geometry, material), camera);
      renderer.setRenderTarget(null);
      return ready;
    },
    dispose: () => geometry.dispose()
  };
}

export type Pass = ReturnType<typeof createPass>;
