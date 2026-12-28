// Puts the animated page together: loads, builds each Frame, and runs the modules in order.
import { Scene } from 'three';
import { STAGE } from './config/stage';
import { createLoader } from './load';
import { approach, mix } from './math';
import avatarUrl from './models/avatar.glb?url';
import { createPage } from './page';
import { createCompositor } from './render/compositor';
import { createAvatar } from './scene/avatar';
import { createCamera } from './scene/camera';
import { addLights } from './scene/lights';
import { createStage } from './stage';
import { createStory } from './story';
import type { Frame, Viewport } from './types';

/**
 * Turns the plain page into the animated one once everything is ready. Until then, and if
 * anything fails, the plain page stays as it was.
 */
export async function mount(canvas: HTMLCanvasElement): Promise<'animated' | 'static'> {
  const controller = new AbortController();
  const { signal } = controller;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const stage = createStage(canvas, signal);
  if (!stage) return 'static';
  const page = createPage(canvas, calm);
  const stop = () => {
    page.leave();
    controller.abort();
  };

  try {
    const load = createLoader(signal);
    const [model] = await Promise.all([load(avatarUrl), document.fonts.ready]);

    const scene = new Scene();
    const avatar = createAvatar(model);
    scene.add(avatar.root);
    const view = createCamera();
    const lights = addLights(scene, view.camera, stage.renderer);
    const compositor = createCompositor(stage.renderer);
    const story = createStory();
    signal.addEventListener('abort', () => {
      for (const part of [avatar, lights, compositor]) part.dispose();
    });

    let viewport!: Viewport;
    let time = 0;
    let now = 0;
    let cutting = 0;
    const cursor = { x: 0, y: 0 };
    const pointer = { x: 0, y: 0 };

    const draw = (dt: number, goal: number, snap: boolean) => {
      now += dt;
      const rate = (r: number) => (snap ? 1 : approach(r, dt));
      time = mix(time, goal, rate(STAGE.scrollRate));
      if (Math.abs(goal - time) < 0.0005) time = goal;
      pointer.x = mix(pointer.x, cursor.x, rate(STAGE.pointerRate));
      pointer.y = mix(pointer.y, cursor.y, rate(STAGE.pointerRate));
      const state = story.advance({ time, goal, dt, snap, calm });
      const frame: Frame = { dt, now, time, goal, snap, story: state, pointer, calm, viewport };
      page.update(state, time);
      avatar.update(frame);
      view.update(frame);
      compositor.render(scene, view.camera);
      return state;
    };

    const onFrame = (seconds: number) => {
      const dt = Math.min(seconds, STAGE.maxFrameTime);
      const goal = page.goal();
      if (cutting > 0) {
        cutting -= dt;
        if (cutting > 0) return;
        page.fade(false);
        draw(0, goal, true);
      } else if (Math.abs(goal - time) > (calm ? STAGE.calmCutDistance : STAGE.cutDistance)) {
        cutting = STAGE.cutSeconds;
        page.fade(true);
      } else draw(dt, goal, false);
    };

    addEventListener(
      'pointermove',
      ({ clientX, clientY }) => {
        cursor.x = (clientX / viewport.width) * 2 - 1;
        cursor.y = (clientY / viewport.height) * 2 - 1;
      },
      { passive: true, signal }
    );
    stage.connect({
      onFrame,
      onResize(next, quality) {
        viewport = next;
        compositor.resize(next, quality);
      },
      onContextLost: stop
    });

    page.enter(signal);
    draw(0, page.goal(), true);
    stage.start();

    if (import.meta.env.PUBLIC_LANDING_HOOKS) {
      const { installHooks } = await import('./hooks');
      installHooks({ avatar, camera: view.camera, draw, page, stage, time: () => time });
    }
    return 'animated';
  } catch (error) {
    stop();
    console.error('The 3D page could not start, so the plain page stays.', error);
    return 'static';
  }
}
