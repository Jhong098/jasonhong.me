// The only script every visitor gets. It fetches the 3D code after the page itself has loaded.
const canvas = document.querySelector<HTMLCanvasElement>('canvas.stage');

async function start() {
  try {
    // Asked on a spare canvas: the first answer sticks to the one that is asked.
    if (!canvas || !document.createElement('canvas').getContext('webgl2')) return;
    const { mount } = await import('./index');
    await mount(canvas);
  } catch (error) {
    console.error('The 3D code could not be loaded, so the plain page stays.', error);
  } finally {
    document.documentElement.classList.remove('starting');
  }
}

if (document.readyState === 'complete') start();
else addEventListener('load', start, { once: true });
