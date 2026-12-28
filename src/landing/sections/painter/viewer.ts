// A picture at full size: it flies from the easel, a click looks closer, arrows move on.
import { clamp } from '../../math';
import type { Picture } from './pictures';
import './viewer.css';

const ZOOM = 2.6;
/** How far an arrow key moves the zoomed picture, in percent. */
const KEY_STEP = 12;
const ARROWS: Record<string, [number, number]> = {
  ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1]
};

interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

export function createViewer(pictures: Picture[], calm: boolean, boxOnEasel: (index: number) => Box | null) {
  const dialog = document.createElement('dialog');
  dialog.className = 'viewer';
  dialog.setAttribute('aria-label', 'Artwork');
  dialog.innerHTML = `
    <div class="picture"><div><img alt=""></div></div>
    <div class="viewer-bar">
      <span class="count"></span><span class="line"></span>
      <button data-do="zoom" aria-pressed="false">Zoom in</button>
      <button data-do="previous">Previous</button>
      <button data-do="next">Next</button>
      <button data-do="close">Close</button>
    </div>`;
  document.body.append(dialog);
  const find = <E extends HTMLElement>(selector: string) => dialog.querySelector<E>(selector)!;
  const image = find<HTMLImageElement>('img');
  const zoomButton = find('[data-do=zoom]');
  for (const name of ['previous', 'next']) find(`[data-do=${name}]`).hidden = pictures.length < 2;

  let index = 0;
  let zoomed = false;
  let from = { x: 50, y: 50 };

  function setZoom(next: boolean, at = from) {
    zoomed = next;
    from = { x: clamp(at.x, 0, 100), y: clamp(at.y, 0, 100) };
    image.style.transformOrigin = `${from.x}% ${from.y}%`;
    image.style.transform = zoomed ? `scale(${ZOOM})` : '';
    dialog.classList.toggle('zoomed', zoomed);
    zoomButton.setAttribute('aria-pressed', String(zoomed));
    zoomButton.textContent = zoomed ? 'Zoom out' : 'Zoom in';
  }
  const pointIn = ({ clientX, clientY }: MouseEvent) => {
    const box = image.parentElement!.getBoundingClientRect();
    return { x: ((clientX - box.left) / box.width) * 100, y: ((clientY - box.top) / box.height) * 100 };
  };

  async function show(next: number) {
    index = (next + pictures.length) % pictures.length;
    const { src, alt, line, wall } = pictures[index];
    setZoom(false, { x: 50, y: 50 });
    image.src = src;
    image.alt = alt;
    find('.count').textContent = `${index + 1} of ${pictures.length}`;
    find('.line').textContent = line;
    dialog.style.setProperty('--wall', wall);
    const start = boxOnEasel(index);
    const opening = !dialog.open;
    if (opening) dialog.showModal();
    if (!opening || !start || calm) return;
    await image.decode().catch(() => {});
    const end = image.getBoundingClientRect();
    if (!end.width) return;
    dialog.animate([{ backgroundColor: 'transparent' }, { backgroundColor: wall }], { duration: 420 });
    image.animate(
      [
        {
          transformOrigin: '0 0',
          transform: `translate(${start.x - end.x}px, ${start.y - end.y}px) scale(${start.width / end.width}, ${start.height / end.height})`
        },
        { transformOrigin: '0 0', transform: 'none' }
      ],
      { duration: 560, easing: 'cubic-bezier(.3,.8,.2,1)' }
    );
  }

  image.addEventListener('click', (event) => setZoom(!zoomed, pointIn(event)));
  image.addEventListener('pointermove', (event) => zoomed && setZoom(true, pointIn(event)));
  dialog.addEventListener('click', ({ target }) => {
    const action = (target as HTMLElement).dataset.do;
    if (action === 'zoom') setZoom(!zoomed, { x: 50, y: 50 });
    else if (action === 'previous') show(index - 1);
    else if (action === 'next') show(index + 1);
    else if (action === 'close' || target === dialog) dialog.close();
  });
  dialog.addEventListener('keydown', (event) => {
    const way = ARROWS[event.key];
    if (!way) return;
    event.preventDefault();
    if (zoomed) setZoom(true, { x: from.x + way[0] * KEY_STEP, y: from.y + way[1] * KEY_STEP });
    else if (way[0]) show(index + way[0]);
  });

  return {
    show,
    get open() {
      return dialog.open;
    },
    dispose: () => dialog.remove()
  };
}
