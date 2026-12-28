// What kind of device this is, from what it can do and never from the browser's name.
import type { QualityName } from './quality';

interface Facts {
  /** A finger is the main way to point */
  touch: boolean;
  /** CSS pixels */
  shortSide: number;
  /** Gigabytes and processor cores. Safari and Firefox do not tell the memory */
  memory?: number;
  cores?: number;
}
/** Tablets are wider. */
const PHONE = 600;
const WEAK = { memory: 2, cores: 2 };
const MODEST = { memory: 4, cores: 4 };

export interface Device {
  phone: boolean;
  touch: boolean;
  /** Where the quality starts. It only ever goes down from there */
  quality: QualityName;
}

export function judge({ touch, shortSide, memory = Infinity, cores = Infinity }: Facts): Device {
  const within = (limit: typeof WEAK) => memory <= limit.memory || cores <= limit.cores;
  return {
    touch,
    phone: touch && shortSide < PHONE,
    quality: within(WEAK) ? 'low' : touch || within(MODEST) ? 'medium' : 'high'
  };
}

export const readDevice = () =>
  judge({
    touch: matchMedia('(pointer: coarse)').matches,
    shortSide: Math.min(screen.width, screen.height),
    memory: (navigator as Navigator & { deviceMemory?: number }).deviceMemory,
    cores: navigator.hardwareConcurrency
  });
