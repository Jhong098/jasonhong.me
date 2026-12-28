// For the browser tests only. Left out of the site unless PUBLIC_LANDING_HOOKS is set.
import { Quaternion, Vector3, type PerspectiveCamera } from 'three';
import type { createPage } from './page';
import { bytesPerPixel } from './quality';
import type { Avatar } from './scene/avatar';
import type { Stage } from './stage';
import type { StoryState } from './types';

interface Parts {
  avatar: Avatar;
  camera: PerspectiveCamera;
  draw(dt: number, goal: number, snap: boolean): StoryState;
  page: ReturnType<typeof createPage>;
  stage: Stage;
  time(): number;
}

export function installHooks({ avatar, camera, draw, page, stage, time }: Parts) {
  const turned = new Quaternion();
  const { renderer } = stage;
  const hooks = {
    time,
    /** Goes to a position and settles there. */
    at(position: number) {
      page.jump(position);
      return draw(0, position, true);
    },
    jump: page.jump,
    camera: () => [...camera.position, ...camera.getWorldDirection(new Vector3())],
    /** Degrees the head has turned from straight ahead. */
    headTurn: () => (avatar.head.getWorldQuaternion(turned).angleTo(new Quaternion()) * 180) / Math.PI,
    /** The same, sideways only: below zero is the visitor's left. */
    headSideways: () => {
      const forward = new Vector3(0, 0, 1).applyQuaternion(avatar.head.getWorldQuaternion(turned));
      return (Math.atan2(forward.x, forward.z) * 180) / Math.PI;
    },
    quality: () => stage.quality.name,
    pictureBytes: () =>
      renderer.domElement.width *
      renderer.domElement.height *
      bytesPerPixel(stage.quality.samples),
    frames: () => renderer.info.render.frame,
    memory: () => ({ ...renderer.info.memory }),
    loseContext: () => renderer.forceContextLoss()
  };
  Object.assign(window, { __landing: hooks });
  return hooks;
}

export type LandingHooks = ReturnType<typeof installHooks>;
