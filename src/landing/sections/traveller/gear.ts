// What he travels with: cap, camera, backpack, sunglasses and suitcase. Apart from the section
// itself, because one click on the first screen puts them on.
import { CapsuleGeometry, Color, Group, Mesh, MeshStandardMaterial, type MeshPhysicalMaterial } from 'three';
import { disposeTree } from '../../dispose';
import { ENDING } from '../../config/timeline';
import { clamp, ease, mix } from '../../math';
import travelUrl from '../../models/travel.glb?url';
import { floorShadow } from '../../scene/avatar';
import { popIn } from '../../scene/gear';
import type { Frame } from '../../types';
import type { CreateSection } from '../types';
import { stopIds } from './stops';
import { createStickers } from './stickers';
import { createTrolley } from './trolley';

const TRAVELLER = 3;
const SHADES = { colour: new Color('#08090c'), opacity: 0.96 };
/** On the timeline, just after he puts the brush away. */
const TAKES_HANDLE = 10.7;
const SHADOW = { size: 0.6, z: -0.12, y: 0.003 };

function backpack() {
  const material = (color: string) => new MeshStandardMaterial({ color, roughness: 0.85 });
  const bag = new Mesh(new CapsuleGeometry(0.115, 0.17, 8, 24), material('#2F5D50'));
  bag.position.set(0, -0.1, -0.21);
  bag.scale.set(1.15, 1, 0.62);
  const pocket = new Mesh(new CapsuleGeometry(0.07, 0.09, 6, 20), material('#24443b'));
  pocket.position.set(0, -0.17, -0.275);
  pocket.scale.set(1.2, 0.8, 0.5);
  return new Group().add(bag, pocket);
}

export const create: CreateSection = async ({ avatar, gear, load }) => {
  const { scene: model } = await load(travelUrl);
  const trolley = createTrolley(avatar, model);
  trolley.holder.add(...createStickers(stopIds()));
  gear.suitcase = trolley;

  const cap = popIn(gear.hang('Head', model.getObjectByName('cap')!));
  gear.add(TRAVELLER, 0, (amount) => {
    cap(amount);
    // His hair goes in just before the cap is down
    avatar.tuck.value = clamp(amount * 1.6 - 0.1, 0, 1);
  });
  gear.add(TRAVELLER, 1, popIn(gear.hang('Spine', model.getObjectByName('cam')!)));
  gear.add(TRAVELLER, 2, popIn(gear.hang('Spine', backpack())));

  const lens = avatar.lenses.material as MeshStandardMaterial & Partial<MeshPhysicalMaterial>;
  const clear = { colour: lens.color.clone(), opacity: lens.opacity, transmission: lens.transmission ?? 0 };
  gear.add(TRAVELLER, 1, (amount) => {
    const dark = clamp(amount, 0, 1);
    lens.color.copy(clear.colour).lerp(SHADES.colour, dark);
    lens.opacity = mix(clear.opacity, SHADES.opacity, dark);
    if (clear.transmission) lens.transmission = clear.transmission * (1 - dark);
  });

  let size = 0;
  gear.add(TRAVELLER, 3, (amount) => (size = amount));
  const shadow = floorShadow();
  const root = new Group();
  root.add(trolley.root, shadow);

  return {
    root,
    update({ dt, now, snap, calm, time, story }: Frame) {
      const shown = story.hero ? 0 : size;
      trolley.update(calm ? 0 : dt, snap, {
        size: shown,
        rolling: story.pose === 'walk',
        pace: story.pace,
        holds: time > TAKES_HANDLE ? 1 - ease(time, ENDING.letsGo.from, ENDING.letsGo.to) : 0,
        parked: ease(time, ENDING.parks.from, ENDING.parks.to),
        now
      });
      shadow.visible = trolley.root.visible;
      shadow.position.set(trolley.root.position.x, SHADOW.y, trolley.root.position.z + SHADOW.z);
      shadow.scale.setScalar(SHADOW.size * clamp(shown, 0.001, 1));
    },
    inspect: () => ({ suitcase: trolley.root.visible, leaning: trolley.leaning, tucked: avatar.tuck.value }),
    dispose() {
      gear.suitcase = null;
      disposeTree(root);
    }
  };
};
