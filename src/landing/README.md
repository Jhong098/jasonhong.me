# Landing page modules

One continuous scroll: landing, Engineer, Cat, Painter, Traveller, Contact. A single 3D scene and a single camera path run through all of it, and the avatar is there from the first screen.

The page is built at `/landing-preview` until the owner approves it. The prototype (PoC) lives outside this repo in `tools/`; read it, port from it, do not import it.

## Common edits

| To change | Edit |
|---|---|
| A colour | `palette.ts` |
| An outfit's colours | `outfits.ts` |
| A job, here and on the About page | `src/content/landing/jobs.yaml` |
| A stop on the trip or its photos | `src/content/landing/stops.yaml`; photos in `photos/` beside it |
| A picture on the easel | `src/content/landing/pictures.yaml`; the image in `pictures/` beside it |
| The landmark behind him at a stop | `NEW_PLACES` in `scripts/trip-layers.mjs`: see [Landmarks](#landmarks) |
| Headlines, links, outfit names and every other text | `src/content/landing/page.yaml` |
| A contact link: on the tags, the stamps and the plain page | `links.contact` in `src/content/landing/page.yaml` |
| A project in the laptop's folder | Nothing but its file in `src/content/projects/`; a picture with `image` |
| The post on the last screen | Nothing: the newest published one, from `src/lib/posts.ts`. Its picture is its first photo, or the one `recent.covers` in `page.yaml` names. The plain page lists the three newest |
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
| `stage.ts`, `quality.ts`, `device.ts`, `config/stage.ts` | Renderer, size, loop, resting, context loss; quality levels; kind of device; tuned values | `:41-45` | 5 | Here |
| `page.ts` | The HTML side: layout switch, text on show, name, section colour, keyboard focus, section links | `:177-193` | 5 | Here |
| `load.ts`, `dispose.ts` | Models and their decoder; freeing memory | `:58-60` | 5 | Here |
| `scene/avatar.ts`, `scene/camera.ts`, `scene/lights.ts`, `scene/spring.ts` | Avatar, clips, hop, head turn; camera; light; pop-in movement | `:62-71`, `:190-207` | 5 | Here |
| `render/compositor.ts` | Render targets and order of passes | `:77-104` | 5, 6 | Here, with `pass.ts` and `shaders.ts` |
| `menu/`, `src/components/landing/Menu.astro`, `src/styles/landing-menu.css` | The menu on the right edge: links in the HTML, opened by CSS alone; `menu/` adds progress, springs (`spring.ts`) and the bent rim (`lens.ts`). In its own file, after the avatar is live | `nav.js`, `nav.css` | 7 | Here |
| `hooks.ts` | For the browser tests. Built only with `PUBLIC_LANDING_HOOKS=1`, into `dist-test/` | `__at`, `__cam` | 5 | Here |
| `render/liquid.ts`, `render/name.ts` | Liquid, name behind him | `:88-107` | 6 | Here |
| `input.ts`, `scene/gear.ts`, `scene/hair-tuck.ts`, `scene/arm.ts` | Cursor and tried-on outfit; gear on its springs; hair under the cap; arms that reach | `:114-122`, `:136-139`, `scroll-gear.js`, `pet.js:2-11` | 6 | Here |
| `sections/index.ts` | Loads the sections one by one, each in its own file, once the avatar is live | | 7 | Here |
| `sections/engineer/` | `laptop.ts`, `opening.ts` (headphones on, lid open and shut), `desktop.ts` (the windows), `projects.ts` (the Projects folder and its windows), `icons.ts`, `job-stops.ts` (which job is in the middle, from the scroll position), `fit.ts` (makes a long text smaller until it fits), `typing.ts`, `monitor.ts` (puts the HTML on the laptop's screen), `reflection.ts` (code in his glasses) | `:49-56`, `:148-170`, `desktop.js`, `lens-code.js` | 7 | Here |
| `backdrops/pixels.ts`, `backdrops/seattle.ts` | The pixel style of all backdrops; Seattle | `world-city.js` | 7 | Here |
| `sections/cat/` | `puppet.ts` (moves the cat's bones), `petting.ts`, `yarn.ts`. Loads once the visitor moves, clicks or scrolls | `cat-live.js`, `pet.js:12-24`, `scroll-sections.js:29-46` | 8 | Here |
| `backdrops/cafe/` | The room: `room.ts` (drawings), `toys.ts` (feather and mouse), `pen.ts`, `index.ts` (places them in 3D) | `world-cafe.js` | 8 | Here |
| `sections/painter/` | `studio.ts` (which canvas stands where, painting), `board.ts` (ink that turns into the picture), `brushwork.ts`, `easels.ts`, `hands.ts` (brush, palette, leaning), `view.ts` (camera), `viewer.ts` (full size). Loads after Engineer | `studio.js`, `avatar-scroll.js`, `viewer.js` | 9 | Here |
| `backdrops/layers.ts`, `backdrops/atelier.ts`, `backdrops/trip.ts` | What the layered backdrops share; his studio behind Painter; the trip behind Traveller | `world-studio.js`, `world-trip.js` | 10 | Here |
| `sections/traveller/` | `passport.ts` (the book), `diary.ts` (the dialog), `gear.ts` (cap, camera, backpack, sunglasses), `trolley.ts` (suitcase) with `stickers.ts`. The gear loads with the first movement, the rest during Painter | `passport.js`, `diary.js`, `trolley.js`, `scroll-gear.js` | 10 | Here |
| `sections/contact/` | `tags.ts` (the luggage tags and the links laid over them) with `leather.ts` and `places.ts` (where each hangs, from how many there are), `wave.ts` (he waves). `link-icons.ts` and `stamp-outlines.ts` are shared with the HTML. Loads with Traveller | `ending.js`, `ending.css`, `avatar-scroll.js` | 11 | Here |
| `diary/` | Turns a stop's blog post into the diary while building: `structure.ts` (days, rows of photos), `photos.ts` (small copies), `cover.ts` (the picture on the newest post's card) | `make_diary.py` | 10 | Here |

## Models

| File | Triangles | From the PoC |
|---|---|---|
| `models/avatar.glb` | 62,080 | Copied |
| `models/cat.glb` | 15,827 | Copied from `cat-rig.glb` |
| `models/travel.glb` | 34,626 | Copied: cap, camera and suitcase |
| `models/headphones.glb` | 9,999 | Reduced in Blender from 39,904 (collapse, sharp edges at 38 degrees) |

`scene/hair-tuck.ts` repeats the cap's inner shape in the shader. If `travel.py` makes a new cap, copy the numbers it prints there and into `tests/unit/landing-hair.test.ts`.

## Pictures

- `images/avatar-wide.webp` and `avatar-tall.webp` are stills of the first animation frame from the landing camera. They hold the avatar's place until 3D is ready, so make them again if the model, light or landing camera changes.
- `images/social.jpg` is a 1200x630 screenshot of the first screen for link previews.
- `images/seattle-layers.png`, `atelier-layers.png` and `trip-layers.png` are drawn by the scripts of the same name in `scripts/`: layers that move at their own speed (`LAYERS` in `backdrops/`). They are data for a shader, so they must stay lossless PNGs at their exact size; do not run them through an image optimiser.
- Astro makes the AVIF and WebP sizes. `tests/e2e/landing-size.spec.ts` holds the budgets: 200 KB for the first screen, 450 KB for all trip photos on a phone.

## Quality and memory

- `quality.ts` has three levels. Each caps the memory of the buffers as large as the screen, so a large screen gets fewer pixels, not more memory.
- `device.ts` picks the first level from what the device can do: touch, screen size, memory and cores. Phones and tablets start at `medium`. After a second of slow frames the level drops, straight to `low` when it is far too slow, and never rises again during a visit.
- Phones load `models/avatar-small.glb`, the same avatar with a 1024 picture. Run `node scripts/small-avatar.mjs` after changing `avatar.glb`.
- `render/prepare.ts` puts each section on the graphics card while the browser is idle, before it is seen. `compositor.compile` builds its shaders for the target they will draw into: a shader built for another target is built again in the first frame.
- `stage.ts` draws only for `STAGE.restsAfter` seconds after a sign of the visitor, and not in a hidden tab or behind a dialog. Whatever changes the picture by itself has to call `wake`.
- **Readout:** add `?stats` to the address of a preview for frame times, quality, memory and a button that copies them. `stats/` is left out of production builds.
- A phone that only allows 30 frames a second, such as an iPhone in low power mode, ends at `low` and stays there.
- `Quality.glass` is off at the lowest level: the menu is then solid.
- Budgets in `landing-size.spec.ts`: 160 KB of script, 1.7 MB until the avatar is live, 2.1 MB for the whole page.

## Decided by the owner

- **Outfit change: Overlap.** The new gear starts to appear while the old gear leaves. There is no other version and no switch.
- **No big text on Cat, Painter and Traveller, and no paper grain.** Their headlines and the city names are headings for screen readers only (`class="sr"`), like Engineer's, on the plain page too. The texts stay in `page.yaml`. The one exception is Cat's headline, which is shown where 3D does not run, because that section has nothing else (`.until-3d`).
- **Cat cafe backdrop:** approved as it is in the PoC. **Seattle:** approved too, with its parallax. `seattleBackdrop: false` in `config/options.ts` removes it.
- **Painter and Traveller backdrops:** approved. The brushstrokes that used to pass behind him are gone.

## The laptop's desktop

- Every job in `jobs.yaml` is a file in its own window. Scrolling brings the next one up from below and pushes the last one off the top. It is the same list the plain page shows, so all of it is there for screen readers, in order.
- A list at the side shows the place and jumps. On phones it runs along the bottom, with years for names.
- **Any number of jobs.** With more than fit, the list scrolls and keeps the current job in view. Long texts shrink until they fit their window, long names end in dots.
- **A new job needs no icon.** The file icon is drawn in CSS, and each job gets the next of the five colour pairs in `FILE_COLOURS` (`icons.ts`).
- Windows follow the scrolling and settle on the nearest job once it rests. Only the windows settle: the page is never scrolled for the visitor. With reduced motion all windows are written out, one under another.
- **Projects** opens a folder window with an icon for each file in `src/content/projects/`, newest first, and each icon opens a window of its own (`projects.ts`, `projects.css`, content from `ProjectWindows.astro`). **A new project needs nothing but its file.** For a picture, put it in `public/static/images/` and name it in the project: `image: '/static/images/name.jpg'`. Without `image`, `tags`, `url` or `github` that part is left out.
- The windows can be dragged by the title bar or moved with Shift and the arrow keys, and Escape closes the front one. They go away when the visitor scrolls on to another job. Ctrl- or cmd-click, reduced motion and the page without 3D open `/projects` instead.
- Project pictures are copied to WebP in two sizes while building, together with the diary photos, and load when their window opens.
- **To adjust it:** layout and the list's place are the names at the top of `.log` in `desktop.css`, once for wide screens and once for phones. Timing is `JOBS` and `PACE.perJob` in `config/timeline.ts`; distances, springs and typing speed are at the top of `desktop.ts`.
- **Fonts** are Inter and JetBrains Mono, loaded with this section. A letter neither has stops the build with the job and the letter: `content/letters.ts` lists what they have, `sections/engineer/fonts/README.md` says where they come from.
- The caret blinks with CSS alone, and only in Engineer.
- The two icons are `links.work` in `page.yaml`.

## Menu

- Six links in the HTML, named in `page.yaml` under `menu`. Without scripts, pointing at it or the keyboard opens it.
- `menuBounds` in `config/timeline.ts` says where each part starts. Its text is white where the section's text is.
- It runs only while something moves. At the lowest quality, and for visitors who ask for less transparency or more contrast, it is solid (`.solid`).
- Only Chromium can bend what is behind the rim. Safari and Firefox show the same menu as frosted glass.
- After choosing with the keyboard, the focus moves to the section, so Tab carries on from there.
- There is no row of page links at the top: the owner had it removed. Projects and Resume are on the laptop, Resume and the newest post on the last screen. The link to all posts is on the plain page. Nothing here links to About.

## Landmarks

Each stop on the trip has a tile of street behind it, found by the stop's `id` in `stops.yaml`. Move or remove a stop and its landmark goes with it.

**A new stop works without a landmark:** he then rests on an ordinary street, in front of the town and hills. To draw one:

1. Open `scripts/trip-layers.mjs` and add a function to `NEW_PLACES`, named after the stop's id. `c` is the middle of the tile and `GY` the ground:

   ```js
   const NEW_PLACES={
     seoul(c){
       street(c-125,c+125,lowTaiwan);   // houses behind it
       block(c-20,GY-90,40);            // a tower with lit windows
       roof(c,GY-104,14,30,14);         // a curved roof on top
     },
   };
   ```

2. Run `node scripts/trip-layers.mjs`. It writes `images/trip-layers.png` and `trip-layers.json`, which says where each landmark is. Existing landmarks stay exactly as they were.
3. Run `pnpm test:e2e landing-backgrounds`.

Two stops can share a landmark: `'taipei-again':'taipei'`.

**A new picture for the easel** needs nothing here: the studio is mixed from the picture's `wall` colour. Pick one that is light enough for the dark shapes to stand out.

## Passport and diary

- The passport has one spread per stop: photos left, stamp right. It is built in the browser from the list in `Traveller.astro`, which keeps the headings and links for screen readers and the keyboard. One, two and more photos each have a layout.
- **The diary is the blog post.** `diary/post.astro` renders the post named in `stops.yaml`, starts a part at every heading, and puts photos that follow each other side by side. Nothing is copied by hand, and `landing-traveller.spec.ts` checks that no text or photo is lost. Days need headings like `Day 9 - Taichung`; any other heading becomes a chapter.
- A click on a photo opens the diary at the photo with the same file name. `#diary-<stop id>` opens it from a link.
- A stop without a post has no link and its pages cannot be clicked. If the diary cannot be fetched, the link leads to the blog post.
- The suitcase has stickers for some stops (`sections/traveller/stickers.ts`, by stop id). They are decoration: a stop does not need one.

## Contact, the last section

- **Wide screens:** he parks the suitcase, the camera goes close to the tags on its handle, then out to him, waving, with the cat. **Tall screens** have no tags and no close-up: the passport turns to a last page with the same links as stamps, and the timeline is shorter. `ENDING` and `CAMERA_PATH` in `config/timeline.ts` have both. `afterTurning` keeps the place when a phone is turned.
- **The links** are `links.contact` in `page.yaml`: one to six, up to 12 letters each. Colours and places follow from their number. The icon comes from the address (`link-icons.ts`): mail, GitHub, LinkedIn, a PDF, and a globe for anything else.
- The links are ordinary HTML links laid over the tags every frame. They can be pressed only while the tags show their cards; a tag smaller than a finger brings the camera closer first. Keyboard focus moves the page to them.
- He waves once on arrival and again after a click on him. Then the page rests.
- **The card** is the newest post (`LatestPost.astro`). Without any post there is no card.

## Painter's easel

An easel unfolds, a canvas drops onto it, and we look through his eyes. The visitor paints with his hand; the other two pictures wait on small easels.

- **Three pictures at most.** The scene has one big easel and two small ones, so a fourth entry in `pictures.yaml` stops the build. One or two work.
- **Painting and scrolling.** With a finger, only a swipe that starts on an unfinished canvas paints; anywhere else, and once the picture is finished, it scrolls. The listener for this exists only while we stand at the easel, because it slows scrolling down. Tab passes through the buttons to Traveller.
- **Finish it** is out of sight until the keyboard or a screen reader reaches it, for visitors who cannot paint. On a finished picture it becomes **Start over**, which everyone sees.
- **Reduced motion** shows finished pictures, with nothing to paint. **Without 3D or JavaScript** the pictures are a plain list (`Painter.astro`). The 3D scene reads the pictures from that list.
- The section's camera move is `view.move`, set by `sections/painter/view.ts`. Another section can take the camera along in the same way.

## From preview to home page

`/landing-preview` is added by `landingPreview` in `astro.config.mjs`. It is `noindex`, left out of the sitemap, and skipped when `VERCEL_ENV` is `production`, so an early merge does not publish it. That needs Vercel's system environment variables to be exposed to builds; check it before any merge.

- **To go live (step 14):** make `src/pages/index.astro` render `<LandingPage />` without `hidden`, then delete `src/landing/preview.astro` and its route. Keep the two diary routes, but at `/diary`: change `DIARY_PATH` in `astro.config.mjs` and in `diary/photos.ts`, and let the sitemap filter leave out that path.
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

Copied 2026-12-27 17:47; the easel files 19:17; the Seattle files 19:35; `avatar-scroll.html`, `avatar-scroll.js`, the menu 23:54; the laptop's desktop, the easel and the ending 2026-12-28 02:06; the other two backdrops 2026-12-27 22:56. SHA-256, first 12 characters.

| PoC file | Hash | Goes to |
|---|---|---|
| `avatar-scroll.html` | `accc9d1c13ff` | layout, components, `landing.css` |
| `nav.js`, `nav.css` | `7419c56e66cd`, `83b732da8096` | `menu/`, `Menu.astro`, `landing-menu.css` |
| `avatar-scroll.js` | `efba281e3f13` | split as above |
| `scroll-sections.js` | `3278e6d77404` | `sections/cat/yarn.ts`; the gallery is not ported |
| `scroll-gear.js` | `b10b34b31824` | `scene/gear.ts`, `sections/traveller/gear.ts` |
| `desktop.js`, `desktop.css` | `6606a122b7da`, `c400b1a9afb4` | `sections/engineer/desktop.ts`, `desktop.css`, `projects.ts`, `projects.css`, `fit.ts`, `icons.ts`, `fonts/`, `job-stops.ts`, `typing.ts`; the jobs in `jobs.yaml` |
| `lens-code.js` | `6f8d6e227cc3` | `sections/engineer/reflection.ts` |
| `cat-live.js` | `1e314236ad56` | `sections/cat/puppet.ts` |
| `pet.js` | `8d24cae7e7d9` | `scene/arm.ts`, `sections/cat/petting.ts` |
| `trolley.js` | `e6f6bd7b8dae` | `sections/traveller/trolley.ts`, `stickers.ts` |
| `passport.js` | `887daedf1b0d` | `stops.yaml`, `sections/traveller/passport.ts`. Its 3D landmarks are not ported: `world-trip.js` replaced them |
| `ending.js`, `ending.css` | `f026002dd2ee`, `ba8abe2bdca7` | `sections/contact/`, `link-icons.ts`, `stamp-outlines.ts`, `LinkStamps.astro`, `LatestPost.astro`, `passport.css` |
| `diary.js` | `8db562e3bcab` | `sections/traveller/diary.ts` |
| `make_diary.py` | `8c09c8ec0b4f` | `diary/` |
| `studio.js` | `5a7834b9da45` | `sections/painter/` |
| `viewer.js` | `b7a602e661e3` | `sections/painter/viewer.ts` |
| `world-city.js` | `42a2acf2b72c` | `backdrops/seattle.ts` |
| `world/make/city-layers.mjs` | `e9aa9064817b` | `scripts/seattle-layers.mjs`, which draws `images/seattle-layers.png` |
| `world-studio.js` | `532c1ce9a56b` | `backdrops/atelier.ts` |
| `world/make/studio-layers.mjs` | `c104e0d25e50` | `scripts/atelier-layers.mjs`, which draws `images/atelier-layers.png` |
| `world-trip.js` | `ecd2e094b425` | `backdrops/trip.ts`, which finds landmarks by stop id, not by position |
| `world/make/trip-layers.mjs` | `619728fbfa7f` | `scripts/trip-layers.mjs`, which draws `images/trip-layers.png` |
| `paint-wall.js` | `ead71df4c655` | not ported: an unapproved idea for the Painter section, off by default |
| `world-cafe.js` | `0b02e29c1386` | `backdrops/cafe/` |
