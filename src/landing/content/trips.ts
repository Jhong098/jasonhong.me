// Stops in the passport, in the order they were visited. The full story is one blog post.

export const TRIP_POST = '/blog/asia-trip-19';
export const TRIP_YEAR = 2019;

export type StampShape = 'circle' | 'oval' | 'rect' | 'hex' | 'octagon' | 'diamond';

export type StopId = 'taipei' | 'jiufen' | 'kaohsiung' | 'taichung' | 'osaka' | 'kyoto';

export interface Stop {
  /** Also names its pictures in trip-photos.ts */
  id: StopId;
  city: string;
  /** The city's own name. New characters must be added to NATIVE_NAMES in astro.config.mjs */
  native: string;
  country: string;
  /** Day of the trip. The post has a heading "Day N - City" that the link points to */
  day: number;
  stamp: { shape: StampShape; ink: string; /** degrees */ tilt: number };
}

export const STOPS: readonly Stop[] = [
  {
    id: 'taipei',
    city: 'Taipei',
    native: '台北',
    country: 'Taiwan',
    day: 1,
    stamp: { shape: 'circle', ink: '#1E3CAA', tilt: -11 }
  },
  {
    id: 'jiufen',
    city: 'Jiufen',
    native: '九份',
    country: 'Taiwan',
    day: 4,
    stamp: { shape: 'hex', ink: '#17694A', tilt: 8 }
  },
  {
    id: 'kaohsiung',
    city: 'Kaohsiung',
    native: '高雄',
    country: 'Taiwan',
    day: 5,
    stamp: { shape: 'rect', ink: '#8A2BA8', tilt: -6 }
  },
  {
    id: 'taichung',
    city: 'Taichung',
    native: '台中',
    country: 'Taiwan',
    day: 9,
    stamp: { shape: 'oval', ink: '#C2410C', tilt: 10 }
  },
  {
    id: 'osaka',
    city: 'Osaka',
    native: '大阪',
    country: 'Japan',
    day: 12,
    stamp: { shape: 'diamond', ink: '#C81E3A', tilt: -8 }
  },
  {
    id: 'kyoto',
    city: 'Kyoto',
    native: '京都',
    country: 'Japan',
    day: 16,
    stamp: { shape: 'octagon', ink: '#1C1A17', tilt: 7 }
  }
];

/** Address of a stop's first day in the blog post. */
export const stopLink = ({ day, city }: Stop) => `${TRIP_POST}#day-${day}---${city.toLowerCase()}`;
