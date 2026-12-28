// The only script every visitor gets. It fetches the 3D code after the page itself has loaded.
import { createIntro } from './intro';

const canvas = document.querySelector<HTMLCanvasElement>('canvas.stage');

// Nothing to greet with where there is no 3D
const intro = createIntro();
if (intro && !hasWebGL()) intro.end();

/** Asked on a spare canvas: the first answer sticks to the one that is asked. */
function hasWebGL() {
  return Boolean(document.createElement('canvas').getContext('webgl2'));
}

async function start() {
  try {
    if (!canvas || !hasWebGL()) return;
    const { mount } = await import('./index');
    if ((await mount(canvas, intro)) === 'static') intro?.end();
  } catch (error) {
    intro?.end();
    console.error('The 3D code could not be loaded, so the plain page stays.', error);
  } finally {
    document.documentElement.classList.remove('starting');
  }
}

if (document.readyState === 'complete') start();
else addEventListener('load', start, { once: true });
