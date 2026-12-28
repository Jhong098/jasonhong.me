// For the browser tests only. Left out of the site unless PUBLIC_LANDING_HOOKS is set.
import { Quaternion, Vector3, type PerspectiveCamera } from 'three';
import type { Menu } from './menu';
import type { createPage } from './page';
import { bytesPerPixel } from './quality';
import type { Compositor } from './render/compositor';
import type { Preparer } from './render/prepare';
import type { Avatar } from './scene/avatar';
import type { SectionName, Sections } from './sections';
import type { Stage } from './stage';
import type { Stats } from './stats';
import type { Frame } from './types';

interface Parts {
  prepare: Preparer;
  avatar: Avatar;
  camera: PerspectiveCamera;
  compositor: Compositor;
  cursor: Frame['cursor'];
  draw(dt: number, goal: number, snap: boolean): Frame;
  menu: Menu | null;
  page: ReturnType<typeof createPage>;
  stage: Stage;
  stats: Stats | null;
  sections: Sections;
  time(): number;
  wave: { raised(): number } | null;
}

export function installHooks({
  avatar, camera, compositor, cursor, draw, menu, page, prepare, sections, stage, stats, time, wave
}: Parts) {
  const turned = new Quaternion();
  const { renderer } = stage;
  const { render } = renderer;
  const hooks = {
    time,
    /** Sections that have loaded. `loadAll` does not wait until they are needed. */
    loaded: () => [...sections.ready.keys()],
    loadAll: sections.loadAll,
    /** Resolves once everything that has loaded is on the graphics card. */
    prepared: prepare.done,
    /** How far his hand is up in the greeting, 0 to 1. */
    raised: () => wave?.raised() ?? 0,
    /** The right hand and the head: where they are and how they are turned. */
    posture: () =>
      [avatar.arms.right.hand, avatar.head].flatMap((bone) => [
        ...bone.getWorldPosition(new Vector3()),
        ...bone.getWorldQuaternion(new Quaternion())
      ]),
    wake: stage.wake,
    /** False while the page rests and nothing is drawn. */
    running: () => stage.running,
    /** With ?stats: graphics memory by kind, and the last frame's draw calls and triangles. */
    gpu: () => stats && { ...stats.memory(), ...stats.last },
    inspect: (section: SectionName) => sections.ready.get(section)?.inspect?.(),
    /**
     * Plays the page for some seconds, drawing only the last frame: drawing here is slow. `goal`:
     * where the visitor has scrolled to.
     */
    play(seconds: number, goal = time()) {
      hooks.render(false);
      for (let t = 0; t < seconds; t += 0.033) draw(0.033, goal, false);
      hooks.render(true);
      draw(0, time(), false);
    },
    /** Everything still moves, but nothing is drawn. */
    render(on: boolean) {
      renderer.render = on ? render : () => {};
    },
    /** Goes to a position and settles there. */
    at(position: number) {
      page.jump(position);
      const { story, outfit, goal } = draw(0, position, true);
      return { ...story, outfit, goal };
    },
    /** Plays `count` steps while the cursor moves along a line, in shares of the screen. */
    stroke(from: [number, number], to: [number, number], count: number) {
      for (let i = 0; i <= count; i++) {
        cursor.x = (from[0] + ((to[0] - from[0]) * i) / count) * 2 - 1;
        cursor.y = (from[1] + ((to[1] - from[1]) * i) / count) * 2 - 1;
        cursor.inside = true;
        draw(0.033, time(), false);
      }
    },
    /** Bones, gear and props that can be seen, by name. */
    visible() {
      const names: string[] = [];
      avatar.root.parent!.traverseVisible(({ name }) => name && names.push(name));
      return names;
    },
    /** The section colour, without the drawing on it. */
    backdropColour: () => compositor.colour(),
    jump: page.jump,
    /** The menu has come to rest and runs no code. */
    menuStill: () => menu!.still,
    camera: () => [...camera.position, ...camera.getWorldDirection(new Vector3())],
    /** Degrees the head has turned from straight ahead. */
    headTurn: () => (avatar.head.getWorldQuaternion(turned).angleTo(new Quaternion()) * 180) / Math.PI,
    /** The same, sideways only: below zero is the visitor's left. */
    headSideways: () => {
      const forward = new Vector3(0, 0, 1).applyQuaternion(avatar.head.getWorldQuaternion(turned));
      return (Math.atan2(forward.x, forward.z) * 180) / Math.PI;
    },
    quality: () => stage.quality.name,
    /** Software drawing is slow enough to lower the quality, so tests that look closely fix it. */
    pinQuality: stage.pin,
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
