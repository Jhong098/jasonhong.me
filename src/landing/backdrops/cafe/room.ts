// What stands in the cafe. Coordinates are a flat 1440 x 900 drawing; index.ts places it in 3D.
import { LAMP, LIT, SOLID, tone, type Pen, type Point } from './pen';

const LAMPS: readonly Point[] = [[456, 150], [704, 172], [952, 128]];
const WINDOW = [856, 160, 320, 276] as const;

function lamplight({ context }: Pen) {
  context.globalCompositeOperation = 'lighter';
  for (const [x, y] of LAMPS) {
    const light = context.createRadialGradient(x, y + 16, 10, x, y + 60, 270);
    light.addColorStop(0, 'rgba(255,0,0,.44)');
    light.addColorStop(0.45, 'rgba(255,0,0,.16)');
    light.addColorStop(1, 'rgba(255,0,0,0)');
    context.fillStyle = light;
    context.beginPath();
    context.moveTo(x - 44, y + 12);
    context.lineTo(x - 250, y + 360);
    context.lineTo(x + 250, y + 360);
    context.lineTo(x + 44, y + 12);
    context.fill();
  }
  context.globalCompositeOperation = 'source-over';
}

/** The same Seattle outside. */
function cityWindow(pen: Pen) {
  const { context, box, line, shape } = pen;
  const [left, top, width, height] = WINDOW;
  box(left, top, width, height, '#000');
  context.save();
  context.beginPath();
  context.rect(left, top, width, height);
  context.clip();
  const sky = context.createLinearGradient(0, 160, 0, 400);
  sky.addColorStop(0, tone(0.03, 0));
  sky.addColorStop(1, tone(0.34, 0));
  context.fillStyle = sky;
  context.fillRect(left, top, width, height);
  // Mount Rainier
  shape([[846, 372], [930, 262], [948, 250], [966, 262], [1060, 372]], tone(0.2, 0));
  shape(
    [
      [930, 262], [948, 250], [966, 262], [984, 284], [966, 298], [956, 284],
      [944, 304], [930, 286], [912, 300], [914, 284]
    ],
    LIT
  );
  shape([[948, 250], [966, 262], [984, 284], [966, 298], [958, 284]], tone(0.42, 0));
  // Space Needle
  line([[1106, 196], [1106, 232]], 5);
  shape([[1068, 246], [1090, 232], [1122, 232], [1144, 246], [1128, 254], [1084, 254]], LIT);
  box(1074, 243, 64, 5, LAMP);
  line([[1099, 254], [1103, 320], [1094, 440]], 5);
  line([[1113, 254], [1109, 320], [1118, 440]], 5);
  const buildings = [
    [856, 322, 42, 1], [892, 356, 46, 4], [934, 330, 40, 2], [970, 372, 50, 7],
    [1034, 340, 38, 3], [1066, 384, 34, 5], [1124, 352, 30, 8], [1148, 312, 34, 6]
  ];
  for (const [x, y, w, seed] of buildings) {
    box(x, y, w, 130, SOLID);
    box(x, y, w, 5, LIT);
    box(x + w - 9, y + 5, 9, 125, tone(0.42));
    for (let row = 0; row < 8; row++) {
      for (let i = 0; i < 3; i++) {
        if ((i * 5 + row * 3 + seed * 7) % 4 === 0) {
          box(x + 5 + i * 9, y + 14 + row * 13, 5, 5, (i + row + seed) % 3 ? LIT : LAMP);
        }
      }
    }
  }
  context.restore();
  box(left, top, width, height, null, 9);
  line([[1016, 160], [1016, 436]], 5);
  box(836, 434, 360, 18, LIT);
  box(836, 452, 360, 8, SOLID);
}

function shelf({ context, box, line, shape }: Pen) {
  box(596, 330, 212, 9, LIT);
  box(596, 339, 212, 9, SOLID);
  line([[626, 348], [626, 366]], 5);
  line([[778, 348], [778, 366]], 5);
  const books = [[611, 17, 60, SOLID], [631, 19, 48, tone(0.75)], [653, 15, 66, SOLID], [671, 18, 54, LAMP]] as const;
  for (const [x, width, height, fill] of books) {
    box(x, 330 - height, width, height, fill, fill === LAMP ? 0 : 4);
  }
  // Plant
  for (const angle of [-1.15, -0.65, -0.2, 0.25, 0.7, 1.15]) {
    const [side, tip] = [Math.sin(angle), 292 - Math.cos(angle) * 52];
    context.beginPath();
    context.moveTo(752, 298);
    context.quadraticCurveTo(752 + side * 6, tip + 18, 752 + side * 48, tip);
    context.quadraticCurveTo(752 + side * 44, tip + 36, 752, 298);
    context.fillStyle = angle > 0 ? tone(0.36) : SOLID;
    context.fill();
    context.strokeStyle = LIT;
    context.lineWidth = 3.5;
    context.stroke();
  }
  shape([[730, 296], [774, 296], [767, 330], [737, 330]], LIT);
  shape([[757, 300], [773, 300], [766, 330], [757, 330]], tone(0.4));
}

