// Where the luggage tags hang on the handle, worked out from how many there are.
export interface Place {
  /** Metres to the side of the handle's middle, below it, and in front of it */
  across: number;
  below: number;
  front: number;
  /** How far inwards its strap sits on the handle, which is narrower than the tags together */
  inwards: number;
  /** Short straps hang in front of the long ones */
  short: boolean;
  /** The long ones turn round first, behind the others: 0, then 1... */
  turn: number;
}

const SHORT = { below: 0.066, front: 0.05 };
const LONG = { below: 0.306, front: 0.034 };
const APART = 0.176;
/** Share of the way to the handle's middle */
const INWARDS = { short: 0.41, shortOfThree: 0.55, long: 0.72 };

/** The first half on short straps, next to each other, and the rest below them. */
export function placesFor(count: number): Place[] {
  const shorts = Math.ceil(count / 2);
  return Array.from({ length: count }, (_, i) => {
    const short = i < shorts;
    const row = short ? shorts : count - shorts;
    const column = short ? i : i - shorts;
    const across = (column - (row - 1) / 2) * APART;
    const share = !short ? INWARDS.long : row > 2 ? INWARDS.shortOfThree : INWARDS.short;
    return {
      across,
      ...(short ? SHORT : LONG),
      inwards: -across * share,
      short,
      turn: short ? count - shorts + i : i - shorts
    };
  });
}
