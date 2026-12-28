// Letters that fly from the keyboard to the caret while he types.
const GLYPHS = '▯▮|/\\<>{}[]=+*#01';
const COLOURS = ['#FFCB3D', '#8ff0c4', '#ff8f9a', '#fff'];
/** Seconds in the air */
const FLIGHT = 0.5;
const SHARPEST = 2;

export const randomGlyph = () => GLYPHS[Math.floor(Math.random() * GLYPHS.length)];

export function createFlyingLetters() {
  const canvas = document.createElement('canvas');
  canvas.className = 'letters';
  canvas.setAttribute('aria-hidden', 'true');
  canvas.width = canvas.height = 0;
  document.body.append(canvas);
  const context = canvas.getContext('2d')!;
  type Point = { x: number; y: number };
  const flying: { from: Point; to: Point; age: number; glyph: string; colour: string; arc: number }[] = [];

  return {
    get busy() {
      return flying.length > 0;
    },
    add(keys: Point & { width: number }, to: Point) {
      flying.push({
        from: { x: keys.x + (Math.random() - 0.5) * keys.width, y: keys.y },
        to,
        age: 0,
        glyph: randomGlyph(),
        colour: COLOURS[Math.floor(Math.random() * COLOURS.length)],
        arc: 60 + Math.random() * 110
      });
    },
    update(dt: number) {
      if (!flying.length) {
        if (canvas.width) canvas.width = canvas.height = 0; // gives the memory back
        return;
      }
      const ratio = Math.min(devicePixelRatio, SHARPEST);
      const [width, height] = [Math.round(innerWidth * ratio), Math.round(innerHeight * ratio)];
      if (canvas.width !== width || canvas.height !== height) Object.assign(canvas, { width, height });
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      context.clearRect(0, 0, innerWidth, innerHeight);
      context.font = '700 18px "JetBrains Mono", monospace';
      context.textAlign = 'center';
      context.textBaseline = 'middle';
      for (let i = flying.length; i--; ) {
        const letter = flying[i];
        const { from, to } = letter;
        letter.age += dt / FLIGHT;
        if (letter.age >= 1) {
          flying.splice(i, 1);
          continue;
        }
        const t = letter.age * letter.age * (3 - 2 * letter.age);
        if (letter.age % 0.16 >= 0.08) letter.glyph = randomGlyph();
        context.globalAlpha =
          Math.min(1, letter.age * 6) * (1 - Math.max(0, letter.age - 0.85) / 0.15);
        context.fillStyle = letter.colour;
        context.fillText(
          letter.glyph,
          from.x + (to.x - from.x) * t,
          from.y + (to.y - from.y) * t - Math.sin(t * Math.PI) * letter.arc
        );
      }
    },
    dispose: () => canvas.remove()
  };
}
