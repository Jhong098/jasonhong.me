// A ball of yarn waits on the cat tree, tumbles down, rolls to the cat, and the cat bats it away.
// Clicking rolls it back. Drawn in the same square pixels as the room behind it.
import { PALETTE } from '../../palette';

/** Seconds. */
const TIMES = { waits: 4.3, tips: 0.35, falls: 0.5, rolls: 1.35, rollsBack: 1, watched: 0.55, bat: 2.6 };
const PAW_HITS = 0.24;
/** He strokes the cat while the ball waits, and again once it has come to rest. */
const STROKES = { from: 0.75, to: 3.7, again: 3.3 };

export type YarnPhase = 'off' | 'still' | 'wait' | 'fall' | 'set' | 'bat' | 'rest' | 'back';

export interface YarnPlaces {
  /** The floor by the cat's paw, in CSS pixels */
  paw: { x: number; y: number };
  /** Where it waits, and its radius */
  shelf: { x: number; y: number };
  radius: number;
  /** Size of one square pixel */
  cell: number;
  width: number;
  height: number;
}

const slowing = (k: number) => 1 - (1 - k) ** 2.2;

export function createYarn(calm: boolean, onBat: () => void) {
  const canvas = document.createElement('canvas');
  canvas.className = 'yarn';
  canvas.setAttribute('aria-hidden', 'true');
  canvas.width = canvas.height = 0;
  document.body.append(canvas);
  const context = canvas.getContext('2d')!;

  let phase: YarnPhase = 'off';
  let t = 0;
  let from = 0;
  let landed = 0;
  const ball = { x: 0, y: 0 };
  const go = (next: YarnPhase) => {
    phase = next;
    t = 0;
  };
  const onShelf = () => phase === 'wait' || phase === 'still';

  function move({ paw, shelf, radius, width }: YarnPlaces) {
    const floor = paw.y - radius;
    const home = paw.x + radius * 0.6;
    const away = Math.min(width * 0.2, width - home - radius - 8);
    const tip = radius * 1.7;
    const edge = shelf.x - tip;
    if (!landed || phase === 'wait') landed = edge;
    if (phase === 'wait' && t >= TIMES.waits) go('fall');

    if (onShelf()) Object.assign(ball, shelf);
    else if (phase === 'fall') {
      const falling = t - TIMES.tips;
      const rolling = falling - TIMES.falls;
      if (falling < 0) {
        ball.x = shelf.x - tip * (t / TIMES.tips) ** 2;
        ball.y = shelf.y;
      } else if (rolling < 0) {
        ball.x = edge;
        ball.y = shelf.y + (floor - shelf.y) * (falling / TIMES.falls) ** 2;
      } else {
        const k = Math.min(1, rolling / TIMES.rolls);
        const bounce =
          rolling < 0.42 ? Math.sin((rolling / 0.42) * Math.PI) * 0.22
          : rolling < 0.68 ? Math.sin(((rolling - 0.42) / 0.26) * Math.PI) * 0.07
          : 0;
        ball.x = edge + (home - edge) * slowing(k);
        ball.y = floor - bounce * Math.abs(floor - shelf.y);
        if (k >= 1) go('set');
      }
    } else {
      ball.y = floor;
      if (phase === 'back') {
        const k = Math.min(1, t / TIMES.rollsBack);
        ball.x = from + (home - from) * slowing(k);
        if (k >= 1) go('set');
      } else if (phase === 'set') {
        ball.x = home;
        if (t > TIMES.watched) {
          go('bat');
          onBat();
        }
      } else if (phase === 'bat') {
        ball.x = home + (t > PAW_HITS ? away * (1 - Math.exp(-2.6 * (t - PAW_HITS))) : 0);
        if (t > TIMES.bat) go('rest');
      }
    }
  }

  function draw({ paw, radius, cell, width, height }: YarnPlaces) {
    const columns = Math.ceil(width / cell);
    const rows = Math.ceil(height / cell);
    if (canvas.width !== columns || canvas.height !== rows) Object.assign(canvas, { width: columns, height: rows });
    canvas.style.width = `${columns * cell}px`;
    canvas.style.height = `${rows * cell}px`;
    context.clearRect(0, 0, columns, rows);
    const dot = (x: number, y: number, colour: string) => {
      context.fillStyle = colour;
      context.fillRect(x, y, 1, 1);
    };

    const onFloor = !onShelf() && !(phase === 'fall' && t < TIMES.tips + TIMES.falls);
    if (onFloor) {
      const [left, right] = [Math.min(landed, ball.x), Math.max(landed, ball.x)];
      const length = Math.abs(ball.x - landed) / radius;
      for (let i = Math.floor(left / cell); i <= Math.floor(right / cell); i++) {
        const u = Math.abs(i * cell - ball.x) / radius;
        const wave = Math.sin(u * 1.1) * Math.min(1, length / 5) * Math.min(1, u / 3) * 1.6;
        dot(i, Math.round(paw.y / cell - 1 + wave), PALETTE.yellow);
      }
    }

    const r = radius / cell;
    const [x, y] = [ball.x / cell, ball.y / cell];
    const cos = Math.cos(ball.x / radius);
    const sin = Math.sin(ball.x / radius);
    for (let j = Math.floor(y - r); j <= y + r; j++) {
      for (let i = Math.floor(x - r); i <= x + r; i++) {
        const u = (i + 0.5 - x) / r;
        const v = (j + 0.5 - y) / r;
        const distance = u * u + v * v;
        if (distance > 1) continue;
        const a = u * cos + v * sin;
        const b = v * cos - u * sin;
        // Two sets of curved threads
        const thread = ((b > 0.25 * a ? a + 0.4 * b * b : b - 0.45 * a * a) * r) / 3.2;
        const dark = distance < 0.93 && thread - Math.floor(thread) < 0.33;
        dot(i, j, dark ? PALETTE.green : PALETTE.yellow);
      }
    }
  }

  return {
    /** 0 to 1: how much he and the cat are looking at it */
    watched: 0,
    get phase() {
      return phase;
    },
    /** On the screen, in CSS pixels */
    ball,
    get rolling() {
      return !onShelf() && phase !== 'off';
    },
    get wantsStrokes() {
      return (
        phase === 'still' ||
        (phase === 'wait' && t > STROKES.from && t < STROKES.to) ||
        (phase === 'rest' && t > STROKES.again)
      );
    },
    rollBack() {
      if (calm || phase !== 'rest') return;
      from = ball.x;
      go('back');
    },
    update(dt: number, shown: boolean, places: YarnPlaces) {
      if (!shown) {
        if (phase !== 'off') canvas.width = canvas.height = 0;
        go('off');
        this.watched = 0;
        return;
      }
      t += dt;
      if (phase === 'off') go(calm ? 'still' : 'wait');
      move(places);
      draw(places);
      this.watched = calm ? 1 : Math.min(1, this.watched + dt * 2);
    },
    dispose: () => canvas.remove()
  };
}
