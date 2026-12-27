# Careng

A web app about the tech and engineering in a car, built one component page at a time. Only add a page or make a part clickable when the user asks for it.

Plain HTML, CSS and JS with inline SVG. No build step, no dependencies, no web fonts. Pages must work when opened directly from disk.

## Naming parts: always use the hover tag

This applies to every page, existing and new.

- **Never put visible labels on or around a drawing.** No part names in the artwork, no callouts, leader lines, legends or lists of part names.
- Name parts only with the shared minimal tag that follows the cursor. Do not write a second tooltip.

How to use it:

1. Put `data-tag="Part name"` on the part's `<g>` or `<a>` in the SVG.
2. Load `js/cursor-tag.js` on the page. The tag's style is `.cursor-tag` in `css/style.css`.
3. Keep the text to one to three words. A part that is not a link shows its name ("Alternator"). A clickable part may show its action ("Open hood").
4. Add an `aria-label`, since the tag is hidden from screen readers. Parts that are not links also need `role="img"`.

The script also covers touch (tap a part that is not a link) and keyboard focus. It adds `.is-tagged` to the part being named, for highlight styles.

One exception: when a drawing shows lines and angles for a formula, mark them with the formula's own single-letter symbols (θ, φ, r, d, s, F, M, with subscripts such as F₁) and cylinder numbers, coloured to match the formula. Their full names still go in the hover tag. See chapter 3 of `extra-engineering.html` and `primary-and-secondary-forces.html`.

The page title, back button, group buttons and Front / Side / Rear switch are navigation, not labels, and keep their text. So do markings that exist on the real part, such as the number plate or "12 V" on the battery.

## 3D car (home page)

`index.html` is the car as a 3D model. It uses the same viewer, layout and side panel as the 3D engine, chosen with `data-model="car"` on `.explorer`.

- Names and definitions are in `js/car-parts.js`, shapes in `js/car-model.js`. The engine on the car is built from `js/engine-model.js`, and its outer parts copy their text from `js/engine-parts.js`, so there is one source for both.
- **The engine bay is not a page.** It is the car with its hood open: `index.html#engine-bay`. Clicking the hood ("Open hood" / "Close hood"), the Hood button or the Engine bay group opens it. This is the only part that does something straight from a click.
- Everything else shows its definition in the side panel. The engine has `page: "engine.html"`, so its panel has "Explore further".
- Front / Side / Rear turns the camera. It does not load a page.
- x is across the car (its left is +), y up from the road, z along it (front is +), in centimetres. Body panels are outlines laid on one shared surface with `onSide` and `onTop`, so neighbouring panels always line up.
- **Panel gaps.** Two panels that meet share one smooth line (`A_SEAM`, `HOOD_SEAM` and so on, made with `seam`). Each panel stops `GAP` short of it with `shift`, gets a folded edge with `lip` or `lipTop`, and a dark seal sits behind the gap (`onSeam`, `onSeamTop`). Do the same for any new panel. Never leave an open gap or trace the two sides by hand.
- **Layout.** The engine sits lengthwise (belt end to the front) and the car is rear-wheel drive: transmission, two-piece drive shaft, differential, then an axle shaft to each rear wheel. The front wheels only steer.
- Front and rear posts are made with `ribbon` from the glass edge and the roof edge, so they keep one width and do not twist.
- `hinge` makes a piece swing with the hood, doors or trunk. Give it to everything fixed to that panel, such as the spoiler, number plate and rear camera on the trunk lid. `clear: true` is for glass.
- The number of parts is written in the hint text in `index.html`. Update it when adding one.

## Links

- Every page except the home page has a "Back to ..." link in its header. The engine page goes back to `index.html#engine-bay`.

## Chapters

