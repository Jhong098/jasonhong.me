# Landing page modules

One continuous scroll: landing, Engineer, Cat, Painter, Traveller, closing links. A single 3D scene and a single camera path run through all of it, and the avatar is there from the first screen.

The page is built at `/landing-preview` until the owner approves it. The prototype (PoC) lives outside this repo in `tools/`; read it, port from it, do not import it.

## Common edits

| To change | Edit |
|---|---|
| A colour | `palette.ts` |
| An outfit's name or colours | `outfits.ts` |

More rows are added as each file arrives.

## Modules

| Target | Holds | From the PoC | Step | State |
|---|---|---|---|---|
| `palette.ts`, `outfits.ts`, `types.ts` | Colours, outfits, contracts | `avatar-scroll.js:39`, `:80` | 1 | Here |
| `content/` | Jobs, artworks, trips, links: text, alt text and images. No 3D | `engineer.js:2-7`, `avatar-scroll.js:139`, `passport.js:3` | 2, 3 | |
| `config/options.ts` | One switch per undecided item | `?gear=`, `?gallery=` | 2 | |
| `src/layouts/LandingLayout.astro`, `src/components/landing/`, `src/styles/landing.css` | The page as plain HTML | `avatar-scroll.html` | 2 | |
| `config/timeline.ts`, `scroll.ts`, `story.ts` | Camera path, thresholds, scroll mapping, what is true when | `avatar-scroll.js:26-38`, `:124`, `:177-188` | 4 | |
| `index.ts`, `stage.ts`, `quality.ts`, `input.ts` | Start, loop, size, quality levels, context loss, pointer | `:41-45`, `:110-118`, `:231` | 5 | |
| `scene/avatar.ts`, `scene/camera.ts` | Avatar, clips, head turn; camera | `:62-71`, `:190-207` | 5 | |
| `render/compositor.ts` | Render targets and order of passes | `:77-104` | 5, 6 | |
| `render/liquid.ts`, `render/grain.ts`, `scene/gear.ts`, `scene/strokes.ts` | Liquid, name, paper grain, outfits' gear | `:72-104`, `scroll-gear.js`, `pm/grain.js` | 6 | |
| `scene/laptop.ts`, `scene/lenses.ts`, `sections/worklog.ts`, `render/glass.ts`, `backdrops/seattle.ts` | Engineer | `:49-56`, `:148-170`, `engineer.js`, `glass.js`, `lens-code.js`, `world-city.js` | 7 | |
| `scene/cat.ts`, `scene/petting.ts`, `backdrops/cafe.ts`, `backdrops/yarn.ts` | Cat | `cat-live.js`, `pet.js`, `world-cafe.js`, `scroll-sections.js:29-46` | 8 | |
| `sections/gallery.ts`, `sections/viewer.ts` | Painter | `scroll-sections.js:4-27`, `viewer.js` | 9 | |
| `sections/passport.ts`, `sections/diary.ts`, `scene/trolley.ts`, `backdrops/landmarks.ts` | Traveller, loaded late | `passport.js`, `diary.js`, `trolley.js` | 10 | |

## Rules between modules

- **One frame, one owner.** `index.ts` builds the `Frame`. Other modules never read scroll, pointer or media queries themselves.
- **The timeline is not the scroll position.** Two stretches play at half speed. Convert with `scroll.ts`.
- **Only the compositor draws to the screen.** Order of a frame: story, avatar, camera, other layers, then the compositor.
- **Static first.** The page is a normal, readable page until 3D is ready. One class switches it, and losing WebGL removes the class.
- **Lifecycle.** Every listener takes the page's abort signal. Check it after each `await`. The layout leaves out Astro's `ClientRouter`, so arriving and leaving are full page loads.
- **Restore the clip pose before `mixer.update`.** three.js does not rewrite bones whose clip value is unchanged, so without this the head spins.
- **Plain CSS.** `global.css` tells Tailwind to skip this folder and `tests/`; add landing layouts and components there too. Do not import `global.css` here: its `body` colours are `!important`.
- **Fonts stay out of git.** Cabinet Grotesk and Switzer may be self-hosted, but their licence (ITF FFL 2.0) forbids sharing the files through a repository, and forbids subsetting or converting them.

## Following the PoC

The PoC may change while it is ported. Before each step, compare its files with these hashes, port any difference, then update the table.

Copied 2026-12-27 17:31. SHA-256, first 12 characters. Last compared: 2026-12-27, step 1, no differences.

| PoC file | Hash | Goes to |
|---|---|---|
| `avatar-scroll.html` | `9adc1628ef84` | layout, components, `landing.css` |
| `avatar-scroll.js` | `3a4f06b42166` | split as above |
| `scroll-sections.js` | `3278e6d77404` | `sections/gallery.ts`, `backdrops/yarn.ts` |
| `scroll-gear.js` | `b10b34b31824` | `scene/gear.ts` |
| `engineer.js` | `ab77aab0c3a0` | `content/jobs.ts`, `sections/worklog.ts` |
| `glass.js` | `7c41a834425b` | `render/glass.ts` |
| `lens-code.js` | `6f8d6e227cc3` | `scene/lenses.ts` |
| `cat-live.js` | `1e314236ad56` | `scene/cat.ts` |
| `pet.js` | `58d835735b7d` | `scene/petting.ts` |
| `trolley.js` | `e6f6bd7b8dae` | `scene/trolley.ts` |
| `passport.js` | `33cf5756fd86` | `content/trips.ts`, `sections/passport.ts`, `backdrops/landmarks.ts` |
| `diary.js` | `8db562e3bcab` | `sections/diary.ts` |
| `viewer.js` | `b7a602e661e3` | `sections/viewer.ts` |
| `world-city.js` | `f232ccfe7219` | `backdrops/seattle.ts` |
| `world-cafe.js` | `0b02e29c1386` | `backdrops/cafe.ts` |
