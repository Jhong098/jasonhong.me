// Two pictures for each stop: the place first, then the food. Apart from trips.ts so tests can
// read the text without an image loader.
import type { ImageMetadata } from 'astro';
import dotonburi from '../images/trips/dotonburi.jpg';
import eggTarts from '../images/trips/egg_tarts.jpg';
import jiufen from '../images/trips/jiufen_1.jpg';
import kaohsiung from '../images/trips/kaohsiung_1.jpg';
import kaohsiungFood from '../images/trips/food_6.jpg';
import kinkakuji from '../images/trips/kinkakuji.jpg';
import ichiran from '../images/trips/ichiran.jpg';
import miyahara from '../images/trips/miyahara.jpg';
import noodles from '../images/trips/food_4.jpg';
import okonomiyaki from '../images/trips/okonomiyaki.jpg';
import rainbowVillage from '../images/trips/rainbow_village.jpg';
import yaoyue from '../images/trips/yaoyue.jpg';
import type { StopId } from './trips';

export interface Photo {
  image: ImageMetadata;
  alt: string;
}

export const TRIP_PHOTOS: Readonly<Record<StopId, readonly [Photo, Photo]>> = {
  taipei: [
    { image: yaoyue, alt: 'Yao Yue Tea Restaurant in Taipei' },
    { image: eggTarts, alt: 'Egg tarts in Taipei' }
  ],
  jiufen: [
    { image: jiufen, alt: 'Jiufen' },
    { image: noodles, alt: 'Noodles in Jiufen' }
  ],
  kaohsiung: [
    { image: kaohsiung, alt: 'Spring Pavilion in Kaohsiung' },
    { image: kaohsiungFood, alt: 'Duck in Kaohsiung' }
  ],
  taichung: [
    { image: rainbowVillage, alt: 'Rainbow Village in Taichung' },
    { image: miyahara, alt: 'Ice cream in Taichung' }
  ],
  osaka: [
    { image: dotonburi, alt: 'Dotonbori in Osaka' },
    { image: ichiran, alt: 'Ichiran ramen in Osaka' }
  ],
  kyoto: [
    { image: kinkakuji, alt: 'Kinkaku-ji in Kyoto' },
    { image: okonomiyaki, alt: 'Okonomiyaki in Kyoto' }
  ]
};