A component page can hold several chapters. The engine has two pages: `engine.html` opens from the engine on the 3D car and holds only the 3D engine, so it has no chapter bar. Its "Dive deeper" button leads to `extra-engineering.html`, which holds the chapters. Both share `css/engine.css`. `camshaft.html` has its own two chapters. `valves.html` opens from the intake and exhaust valves, `injectors.html` from the fuel injectors, `primary-and-secondary-forces.html` from the balance shafts, and `flywheel.html` from the flywheel. Each holds one chapter, so they have no chapter bar. The flywheel page's drawings and sums are in `js/flywheel-drawings.js`, which must load after `js/crank-view.js` and before `js/engine-animation.js`. The speed swings, the stall and the dual mass springs on it are worked out, not drawn by hand, so change the numbers at the top of each part and not the curves. `forced-induction.html` opens from the turbo and has three chapters. Its drawings are in `js/boost-drawings.js`, which must load before `js/engine-animation.js`. Its four turbo setups each have a rev counter that can be dragged (`data-engine="rev-meter"`). The numbers on that dial are markings of the real part, so they are allowed. The superchargers in its third chapter are 3D models from `js/blowers.js`, which needs `js/solid.js` and `js/flat-3d.js` and must load before `js/boost-drawings.js`. That file also holds the sums for the moving air. Every angle in it that repeats must be a whole number of pockets (90° for the twin-screw, 120° for Roots), or the air drifts out of the grooves. The five turbo types in the second chapter are 3D models too, from `js/turbos.js`, which adds them to the models in `js/blowers.js` and must load right after it. The stage's `data-turbo` picks the boost curve that sets how fast the wheels spin. Their exhaust dots are moved step by step (`advance`), not worked out from the angle, because the gas and the wheel speed up at different times. The variable twin-scroll gate is shut at low revs and opens once the turbo has spooled up, and the wall also runs before the gate. The types show no wastegate. To add one: add a `<section class="chapter" id="...">` and a matching `<a href="#...">` in the `.chapters` bar at the top. `js/chapters.js` shows one chapter at a time. The engine chapters share `js/engine-animation.js`, which animates every `.cutaway` drawing by its `data-engine` type and gives each `.stage` its own play, speed and stroke buttons. Chapters that compare two things follow the same layout: animation, advantages and disadvantages, then a table. `engine-layouts` is one long page of `.layout` sections instead, with its own `.jump` links; `js/chapters.js` can open a link to any section inside a chapter.

## Transmission page

`transmission.html` opens from the transmission on the 3D car. It has eight chapters: basics, clutch, manual, sequential, automatic, automated manual, dual-clutch and CVT. Its own styles are in `css/transmission.css`. It does not load `js/engine-animation.js`. The basics chapter is a flat 2D drawing (`twoGears` in `js/transmission-drawings.js`); all the others use 3D models.

- Load order: `js/solid.js`, `js/flat-3d.js`, `js/gear-kit.js` (shapes, meshing sums), `js/gear-view.js` (3D view for many moving parts, with a cut-away corner), `js/gearboxes.js`, `js/clutches.js`, `js/automatics.js`, `js/transmission-drawings.js`.
- A `.stage` with `data-rig="name"` shows one model. The attributes for pickers, sliders, steps and values are listed at the top of `js/transmission-drawings.js`.
- **Never set a gear's angle or speed by hand.** Everything follows from the tooth counts through `meshed`, `inRing`, `sunFrom` and `ratioOf`. One pair of gears turns the output against the input, so `ratioOf` is negative there.
- **A gear change is a list of steps**, made by `plan(from, to)`: title, text, time, and what the state goes to. `align` turns a shaft a little so the teeth meet before a collar slides in. One player runs all types.
- Manual and automated manual are one model, `manual(automated)`. The automatic uses the tooth counts and the clutch table of the ZF 6HP.
- Yellow carries the power, blue is held still, grey turns freely. In the dual-clutch, light blue is locked and waiting.
- Closed chapters give their 3D pictures back (`sleep`), because browsers allow only a few at once.

## 3D engine

`engine.html` is a 3D model drawn with plain WebGL, no library. Five scripts: `js/solid.js` (shape kit), `js/flat-3d.js` (WebGL drawing, camera, and dragging for the small models), `js/engine-parts.js` (names and definitions), `js/engine-model.js` (shapes and how far each travels when taken apart) and `js/model-viewer.js` (camera, clicks, side panel).

- **Every component that gets its own page follows the crankshaft's pattern.** Clicking the part on the model shows its definition in the side panel, like any other part. An "Explore further" button under the definition opens the page. Never open a page straight from a click on the model.
- To set that up, add `page: "name.html"` to the part in `js/engine-parts.js`; the button then appears by itself. See `crankshaft.html`, `camshaft.html`, `valves.html`, `injectors.html`, `primary-and-secondary-forces.html`, `flywheel.html` and `forced-induction.html`, which use `css/engine.css` and `js/engine-animation.js`.
- A new part needs an entry in `js/engine-parts.js` and an `add("same-id", ...)` in `js/engine-model.js`. Update the number of parts in the hint text in `engine.html`.
- The crankshaft's and the flywheel's shapes are their own functions, `buildCrankshaft` and `buildFlywheel`, because `js/crank-view.js` also shows them turning on `crankshaft.html` and `flywheel.html`. That viewer takes any model made of pieces that turn around the crank's line, and can take it apart with the stage's `data-apart`.
- Names still show only in the hover tag, or in the side panel once a part is chosen. No labels on the model and no list of parts.
- Colours are flat with four fixed tones and thin edge lines, to match the 2D drawings.

## Drawing style

- Flat vector art: solid fills, no gradients, no photos. The car and the engine are 3D in the same flat colours. One four-door sedan, consistent across pages.
- Use the palette variables and fill classes in `css/style.css`. Page-specific colours go in that page's own CSS file.
- Give every part its own `<g>` with a clear `id`, large and distinct enough to click later.