export function drawWall(pen: Pen) {
  const { context, box, line } = pen;
  lamplight(pen);
  cityWindow(pen);
  shelf(pen);
  for (const [x, y] of LAMPS) {
    line([[x, -900], [x, y - 26]], 4);
    context.fillStyle = LAMP;
    context.beginPath();
    context.moveTo(x - 46, y + 12);
    context.quadraticCurveTo(x - 42, y - 28, x, y - 28);
    context.quadraticCurveTo(x + 42, y - 28, x + 46, y + 12);
    context.closePath();
    context.fill();
    box(x - 13, y + 12, 26, 9, LIT);
  }
}

function table({ context, box, line, oval, shape }: Pen) {
  box(100, 560, 11, 196, LIT);
  box(107, 572, 4, 184, tone(0.4));
  oval(105, 758, 54, 10, SOLID, 4.5);
  oval(105, 562, 100, 18, SOLID);
  oval(105, 556, 100, 17, tone(0.3), 4.5);
  // Coffee
  oval(70, 556, 34, 6, LIT);
  shape([[48, 512], [92, 512], [88, 538], [78, 550], [62, 550], [52, 538]], LIT);
  shape([[76, 514], [92, 514], [88, 538], [78, 550], [74, 550]], tone(0.45));
  context.strokeStyle = LIT;
  context.lineWidth = 5;
  context.beginPath();
  context.arc(94, 527, 9, -1.4, 1.7);
  context.stroke();
  oval(70, 512, 18, 3.5, SOLID);
  for (const x of [60, 79]) {
    line([[x, 500], [x - 5, 488], [x + 3, 476], [x - 3, 462]], 3.5, tone(0.62, 0));
  }
  // Cake
  shape([[124, 552], [124, 528], [168, 518], [168, 552]], LAMP);
  box(124, 536, 44, 7, LIT);
  box(145, 508, 10, 10, LIT);
}

function scratchingTree({ box, line, oval }: Pen) {
  box(1224, 726, 196, 24, SOLID);
  box(1224, 722, 196, 7, LIT);
  box(1303, 342, 36, 384, SOLID);
  for (let y = 350; y < 722; y += 13) box(1303, y, 36, 6, LIT);
  box(1327, 342, 12, 384, 'rgba(0,0,255,.55)');
  for (const [x, y, width] of [[1236, 536, 168], [1228, 334, 184]]) {
    box(x, y, width, 20, SOLID);
    box(x, y, width, 8, LIT);
    box(x + width - 40, y + 8, 40, 12, tone(0.4));
  }
  line([[1390, 354], [1390, 404]], 3.5);
  oval(1390, 416, 12, 12, LAMP);
}

function openBox({ box, oval, shape }: Pen) {
  shape([[908, 662], [930, 640], [1072, 640], [1092, 662]], SOLID, 4);
  box(908, 662, 184, 98, SOLID);
  box(1046, 662, 46, 98, tone(0.34));
  box(908, 662, 184, 98, null, 4.5);
  for (const side of [-1, 1]) {
    shape(
      [[1000 + side * 92, 662], [1000 + side * 128, 690], [1000 + side * 122, 714], [1000 + side * 92, 684]],
      side > 0 ? tone(0.34) : SOLID,
      4
    );
  }
  oval(972, 720, 8, 7, LIT);
  for (const [x, y] of [[-13, -9], [-5, -16], [5, -16], [13, -9]]) oval(972 + x, 720 + y, 3.8, 3.8, LIT);
}

/** `tall`: on a phone he sits in front of the box, so it is left out. */
export function drawFurniture(pen: Pen, tall: boolean) {
  table(pen);
  scratchingTree(pen);
  if (!tall) openBox(pen);
  pen.line([[1206, -900], [1206, 84]], 3.5); // the feather's string, up to the ceiling
}

/** One tile of the floor, 512 pixels square. */
export function drawFloor({ box }: Pen) {
  box(0, 0, 512, 512, tone(0, 0.75));
  box(0, 0, 512, 14, tone(0.4, 0.75));
  box(0, 0, 14, 512, tone(0.4, 0.75));
}

export function drawRug({ oval }: Pen) {
  const rings: [number, string][] = [
    [254, LIT], [246, tone(0.36)], [212, LIT], [204, SOLID], [98, LIT], [90, tone(0.2)]
  ];
  for (const [radius, fill] of rings) oval(256, 256, radius, radius, fill);
}
