// How the rim of the glass bends what is behind it. Only Chromium can bend a backdrop. Safari and
// Firefox show plain frosted glass, which is also what the stylesheet has without this.
import { clamp, ease } from '../math';

const SVG = 'http://www.w3.org/2000/svg';
const ID = 'menu-lens';
/** Pixels the light is moved at the very edge. */
const BENDS = 34;

const isChromium = () => {
  const { userAgentData } = navigator as Navigator & {
    userAgentData?: { brands: { brand: string }[] };
  };
  return Boolean(userAgentData?.brands.some(({ brand }) => brand === 'Chromium'));
};

/** Each pixel says how far to look sideways (red) and up or down (green). */
function lensMap(width: number, height: number, corner: number, rim: number) {
  const canvas = document.createElement('canvas');
  Object.assign(canvas, { width, height });
  // Kept off the graphics card: reading it back from there would make the page wait
  const context = canvas.getContext('2d', { willReadFrequently: true })!;
  const image = context.createImageData(width, height);
  for (let row = 0; row < height; row++) {
    for (let column = 0; column < width; column++) {
      const x = column + 0.5 - width / 2;
      const y = row + 0.5 - height / 2;
      const pastX = Math.abs(x) - (width / 2 - corner);
      const pastY = Math.abs(y) - (height / 2 - corner);
      const inCorner = pastX > 0 && pastY > 0;
      const reach = Math.hypot(Math.max(pastX, 0), Math.max(pastY, 0));
      const inside = corner - (pastX > 0 || pastY > 0 ? reach : Math.max(pastX, pastY));
      const bend = ease(clamp(1 - inside / rim, 0, 1), 0, 1) * 127;
      const sideways = inCorner ? pastX / reach : Number(pastX > pastY);
      const upright = inCorner ? pastY / reach : Number(pastX <= pastY);
      image.data.set(
        [128 - Math.sign(x) * sideways * bend, 128 - Math.sign(y) * upright * bend, 128, 255],
        (row * width + column) * 4
      );
    }
  }
  context.putImageData(image, 0, 0);
  return canvas.toDataURL();
}

/** Bends the backdrop of `glass`, or returns null where that is not possible. */
export function createLens(glass: HTMLElement, width: number, height: number, corner: number) {
  if (!isChromium()) return null;
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('width', '0');
  svg.setAttribute('height', '0');
  svg.style.position = 'absolute';
  svg.innerHTML =
    `<filter id="${ID}" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">` +
    '<feImage x="0" y="0" preserveAspectRatio="none" result="map"/>' +
    `<feDisplacementMap in="SourceGraphic" in2="map" scale="${BENDS}" xChannelSelector="R" yChannelSelector="G"/>` +
    '</filter>';
  const map = svg.querySelector('feImage')!;
  map.setAttribute('href', lensMap(width, height, corner, 20));
  document.body.append(svg);
  glass.classList.add('lens');
  return {
    resize(nextWidth: number, nextHeight: number) {
      map.setAttribute('width', String(nextWidth));
      map.setAttribute('height', String(nextHeight));
    },
    dispose() {
      glass.classList.remove('lens');
      svg.remove();
    }
  };
}
