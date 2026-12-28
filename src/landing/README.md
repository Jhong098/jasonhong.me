# Landing page modules

One continuous scroll: landing, Engineer, Cat, Painter, Traveller, closing links. A single 3D scene and a single camera path run through all of it, and the avatar is there from the first screen.

The page is built at `/landing-preview` until the owner approves it. The prototype (PoC) lives outside this repo in `tools/`; read it, port from it, do not import it.

## Common edits

| To change | Edit |
|---|---|
| A colour | `palette.ts` |
| An outfit's colours | `outfits.ts` |
| A job, here and on the About page | `src/content/landing/jobs.yaml` |
| A stop on the trip or its photos | `src/content/landing/stops.yaml`; photos in `photos/` beside it |
| A picture on the easel | `src/content/landing/pictures.yaml`; the image in `pictures/` beside it |
| Headlines, links, outfit names and every other text | `src/content/landing/page.yaml` |
| How long a job, a stop or a section takes to scroll | `PACE` in `config/timeline.ts` |
| When something happens, or the camera path | `config/timeline.ts`. `tests/unit/fixtures/poc.json` holds the PoC's values, so update the affected test on purpose |
| Something undecided on or off | `config/options.ts` |

More rows are added as each file arrives.

## Content

Everything the owner edits is in `src/content/landing/`, as Astro content collections with a strict schema (`content/schema.ts`). They fit better than typed `.ts` files: the blog already works this way, a mistake stops `pnpm check` and the build with the entry and field named, photos can be dropped in at any size, and the text stays out of the browser's scripts.

- Positions on the timeline never move when content is added. `stretches` in `config/timeline.ts` makes parts of it take longer to scroll instead, worked out from the number of jobs and stops.
- The browser counts jobs and stops in the finished page, so no number is written down twice.
- `astro.config.mjs` reads the native city names from `stops.yaml` to cut the stamp font down to the characters in use.

## Modules

