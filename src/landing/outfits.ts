import { PALETTE, type Colour } from './palette';

/** Engineer, cat lover, painter, traveller. Also the liquid's dye channel (R, G, B, A). */
export type OutfitId = 0 | 1 | 2 | 3;

export interface Outfit {
  id: OutfitId;
  /** Its texts in src/content/landing/page.yaml */
  key: 'engineer' | 'cat' | 'painter' | 'traveller';
  /** Liquid colour, and the background of this outfit's section */
  bg: Colour;
  /** The hero name where the liquid covers it */
  nameColor: Colour;
  /** Line along the liquid's edge, and the burst when gear lands */
  edge: Colour;
  /** Text on `bg` */
  text: Colour;
  /** Avatar's shadows inside the liquid */
  shadowInk: Colour;
  /** Avatar's mid-tones inside the liquid */
  midInk: Colour;
}

const { paper, ink, white, blue, green, yellow, pink, blueShadow, greenShadow } = PALETTE;

/** Indexed by OutfitId. */
export const OUTFITS = [
  { id: 0, key: 'engineer', bg: blue, nameColor: yellow, edge: yellow, text: white, shadowInk: blueShadow, midInk: pink },
  { id: 1, key: 'cat', bg: green, nameColor: paper, edge: yellow, text: white, shadowInk: greenShadow, midInk: yellow },
  { id: 2, key: 'painter', bg: yellow, nameColor: blue, edge: pink, text: ink, shadowInk: blue, midInk: pink },
  { id: 3, key: 'traveller', bg: pink, nameColor: paper, edge: yellow, text: ink, shadowInk: blue, midInk: yellow }
] as const satisfies readonly Outfit[];
