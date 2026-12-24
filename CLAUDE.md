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

One exception: when a drawing shows lines and angles for a formula, mark them with the formula's own single-letter symbols (θ, φ, r, d, s, F, M, with subscripts such as F₁) and cylinder numbers, coloured to match the formula. Their full names still go in the hover tag. See chapters 3 and 4 of `extra-engineering.html`.

The page title, back button and Front / Side / Rear switch are navigation, not labels, and keep their text. So do markings that exist on the real part, such as the number plate or "12 V" on the battery.

## Clickable parts

- Use a real link inside the SVG: `<a class="part-link" id="..." href="..." data-tag="..." aria-label="...">`, and load `js/part-link.js`.
- `part-link.js` adds `.is-open` on click and waits briefly so an opening movement can play. See the hood in `index.html` and `front.html`.
- Every component page has a "Back to ..." link in its header.

## Chapters

A component page can hold several chapters. The engine has two pages: `engine.html` opens from the engine bay and holds only the 3D engine, so it has no chapter bar. Its "Dive deeper" button leads to `extra-engineering.html`, which holds the chapters. Both share `css/engine.css`. `camshaft.html` has its own two chapters. `valves.html` opens from the intake and exhaust valves, and `injectors.html` from the fuel injectors. Each holds one chapter, so they have no chapter bar. To add one: add a `<section class="chapter" id="...">` and a matching `<a href="#...">` in the `.chapters` bar at the top. `js/chapters.js` shows one chapter at a time. The engine chapters share `js/engine-animation.js`, which animates every `.cutaway` drawing by its `data-engine` type and gives each `.stage` its own play, speed and stroke buttons. Chapters that compare two things follow the same layout: animation, advantages and disadvantages, then a table. `engine-layouts` is one long page of `.layout` sections instead, with its own `.jump` links; `js/chapters.js` can open a link to any section inside a chapter.

## 3D engine

`engine.html` is a 3D model drawn with plain WebGL, no library. Five scripts: `js/solid.js` (shape kit), `js/flat-3d.js` (WebGL drawing and camera), `js/engine-parts.js` (names and definitions), `js/engine-model.js` (shapes and how far each travels when taken apart) and `js/model-viewer.js` (camera, clicks, side panel).

- **Every component that gets its own page follows the crankshaft's pattern.** Clicking the part on the model shows its definition in the side panel, like any other part. An "Explore further" button under the definition opens the page. Never open a page straight from a click on the model.
- To set that up, add `page: "name.html"` to the part in `js/engine-parts.js`; the button then appears by itself. See `crankshaft.html`, `camshaft.html`, `valves.html` and `injectors.html`, which use `css/engine.css` and `js/engine-animation.js`.
- A new part needs an entry in `js/engine-parts.js` and an `add("same-id", ...)` in `js/engine-model.js`.
- The crankshaft's shape is its own function, `buildCrankshaft`, because `js/crank-view.js` also shows it turning on `crankshaft.html`.
- Names still show only in the hover tag, or in the side panel once a part is chosen. No labels on the model and no list of parts.
- Colours are flat with four fixed tones and thin edge lines, to match the 2D drawings.

## Drawing style

- Flat 2D vector art: solid fills, no gradients, no photos. One four-door sedan, consistent across pages.
- Use the palette variables and fill classes in `css/style.css`. Page-specific colours go in that page's own CSS file.
- Give every part its own `<g>` with a clear `id`, large and distinct enough to click later.
