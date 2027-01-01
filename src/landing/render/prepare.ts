// Gets graphics ready before they are first seen: draws each new object once, onto a single pixel
// nobody sees, while the browser has nothing else to do. Otherwise the first real frame has to
// send every texture and model to the graphics card at once, and stutters.
import {
  SRGBColorSpace,
  WebGLRenderTarget,
  type Camera,
  type Light,
  type Material,
  type Mesh,
  type Object3D,
  type Scene,
  type Texture,
  type WebGLRenderer
} from 'three';

/** Not used by anything else: only the object being prepared is on it. */
const LAYER = 31;
/** Idle milliseconds a piece needs. Less than this and it waits for the next idle moment. */
const NEEDS = 5;
/** Safari cannot tell when it is idle, so there it takes one piece every so often. */
const PAUSE = 60;

type Task = () => void;

export interface Preparer {
  /** Everything below `root` that was not prepared before. `scene` has the lights it is drawn with */
  objects(root: Object3D, scene: Scene): void;
  textures(textures: Iterable<Texture>): void;
  /** Resolves once nothing is waiting. */
  done(): Promise<void>;
}

/** `spare`: how many pieces to do in one go. With 0 they wait until they are seen. */
export function createPreparer(
  renderer: WebGLRenderer,
  camera: Camera,
  samples: () => number,
  spare: () => number,
  signal: AbortSignal
): Preparer {
  const seen = new WeakSet<object>();
  const tasks: Task[] = [];
  let waiting = false;
  let finished: (() => void)[] = [];
  let target: WebGLRenderTarget | undefined;

  function run(deadline?: IdleDeadline) {
    waiting = false;
    const most = signal.aborted ? 0 : spare();
    if (!most) tasks.length = 0;
    // At least one at a time without a deadline, and none too late with one
    for (let done = 0; tasks.length && (!deadline || deadline.timeRemaining() > NEEDS); ) {
      tasks.shift()!();
      if (!deadline || ++done >= most) break;
    }
    if (tasks.length) return schedule();
    target?.dispose();
    target = undefined;
    finished.forEach((resolve) => resolve());
    finished = [];
  }
  function schedule() {
    if (waiting) return;
    waiting = true;
    if ('requestIdleCallback' in window) requestIdleCallback(run);
    else setTimeout(run, PAUSE);
  }

  /** Shows only this object, on a layer of its own, wherever it is and even while it is hidden. */
  function draw(mesh: Mesh, scene: Scene) {
    const hidden: Object3D[] = [];
    for (let above: Object3D | null = mesh; above; above = above.parent) {
      if (!above.visible) hidden.push(above);
      above.visible = true;
    }
    const { frustumCulled, layers } = mesh;
    const { mask } = layers;
    mesh.frustumCulled = false;
    layers.enable(LAYER);
    scene.traverse((light) => (light as Light).isLight && light.layers.enable(LAYER));
    const view = camera.clone(false);
    view.layers.set(LAYER);
    // The same kind of target as the real picture, or the shader would be a different one
    target ??= new WebGLRenderTarget(1, 1, { colorSpace: SRGBColorSpace, samples: samples() });
    const before = renderer.getRenderTarget();
    renderer.setRenderTarget(target);
    renderer.render(scene, view);
    renderer.setRenderTarget(before);
    mesh.frustumCulled = frustumCulled;
    layers.mask = mask;
    for (const object of hidden) object.visible = false;
  }

  const upload = (textures: Iterable<Texture>) => {
    for (const texture of textures) {
      if (seen.has(texture)) continue;
      seen.add(texture);
      tasks.push(() => renderer.initTexture(texture));
    }
  };

  return {
    objects(root, scene) {
      root.traverse((object) => {
        const mesh = object as Mesh;
        if (!mesh.isMesh || seen.has(mesh)) return;
        seen.add(mesh);
        // One texture at a time: together they could take longer than a frame
        for (const material of [mesh.material].flat()) upload(texturesOf(material));
        tasks.push(() => draw(mesh, scene));
      });
      schedule();
    },
    textures(textures) {
      upload(textures);
      schedule();
    },
    done: () =>
      new Promise((resolve) => {
        if (tasks.length || waiting) finished.push(resolve);
        else resolve();
      })
  };
}

function* texturesOf(material: Material): Iterable<Texture> {
  for (const value of Object.values(material)) if (isImage(value)) yield value;
}

/** A texture with a picture of its own that has arrived. Those that are drawn into have none. */
export const isImage = (value: unknown): value is Texture => {
  const { isTexture, isRenderTargetTexture, image } = (value ?? {}) as Texture & { isTexture?: boolean };
  return Boolean(isTexture && !isRenderTargetTexture && image);
};
