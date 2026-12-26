# Landing page modules

Nothing here is loaded by the site yet. Prototype references are to `landing.js` unless another file is named. The prototype lives outside this repo; use it as a reference, not as code to copy whole.

## Here now

| File | Job | From the prototype |
|---|---|---|
| `palette.ts` | Every colour, once | `cast.js:4`, `landing.js:25`, `landing.css` |
| `outfits.ts` | The four outfits and their inks | `cast.js:61-66`, `:25` |
| `tuning.ts` | Scale, liquid and scroll values | `:42`, `:109-110`, `:127-129`, `:144`, `:156` |
| `types.ts` | Contracts between modules | New |

## Still to build

| File | Job | From the prototype | Task | Waits for models |
|---|---|---|---|---|
| `src/styles/landing.css` | Layout, all rules scoped to `.landing` | `landing.css` | 2 | No |
| `src/layouts/LandingLayout.astro` | Head, fonts, theme script (same as `EditorLayout`), colour variables from `palette.ts` | `proto-c.html:1-9` | 2, 3 | No |
| `src/components/landing/Hero.astro` | Static photo, name, outfit buttons, hint | `proto-c.html:11-14` | 3 | No |
| `src/components/landing/Sections.astro` | Four sections, recent posts, closing links | `proto-c.html:15-21` | 3 | No |
| `content.ts` | Copy and image paths | `proto-c.html:16-19` | 3 | No |
| `stage.ts` | `CreateStage`: renderer, environment, size, loop, context loss | `:12-15`, `:59` | 4 | No |
| `lights.ts` | Adds the three lights to a scene; each view calls it | `:16-18` | 4 | No |
| `hero-view.ts` | `View`: photo, name, paper background, hero camera | `:22-44`, `:60-61`, `:107` | 4 | No |
| `compositor.ts` | `Compositor`: hero only at first, takeover in Task 6 | `:58`, `:88-94`, `:156-160` | 4, 6 | Takeover only |
| `grain.ts` | Paper grain, with its timer cleared on abort | `grain.js` | 4 | No |
| `index.ts` | `Mount`: loads, wires, builds each `Frame`, switches layout | `:109-114` | 4 | No |
| `liquid.ts` | `Liquid`, plus the one edge shader the hero uses | `:21`, `:26-33`, `:95-101`, `:127-130` | 5 | No |
| `outfits.ts` additions | Next, pick, hide and restore; click versus drag | `:70-76` | 5 | No |
| `gear.ts` | Gear models and their spring | `cast.js:18-75`, `:45-54`, `:124-126` | 5 | **Yes** |
| `timeline.ts` | Scroll position to progress and `SectionState` | `:110`, `:113` | 6 | On hold with Task 6 |
| `avatar-view.ts` | `View`: avatar, section colours, floor shadow, pull-back camera | `:51`, `:144-147` | 6 | **Yes** |
| `avatar.ts` | `LoadAvatar` | `cast.js:78-136`, `:134-141` | 6 | **Yes** |

## Rules between modules

- **One frame, one owner.** `index.ts` builds the `Frame`. Modules never read scroll, pointer or media queries themselves.
- **Order of a frame:** update the layers, `liquid.simulate()`, then `compositor.render()`. Only the compositor draws to the screen.
- **Two views, two scenes.** The prototype used one scene and toggled visibility between passes.
- **Lifecycle.** Start on `astro:page-load`, abort on `astro:before-swap`. Every listener takes the same signal. Check it after each `await`.
- **Static first.** The page is a normal scrolling page until WebGL is ready. One class switches it to the fixed layout, and losing WebGL removes it. Keep the reader's section both ways.
- **Closing section.** It needs the `'after'` state, or the canvas and the last panel cover its links.
- **Copy.** Facts come from `src/pages/about.astro`. The prototype's Amazon Connect line is out of date.
- **Plain CSS.** `global.css` tells Tailwind to skip this folder and `tests/`. Add the landing layout and components there when they are created.
- **Do not import `global.css`.** Its `body` colours are `!important` and would win.