| Target | Holds | From the PoC | Step | State |
|---|---|---|---|---|
| `palette.ts`, `outfits.ts`, `types.ts` | Colours, outfits, contracts | `avatar-scroll.js:39`, `:80` | 1 | Here |
| `src/content/landing/`, `content/` | The content files, and the code that checks and reads them. No 3D | `engineer.js:2-9`, `passport.js:3` | 2, 3 | Here |
| `config/options.ts` | One switch per undecided item | | 2 | Here |
| `src/layouts/LandingLayout.astro`, `src/components/landing/`, `src/styles/landing.css` | The page as plain HTML | `avatar-scroll.html` | 2 | Here |
| `config/timeline.ts`, `scroll.ts`, `story.ts` | Camera path, thresholds, scroll mapping, what is true when | `avatar-scroll.js:26-38`, `:124`, `:177-188` | 4 | Here, with `camera-path.ts` and `math.ts` |
| `start.ts`, `index.ts` | Decides whether to load 3D; then builds each frame, follows the cursor and runs the modules in order | `:110-118`, `:231` | 5 | Here |
| `stage.ts`, `quality.ts`, `config/stage.ts` | Renderer, size, loop, context loss; quality levels; tuned values | `:41-45` | 5 | Here |
| `page.ts` | The HTML side: layout switch, text on show, name, section colour, keyboard focus, section links | `:177-193` | 5 | Here |
| `load.ts`, `dispose.ts` | Models and their decoder; freeing memory | `:58-60` | 5 | Here |
| `scene/avatar.ts`, `scene/camera.ts`, `scene/lights.ts`, `scene/spring.ts` | Avatar, clips, hop, head turn; camera; light; pop-in movement | `:62-71`, `:190-207` | 5 | Here |
| `render/compositor.ts` | Render targets and order of passes | `:77-104` | 5, 6 | Here, with `pass.ts` and `shaders.ts` |
| `hooks.ts` | For the browser tests. Built only with `PUBLIC_LANDING_HOOKS=1`, into `dist-test/` | `__at`, `__cam` | 5 | Here |
| `render/liquid.ts`, `render/name.ts` | Liquid, name behind him | `:88-107` | 6 | Here |
| `input.ts`, `scene/gear.ts`, `scene/hair-tuck.ts`, `scene/arm.ts`, `scene/strokes.ts` | Cursor and tried-on outfit; gear on its springs; hair under the cap; arms that reach; brushstrokes between sections | `:114-122`, `:136-139`, `scroll-gear.js`, `pet.js:2-11`, `:72-76` | 6 | Here |
| `sections/index.ts` | Loads the sections one by one, each in its own file, once the avatar is live | | 7 | Here |
| `sections/engineer/` | `laptop.ts`, `opening.ts` (headphones on, lid open and shut), `worklog.ts`, `letters.ts`, `monitor.ts` (puts the HTML on the laptop's screen), `reflection.ts` (code in his glasses) | `:49-56`, `:148-170`, `engineer.js`, `lens-code.js` | 7 | Here |
| `render/glass.ts`, `backdrops/pixels.ts`, `backdrops/seattle.ts` | Glass behind the work log; the pixel style of all backdrops; Seattle | `glass.js`, `world-city.js` | 7 | Here |
| `sections/cat/` | `puppet.ts` (moves the cat's bones), `petting.ts`, `yarn.ts`. Loads once the visitor moves, clicks or scrolls | `cat-live.js`, `pet.js:12-24`, `scroll-sections.js:29-46` | 8 | Here |
| `backdrops/cafe/` | The room: `room.ts` (drawings), `toys.ts` (feather and mouse), `pen.ts`, `index.ts` (places them in 3D) | `world-cafe.js` | 8 | Here |
| `sections/painter/` | `studio.ts` (which canvas stands where, painting), `board.ts` (ink that turns into the picture), `brushwork.ts`, `easels.ts`, `hands.ts` (brush, palette, leaning), `view.ts` (camera), `viewer.ts` (full size). Loads after Engineer | `studio.js`, `avatar-scroll.js`, `viewer.js` | 9 | Here |
| `sections/passport.ts`, `sections/diary.ts`, `scene/trolley.ts` | Traveller, loaded late | `passport.js`, `diary.js`, `trolley.js` | 10 | |

## Models

| File | Triangles | From the PoC |
|---|---|---|
| `models/avatar.glb` | 62,080 | Copied |
| `models/cat.glb` | 15,827 | Copied from `cat-rig.glb` |
| `models/headphones.glb` | 9,999 | Reduced in Blender from 39,904 (collapse, sharp edges at 38 degrees) |

`scene/hair-tuck.ts` repeats the cap's inner shape in the shader. If `travel.py` makes a new cap, copy the numbers it prints there and into `tests/unit/landing-hair.test.ts`.

## Pictures

- `images/avatar-wide.webp` and `avatar-tall.webp` are stills of the first animation frame from the landing camera. They hold the avatar's place until 3D is ready, so make them again if the model, light or landing camera changes.
- `images/social.jpg` is a 1200x630 screenshot of the first screen for link previews.
- `images/seattle-layers.png` is drawn by `node scripts/seattle-layers.mjs`: five layers that move at their own speed (`LAYERS` in `backdrops/seattle.ts`). It is data for a shader, so it must stay a lossless PNG at its exact size; do not run it through an image optimiser.
- Astro makes the AVIF and WebP sizes. `tests/e2e/landing-size.spec.ts` holds the budgets: 200 KB for the first screen, 450 KB for all trip photos on a phone.

## Quality and memory

- `quality.ts` has three levels. Each caps the memory of the main picture, 120 MB at most, so a large screen gets fewer pixels, not more memory. A new render target has to fit in the same cap: add it to `bytesPerPixel`.
- The level drops when frames stay slower than 22 ms. If the lowest level is no faster, the page returns to the level it started at, because something else limits the speed (iPhones in low power mode run at 30 frames a second).
- `Quality.glass` is off at the lowest level: the work log then has a plain navy background.
- Budgets in `landing-size.spec.ts`: 160 KB of script, 1.7 MB until the avatar is live, 2.1 MB for the whole page.

## Decided by the owner

- **Outfit change: Overlap.** The new gear starts to appear while the old gear leaves. There is no other version and no switch.
- **No big text on Cat, Painter and Traveller, and no paper grain.** Their headlines and the city names are headings for screen readers only (`class="sr"`), like Engineer's, on the plain page too. The texts stay in `page.yaml`.
- **Cat cafe backdrop:** approved as it is in the PoC. **Seattle:** approved too, with its parallax. `seattleBackdrop: false` in `config/options.ts` removes it.

## Painter's easel

An easel unfolds, a canvas drops onto it, and we look through his eyes. The visitor paints with his hand; the other two pictures wait on small easels.

- **Three pictures at most.** The scene has one big easel and two small ones, so a fourth entry in `pictures.yaml` stops the build. One or two work.
- **Painting and scrolling.** With a finger, only a swipe that starts on an unfinished canvas paints; anywhere else, and once the picture is finished, it scrolls. The listener for this exists only while we stand at the easel, because it slows scrolling down. Tab passes through the buttons to Traveller.
- **Reduced motion** shows every picture finished, with its text, and nothing to paint. **Without 3D or JavaScript** the pictures are a plain list (`Painter.astro`). The 3D scene reads the pictures from that list.
- The section's camera move is `view.move`, set by `sections/painter/view.ts`. Another section can take the camera along in the same way.

## From preview to home page

`/landing-preview` is added by `landingPreview` in `astro.config.mjs`. It is `noindex`, left out of the sitemap, and skipped when `VERCEL_ENV` is `production`, so an early merge does not publish it. That needs Vercel's system environment variables to be exposed to builds; check it before any merge.

- **To go live (step 14):** make `src/pages/index.astro` render `<LandingPage />` without `hidden`, then delete `src/landing/preview.astro`, `landingPreview`, `PREVIEW_PATH` and the sitemap filter.
- **To drop it:** delete those same pieces, `src/landing/`, `src/components/landing/`, `LandingLayout.astro`, `landing.css` and `fonts` in the config.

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

Copied 2026-12-27 17:47; the easel files 19:17; the Seattle files 19:35; `avatar-scroll.html` 22:32. SHA-256, first 12 characters.

| PoC file | Hash | Goes to |
|---|---|---|
| `avatar-scroll.html` | `f80dadc972be` | layout, components, `landing.css` |
| `avatar-scroll.js` | `39efb2afb389` | split as above |
| `scroll-sections.js` | `3278e6d77404` | `sections/cat/yarn.ts`; the gallery is not ported |
| `scroll-gear.js` | `b10b34b31824` | `scene/gear.ts` |
| `engineer.js` | `ab77aab0c3a0` | `jobs.yaml`, `sections/engineer/worklog.ts` |
| `glass.js` | `7c41a834425b` | `render/glass.ts` |
| `lens-code.js` | `6f8d6e227cc3` | `sections/engineer/reflection.ts` |
| `cat-live.js` | `1e314236ad56` | `sections/cat/puppet.ts` |
| `pet.js` | `8d24cae7e7d9` | `scene/arm.ts`, `sections/cat/petting.ts` |
| `trolley.js` | `e6f6bd7b8dae` | `scene/trolley.ts` |
| `passport.js` | `33cf5756fd86` | `stops.yaml`, `sections/passport.ts`. Its 3D landmarks are not ported: being replaced |
| `diary.js` | `8db562e3bcab` | `sections/diary.ts` |
| `studio.js` | `586f321c1804` | `sections/painter/` |
| `viewer.js` | `b7a602e661e3` | `sections/painter/viewer.ts` |
| `world-city.js` | `42a2acf2b72c` | `backdrops/seattle.ts` |
| `world/make/city-layers.mjs` | `e9aa9064817b` | `scripts/seattle-layers.mjs`, which draws `images/seattle-layers.png` |
| `world-studio.js` | | **approved, coming next.** The new Painter background |
| `world-trip.js`, `world/trip-layers.png` | | **approved, coming next.** The new Traveller background. Until then the background is plain pink; it becomes one backdrop added with `addBackdrop` |
| `avatar-scroll.js`, `721aa8f2b630` | | **approved, coming next.** Uses the two new backgrounds, and the paint strokes end before the pink |
| `paint-wall.js` | `ead71df4c655` | not ported: an unapproved idea for the Painter section, off by default |
| `world-cafe.js` | `0b02e29c1386` | `backdrops/cafe/` |
