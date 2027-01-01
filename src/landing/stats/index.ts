// A readout for trying the page on real devices: add ?stats to its address. Only in previews and
// while developing (see astro.config.mjs), and only loaded when it is asked for. Nothing leaves
// the device unless the visitor copies it.
import type { Stage } from '../stage';
import { trackGpuMemory } from './gpu-memory';

/** Frames kept for the numbers. */
const WINDOW = 240;
/** Milliseconds between updates. */
const REFRESH = 500;
const MB = 1e6;
const SECTIONS = ['top', 'engineer', 'cat', 'painter', 'traveller', 'contact'];

const at = (sorted: number[], share: number) =>
  sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * share))];
const megabytes = (bytes: number) => Math.round(bytes / MB);

/** Works without a secure connection too, which a phone on the home network does not have. */
async function copy(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const field = document.createElement('textarea');
    field.value = text;
    document.body.append(field);
    field.select();
    const copied = document.execCommand('copy');
    field.remove();
    return copied;
  }
}

/** Call before anything is drawn. */
export function createStats(stage: Stage, signal: AbortSignal) {
  const { renderer } = stage;
  const gl = renderer.getContext() as WebGL2RenderingContext;
  const memory = trackGpuMemory(gl);
  const { info } = renderer;
  info.autoReset = false; // a frame is drawn in several goes

  let times: number[] = [];
  let longest: Record<string, number> = {};
  const last = { calls: 0, triangles: 0 };
  stage.onDrawn = (milliseconds) => {
    Object.assign(last, { calls: info.render.calls, triangles: info.render.triangles });
    info.reset();
    times.push(milliseconds);
    if (times.length > WINDOW) times.shift();
    const section = document.querySelector('.panel.on')?.id ?? SECTIONS[0];
    longest[section] = Math.max(longest[section] ?? 0, milliseconds);
  };

  const panel = document.createElement('div');
  panel.className = 'stats';
  const style = document.createElement('style');
  style.textContent = `
    .stats { position: fixed; z-index: 9; top: 8px; left: 8px; padding: 8px 10px; border-radius: 10px;
      font: 13px/1.4 ui-monospace, Menlo, Consolas, monospace; color: #fff; background: #000d; }
    .stats pre { margin: 0 0 6px; font: inherit; white-space: pre; }
    .stats button { min-width: 64px; height: 44px; margin-right: 6px; border: 1px solid #fff8;
      border-radius: 8px; font: inherit; color: inherit; background: #fff2; }`;
  const text = document.createElement('pre');
  const button = (label: string, press: (self: HTMLButtonElement) => void) => {
    const made = document.createElement('button');
    made.textContent = label;
    made.addEventListener('click', () => press(made));
    return made;
  };
  panel.append(
    text,
    button('Copy', async (self) => {
      self.textContent = (await copy(report())) ? 'Copied' : 'Failed';
      setTimeout(() => (self.textContent = 'Copy'), 1500);
    }),
    button('Restart', () => {
      times = [];
      longest = {};
      show();
    }),
    button('Hide', () => (text.hidden = !text.hidden))
  );
  document.body.append(style, panel);

  function report() {
    const sorted = [...times].sort((a, b) => a - b);
    const { buffers, textures, models, canvas, total } = memory();
    const { width, height } = gl.canvas;
    const [live] = performance.getEntriesByName('landing-live');
    const { name, samples } = stage.quality;
    return [
      stage.running ? 'drawing' : 'resting',
      `quality ${name}, edges ${samples}x`,
      `picture ${width} x ${height}`,
      `screen  ${innerWidth} x ${innerHeight} at ${+devicePixelRatio.toFixed(2)}x`,
      `avatar  after ${live ? (live.startTime / 1000).toFixed(1) : '-'} s`,
      `frame   ${sorted.length ? at(sorted, 0.5).toFixed(1) : '-'} ms median`,
      `        ${sorted.length ? at(sorted, 0.95).toFixed(1) : '-'} ms slowest 5%`,
      'longest frame, ms',
      ...SECTIONS.map((section) => `  ${section.padEnd(10)}${longest[section]?.toFixed(0) ?? '-'}`),
      `draws   ${last.calls}, ${Math.round(last.triangles / 1000)}k triangles`,
      `memory  ${megabytes(total)} MB, estimated`,
      `  screen ${megabytes(buffers + canvas)}, images ${megabytes(textures)}, models ${megabytes(models)}`
    ].join('\n');
  }
  const show = () => (text.textContent = report());
  const timer = setInterval(show, REFRESH);
  show();
  signal.addEventListener('abort', () => {
    clearInterval(timer);
    panel.remove();
    style.remove();
  });
  return { memory, last };
}

export type Stats = ReturnType<typeof createStats>;
