// The feather on a string and the clockwork mouse: how they move and how they are drawn.
// Same coordinates as room.ts.
import { clamp } from '../../math';
import { LAMP, LIT, SOLID, tone, type Pen } from './pen';

export type Toy = 'feather' | 'mouse';

const HOOK = { x: 1206, y: 84 };
const STRING = 216;
const GRAVITY = 1500;
const DRAG = 0.75;
const TOP_SPEED = 640;
const PUSH = 620;
const FLOOR = 858;
const MOUSE = { from: 930, to: 1380, speed: 330, runs: 3.4, still: [960, 1200] } as const;
/** How close a click has to be. */
const HIT = { feather: 48, mouse: { x: 62, y: 44 } };

export function createToys(calm: boolean) {
  const feather = { x: HOOK.x, y: HOOK.y + STRING, vx: 0, vy: 0 };
  const mouse = { x: 1200, way: -1, wound: 0, key: 0 };
  let t = 0;
  let resting = false;

  function swing(dt: number) {
    feather.vy += GRAVITY * dt;
    const drag = Math.exp(-DRAG * dt);
    feather.vx *= drag;
    feather.vy *= drag;
    const speed = Math.hypot(feather.vx, feather.vy);
    if (speed > TOP_SPEED) {
      feather.vx *= TOP_SPEED / speed;
      feather.vy *= TOP_SPEED / speed;
    }
    feather.x += feather.vx * dt;
    feather.y += feather.vy * dt;
    if (feather.y < HOOK.y + 40) {
      feather.y = HOOK.y + 40;
      feather.vy = Math.abs(feather.vy) * 0.3;
    }
    // The string stops it from going further
    const [dx, dy] = [feather.x - HOOK.x, feather.y - HOOK.y];
    const length = Math.hypot(dx, dy) || 1;
    if (length > STRING) {
      const [nx, ny] = [dx / length, dy / length];
      feather.x = HOOK.x + nx * STRING;
      feather.y = HOOK.y + ny * STRING;
      const outwards = feather.vx * nx + feather.vy * ny;
      if (outwards > 0) {
        feather.vx -= outwards * nx;
        feather.vy -= outwards * ny;
      }
    }
  }

  function run(dt: number) {
    if (mouse.wound <= 0) return;
    mouse.wound -= dt;
    const distance = Math.min(1, mouse.wound * 1.4) * MOUSE.speed * dt;
    mouse.x += mouse.way * distance;
    mouse.key += distance * 0.05;
    if (mouse.x < MOUSE.from) mouse.way = 1;
    if (mouse.x > MOUSE.to) mouse.way = -1;
  }

  function drawFeather({ context, oval }: Pen) {
    context.strokeStyle = LIT;
    context.lineWidth = 3.5;
    context.beginPath();
    context.moveTo(HOOK.x, HOOK.y - 6);
    const slack = Math.max(0, STRING - Math.hypot(feather.x - HOOK.x, feather.y - HOOK.y));
    context.quadraticCurveTo(
      (HOOK.x + feather.x) / 2, (HOOK.y + feather.y) / 2 + slack * 0.6, feather.x, feather.y
    );
    context.stroke();
    context.save();
    context.translate(feather.x, feather.y);
    context.rotate(clamp((-(feather.x - HOOK.x) / STRING) * 0.9 + feather.vx * 0.0006, -1.2, 1.2));
    for (const [angle, colour] of [[-0.45, LIT], [0.45, tone(0.45)], [0, LAMP]] as const) {
      context.save();
      context.rotate(angle);
      context.fillStyle = colour;
      context.beginPath();
      context.moveTo(0, 0);
      context.quadraticCurveTo(-18, 28, 0, 60);
      context.quadraticCurveTo(18, 28, 0, 0);
      context.fill();
      context.restore();
    }
    oval(0, 0, 8, 8, LIT);
    context.restore();
  }

  function drawMouse({ context, box, line, oval }: Pen) {
    context.save();
    context.translate(mouse.x, FLOOR - 6);
    context.scale(mouse.way, 1);
    if (mouse.wound > 0) context.rotate(Math.sin(t * 40) * 0.03);
    context.strokeStyle = LIT;
    context.lineWidth = 4;
    context.beginPath();
    context.moveTo(-34, -10);
    context.bezierCurveTo(-60, -4, -58, -30, -80, -18);
    context.stroke();
    // The key turns as it runs
    line([[-6, -32], [-6, -46]], 5, LAMP);
    const wing = Math.abs(Math.cos(mouse.key)) * 14 + 3;
    for (const side of [-0.6, 0.6]) oval(-6 + wing * side, -52, wing * 0.6, 7, null, 5, LAMP);
    context.beginPath();
    context.moveTo(-38, 0);
    context.quadraticCurveTo(-40, -38, -2, -38);
    context.quadraticCurveTo(26, -36, 44, -4);
    context.quadraticCurveTo(44, 0, 38, 0);
    context.closePath();
    context.fillStyle = LIT;
    context.fill();
    box(-34, -9, 68, 9, tone(0.45));
    oval(8, -27, 8, 8, SOLID);
    oval(27, -15, 3.5, 3.5, SOLID);
    for (const x of [-20, 18]) oval(x, 1, 8, 8, SOLID, 3.5);
    context.restore();
  }

  return {
    draw(pen: Pen) {
      drawFeather(pen);
      drawMouse(pen);
    },
    /** Returns true while a toy moves, so the picture is redrawn only then. */
    update(dt: number) {
      if (calm || resting) return false;
      t += dt;
      swing(dt / 2);
      swing(dt / 2);
      run(dt);
      const hanging = Math.hypot(feather.vx, feather.vy) < 30 && Math.abs(feather.x - HOOK.x) < 2;
      resting = mouse.wound <= 0 && hanging;
      return true;
    },
    play(toy: Toy) {
      resting = false;
      if (toy === 'feather') {
        if (!calm) feather.vx += feather.x > HOOK.x ? -PUSH : PUSH;
      } else if (calm) {
        mouse.way *= -1;
        mouse.x = mouse.x > 1100 ? MOUSE.still[0] : MOUSE.still[1];
      } else mouse.wound = MOUSE.runs;
    },
    at(x: number, y: number): Toy | null {
      if (Math.hypot(x - feather.x, y - feather.y - 26) < HIT.feather) return 'feather';
      const onMouse = Math.abs(x - mouse.x) < HIT.mouse.x && Math.abs(y - FLOOR + 28) < HIT.mouse.y;
      return onMouse ? 'mouse' : null;
    },
    /** The middle of each toy. */
    places: () => ({ feather: [feather.x, feather.y + 26], mouse: [mouse.x, FLOOR - 26] }) as const
  };
}
