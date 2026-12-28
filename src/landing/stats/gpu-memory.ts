// Counts what the page keeps on the graphics card, by listening to the calls that ask for it. An
// estimate: drivers may round up, and what the browser itself uses is not included.

const BYTES: Record<number, number> = {
  0x8058: 4, // RGBA8
  0x8c43: 4, // SRGB8_ALPHA8
  0x1908: 4, // RGBA
  0x1907: 4, // RGB, stored with four
  0x8051: 4, // RGB8, the same
  0x8229: 1, // R8
  0x822b: 2, // RG8
  0x822d: 2, // R16F
  0x822f: 4, // RG16F
  0x881a: 8, // RGBA16F
  0x8814: 16, // RGBA32F
  0x822e: 4, // R32F
  0x8c3a: 4, // R11F_G11F_B10F
  0x8c3d: 4, // RGB9_E5
  0x81a5: 2, // DEPTH_COMPONENT16
  0x81a6: 4, // DEPTH_COMPONENT24
  0x8cac: 4, // DEPTH_COMPONENT32F
  0x88f0: 4 // DEPTH24_STENCIL8
};
const bytesOf = (format: number) => BYTES[format] ?? 4;
const MIPMAPS = 4 / 3;

type Kind = 'buffers' | 'textures' | 'models';
type Held = { kind: Kind; bytes: number };

export interface GpuMemory {
  /** What is drawn into: grows with the screen */
  buffers: number;
  textures: number;
  models: number;
  /** The canvas itself: the picture on show and the next one */
  canvas: number;
  total: number;
}

/** Call before anything is drawn. */
export function trackGpuMemory(gl: WebGL2RenderingContext) {
  const held = new Map<object, Held>();
  const levels = new Map<object, Map<string, number>>();
  const add = (object: object | null, kind: Kind, bytes: number) => object && held.set(object, { kind, bytes });

  const wrap = <K extends keyof WebGL2RenderingContext>(name: K, after: (args: any[]) => void) => {
    const original = gl[name] as (...args: any[]) => unknown;
    (gl as any)[name] = function (...args: any[]) {
      const result = original.apply(gl, args);
      after(args);
      return result;
    };
  };
  const isCube = (target: number) => target === gl.TEXTURE_CUBE_MAP || (target >= 0x8515 && target <= 0x851a);
  const bound = (target: number) =>
    gl.getParameter(isCube(target) ? gl.TEXTURE_BINDING_CUBE_MAP : gl.TEXTURE_BINDING_2D) as WebGLTexture | null;
  /** Textures without a picture of their own are drawn into. */
  const setLevel = (target: number, level: number, bytes: number, drawnInto: boolean) => {
    const texture = bound(target);
    if (!texture) return;
    const all = levels.get(texture) ?? new Map<string, number>();
    levels.set(texture, all.set(`${isCube(target) ? target : 0} ${level}`, bytes));
    add(texture, drawnInto ? 'buffers' : 'textures', [...all.values()].reduce((sum, one) => sum + one, 0));
  };

  wrap('texStorage2D', ([target, count, format, width, height]) => {
    let bytes = 0;
    for (let i = 0; i < count; i++) {
      bytes += Math.max(1, width >> i) * Math.max(1, height >> i) * bytesOf(format);
    }
    add(bound(target), 'textures', bytes * (isCube(target) ? 6 : 1));
  });
  wrap('texImage2D', (args) => {
    const [target, level, format] = args;
    if (args.length > 6) return setLevel(target, level, args[3] * args[4] * bytesOf(format), args[8] === null);
    const { width, height } = args[5];
    setLevel(target, level, width * height * bytesOf(format), false);
  });
  wrap('generateMipmap', ([target]) => {
    const texture = bound(target);
    const only = texture && levels.get(texture);
    if (only?.size === 1) add(texture, held.get(texture!)!.kind, [...only.values()][0] * MIPMAPS);
  });
  const renderbuffer = () => gl.getParameter(gl.RENDERBUFFER_BINDING) as WebGLRenderbuffer | null;
  wrap('renderbufferStorage', ([, format, width, height]) =>
    add(renderbuffer(), 'buffers', width * height * bytesOf(format))
  );
  wrap('renderbufferStorageMultisample', ([, samples, format, width, height]) =>
    add(renderbuffer(), 'buffers', Math.max(1, samples) * width * height * bytesOf(format))
  );
  wrap('bufferData', ([target, data]) => {
    const binding = target === gl.ELEMENT_ARRAY_BUFFER ? gl.ELEMENT_ARRAY_BUFFER_BINDING : gl.ARRAY_BUFFER_BINDING;
    if (target !== gl.ELEMENT_ARRAY_BUFFER && target !== gl.ARRAY_BUFFER) return;
    add(gl.getParameter(binding), 'models', typeof data === 'number' ? data : (data?.byteLength ?? 0));
  });
  const forget = ([object]: any[]) => {
    held.delete(object);
    levels.delete(object);
  };
  wrap('deleteTexture', forget);
  wrap('deleteRenderbuffer', forget);
  wrap('deleteBuffer', forget);

  return (): GpuMemory => {
    const sum = { buffers: 0, textures: 0, models: 0 };
    for (const { kind, bytes } of held.values()) sum[kind] += bytes;
    const { width, height } = gl.canvas;
    const canvas = width * height * (2 * 4 + (gl.getContextAttributes()?.depth ? 4 : 0));
    return { ...sum, canvas, total: sum.buffers + sum.textures + sum.models + canvas };
  };
}
