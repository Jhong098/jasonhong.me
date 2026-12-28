// Puts the animated page together: loads, builds each Frame, and runs the modules in order.
import { Scene } from 'three';
import { STAGE } from './config/stage';
import { TRIGGERS } from './config/timeline';
import { createCursor, createVisitor } from './input';
import type { Intro } from './intro';
import { createWave } from './intro/wave';
import { createLoader } from './load';
import { approach, mix } from './math';
import { readDevice } from './device';
import avatarUrl from './models/avatar.glb?url';
import smallAvatarUrl from './models/avatar-small.glb?url';
import { OUTFITS, type OutfitId } from './outfits';
import { createPage } from './page';
import { PALETTE } from './palette';
import { createCompositor } from './render/compositor';
import { createPreparer } from './render/prepare';
import { createAvatar } from './scene/avatar';
import { createCamera } from './scene/camera';
import { createGear } from './scene/gear';
import { addLights } from './scene/lights';
import { createSections } from './sections';
import { createStage } from './stage';
import type { Stats } from './stats';
import { createStory } from './story';
import type { Frame, Layer, StoryState, Viewport } from './types';

/**
 * Turns the plain page into the animated one once everything is ready. Until then, and if
 * anything fails, the plain page stays as it was.
 */
export async function mount(canvas: HTMLCanvasElement, intro: Intro | null): Promise<'animated' | 'static'> {
  const controller = new AbortController();
  const { signal } = controller;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const device = readDevice();
  const stage = createStage(canvas, device, calm, signal);
  if (!stage) return 'static';
  let stats: Stats | null = null;
  if (LANDING_READOUT && new URLSearchParams(location.search).has('stats')) {
    stats = (await import('./stats')).createStats(stage, signal);
  }
  const page = createPage(canvas, calm);
  const stop = () => {
    page.leave();
    controller.abort();
  };

  try {
    const load = createLoader(signal);
    const [model] = await Promise.all([
      load(device.phone ? smallAvatarUrl : avatarUrl),
      // The name is drawn into a texture, so its font has to be there first
      document.fonts.ready
    ]);

    const scene = new Scene();
    const avatar = createAvatar(model);
    scene.add(avatar.root);
    const view = createCamera();
    const lights = addLights(scene, view.camera, stage.renderer);
    const gear = createGear(avatar);
    const prepare = createPreparer(
      stage.renderer, view.camera, () => stage.quality.samples, stage.spare, signal
    );
    const compositor = createCompositor(stage.renderer, prepare, page.name);
    const story = createStory(page.counts.stops);
    const wave = intro && createWave(avatar, intro);
    const layers: Layer[] = wave ? [avatar, wave, gear] : [avatar, gear];
    signal.addEventListener('abort', () => {
      for (const part of [...layers, lights, compositor]) part.dispose();
    });

    let viewport!: Viewport;
    let time = 0;
    let now = 0;
    let cutting = 0;
    const cursor = createCursor(signal);
    const visitor = createVisitor(signal, () => time <= TRIGGERS.leaveHero);
    const pointer = { x: 0, y: 0 };

    const draw = (dt: number, goal: number, snap: boolean) => {
      now += dt;
      const rate = (r: number) => (snap ? 1 : approach(r, dt));
      time = mix(time, goal, rate(STAGE.scrollRate));
      if (Math.abs(goal - time) < 0.0005) time = goal;
      pointer.x = mix(pointer.x, cursor.x, rate(STAGE.pointerRate));
      pointer.y = mix(pointer.y, cursor.y, rate(STAGE.pointerRate));
      const state = story.advance({ time, goal, dt, snap, calm });
      const frame: Frame = {
        dt, now, time, goal, snap, calm, pointer, cursor, visitor, viewport,
        story: state,
        outfit: wornNow(state, visitor),
        centre: 0.5,
        quality: stage.quality
      };
      page.update(state);
      avatar.update(frame);
      view.update(frame);
      for (const layer of layers) if (layer !== avatar) layer.update(frame);
      compositor.update(frame);
      compositor.render(scene, view.camera);
      return frame;
    };

    const onFrame = (seconds: number) => {
      const dt = Math.min(seconds, STAGE.maxFrameTime);
      const goal = page.goal();
      if (cutting > 0) {
        cutting -= dt;
        if (cutting > 0) return;
        page.show();
        draw(0, goal, true);
      } else if (Math.abs(goal - time) > (calm ? STAGE.calmCutDistance : STAGE.cutDistance)) {
        cutting = STAGE.cutSeconds;
        page.hide(goal);
      } else draw(dt, goal, false);
    };

    stage.connect({
      onFrame,
      covered: page.covered,
      moving: () => intro?.playing() || cutting > 0 || time !== page.goal(),
      onResize(next, quality) {
        viewport = next;
        compositor.resize(next, quality);
        for (const layer of layers) layer.resize?.(next);
      },
      onContextLost: stop
    });

    // Now, while the page can still be read, instead of in the first frame
    await compositor.start(scene, view.camera);
    if (signal.aborted) return 'static';
    page.enter(signal);
    draw(0, page.goal(), true);
    stage.start();

    performance.mark('landing-live');
    intro?.ready(stage.quality.name === 'low');
    const { camera } = view;
    const { renderer } = stage;
    const { wake } = stage;
    const context = {
      avatar, gear, scene, camera, view, renderer, compositor, page, calm, signal, load, prepare, wake
    };
    const sections = createSections(context);
    sections.resize(viewport);
    layers.push({
      // Loading and preparing them would make the greeting stutter
      update: (frame) => intro?.playing() || sections.update(frame),
      resize: sections.resize,
      dispose: sections.dispose
    });

    // The links work without it, so the page does not wait
    const menuReady = import('./menu')
      .then(({ createMenu }) => {
        if (signal.aborted) return null;
        const nav = document.querySelector<HTMLElement>('nav.menu')!;
        const menu = createMenu(nav, {
          bounds: page.menuBounds,
          dark: [false, ...OUTFITS.map(({ text }) => text === PALETTE.white)],
          go: page.openPart,
          bends: !device.touch,
          calm,
          signal
        });
        layers.push({
          update({ quality }) {
            menu.update(page.scrolled());
            nav.classList.toggle('solid', !quality.glass);
          },
          dispose() {}
        });
        return menu;
      })
      .catch((error) => {
        console.error('The menu stays as plain links.', error);
        return null;
      });

    if (import.meta.env.PUBLIC_LANDING_HOOKS) {
      const { installHooks } = await import('./hooks');
      const menu = await menuReady;
      installHooks({
        avatar, camera, compositor, cursor, draw, menu, page, prepare, sections, stage, stats, wave,
        time: () => time
      });
    }
    return 'animated';
  } catch (error) {
    stop();
    console.error('The 3D page could not start, so the plain page stays.', error);
    return 'static';
  }
}

/** Engineer's gear stays at the laptop: on the first screen that choice only lights his glasses. */
function wornNow({ outfit }: StoryState, { chosen }: Frame['visitor']): OutfitId | null {
  if (outfit === 'visitor') return chosen || null;
  return outfit === 'none' ? null : outfit;
}
