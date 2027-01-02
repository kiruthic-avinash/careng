# Careng

A web app about the tech and engineering in a car, built one component page at a time. It starts at a 3D car. You click a part, read what it does, and open its page if it has one.

Plain HTML, CSS and JS with inline SVG and plain WebGL. No build step, no dependencies, no web fonts. Pages must work when opened directly from disk (`file://`), so no `fetch` and no JS modules: every script is a plain `<script>` that shares globals, and **load order matters**. To run it, open `index.html` in a browser.

## Working agreements

- **Only add a page, a section or a clickable part when the user asks for it.** Do what was asked and stop. Suggest extras in words.
- **Work on `main`.** No other branches unless asked. The remote is `origin` on GitHub. Ask before you commit or push, unless the message already asks for it.
- Commit messages: one short line that says what changed for a reader of the site, such as "Add the flywheel page with power pulses, starting and dual mass flywheels".
- `additional_resources/` holds the user's own source material. Read it, never change it.
- Update this file when a page, a script or a rule changes. The checks are described under "Checking your work".

What the user has asked for again and again, so do it from the start:

- **No repetition.** One graph or section for each idea. If two graphs say the same thing, keep one. Weave a new point into the text where it belongs, and don't add a loose section at the end.
- **Correct physics.** Work out movement and numbers from the real sums. Check facts, ratios and example cars on the web. Things that touch must touch, and gears must mesh.
- **Consistent models.** The same part has the same shape, colour and direction of turning on every page. Take it from the shared script and don't draw it again.
- **Even spacing** between drawings, text and controls, at every width.
- **Simple where the topic is simple.** A flat 2D drawing is better than a 3D model for a basic idea.

## Page map

| Page | Opens from | Chapters (`#id`) | Own scripts |
|---|---|---|---|
| `index.html` | home | 3D car, `#engine-bay` opens the hood | `car-parts`, `car-model`, `model-viewer` |
| `engine.html` | Engine on the car | 3D engine, no chapter bar | `engine-parts`, `engine-model`, `model-viewer` |
| `extra-engineering.html` | "Dive deeper" on the engine page | `4-stroke-vs-2-stroke`, `diesel-vs-petrol`, `oversquare-vs-undersquare`, `engine-layouts` | |
| `crankshaft.html` | Crankshaft | `crankshaft` | `crank-view` |
| `camshaft.html` | Camshafts | `flathead-ohv-ohc`, `vtec` | |
| `valves.html` | Intake and exhaust valves | `four-or-two` | |
| `injectors.html` | Fuel injectors | `fuel-injectors` | |
| `primary-and-secondary-forces.html` | Balance shafts | `primary-and-secondary-forces` | |
| `flywheel.html` | Flywheel | `flywheel` | `crank-view`, `flywheel-drawings` |
| `forced-induction.html` | Turbo | `forced-induction`, `turbochargers`, `superchargers` | `blowers`, `turbos`, `boost-drawings` |
| `transmission.html` | Transmission on the car | `basics`, `gear-teeth`, `clutch`, `manual`, `sequential`, `automatic`, `amt`, `dual-clutch`, `cvt` | see "Transmission page" |
| `differential.html` | Differential on the car | `basics`, `open-differential`, `clutch-type-lsd`, `geared-lsd`, `viscous-lsd` | see "Differential page" |

Every page loads `css/style.css` (palette, drawing classes, hover tag) and `css/engine.css` (layout of all component pages). Only the transmission page has a stylesheet of its own, and the differential page uses it too.

Shared scripts:

- `js/cursor-tag.js`: the hover tag. `js/chapters.js`: the chapter bar and links to sections.
- `js/engine-animation.js`: runs the drawings on every component page except the engine, transmission and differential pages.
- `js/solid.js`: 3D shapes from outlines. `js/flat-3d.js`: WebGL drawing, camera, dragging.

Each script starts with a comment that explains how it works. Read that before you change it.

## Naming parts: always use the hover tag

This applies to every page, existing and new.

- **Never put visible labels on or around a drawing.** No part names in the artwork, no callouts, leader lines, legends or lists of part names.
- Name parts only with the shared minimal tag that follows the cursor. Do not write a second tooltip.

How to use it:

1. Put `data-tag="Part name"` on the part's `<g>` or `<a>` in the SVG.
2. Load `js/cursor-tag.js` on the page. The tag's style is `.cursor-tag` in `css/style.css`.
3. Keep the text to one to three words. A part that is not a link shows its name ("Alternator"). A clickable part may show its action ("Open hood").
4. Add an `aria-label`, since the tag is hidden from screen readers. Parts that are not links also need `role="img"`.

The script also covers touch (tap a part that is not a link) and keyboard focus. It adds `.is-tagged` to the part being named, for highlight styles. A 3D canvas changes its own `data-tag` as the cursor moves over the model.

One exception: when a drawing shows lines and angles for a formula, mark them with the formula's own single-letter symbols (θ, φ, r, d, s, v, ω, F, M, with subscripts such as F₁) and cylinder numbers, coloured to match the formula. Their full names still go in the hover tag. See `oversquare-vs-undersquare` in `extra-engineering.html`, and `primary-and-secondary-forces.html`.

The page title, back button, group buttons and Front / Side / Rear switch are navigation, not labels, and keep their text. So do markings that exist on the real part, such as the number plate, "12 V" on the battery or the numbers on a rev counter.

## Drawing style

- Flat vector art: solid fills, no gradients, no photos. The car, the engine and other 3D models use the same flat colours, with four fixed tones and thin edge lines. One four-door sedan, consistent across pages.
- Use the palette variables and fill classes in `css/style.css`. Page-specific colours go in that page's own CSS file.
- Give every part its own `<g>` with a clear `id`, large and distinct enough to click later.
- Dark ink letters and lines must sit on a light fill. They vanish on the dark page background.

## Writing style

Short, plain sentences that someone without technical knowledge can follow. Say what the part does before how it does it. Explain a technical word the first time. Spelling and units: "petrol", "4-stroke", N, N·m, J, bar, rpm, mm, and commas in thousands (1,860 rpm).

## Adding a component page

1. Clicking the part on the 3D model shows its definition in the side panel, like any other part. An "Explore further" button under the definition opens the page. **Never open a page straight from a click on the model.**
2. To set that up, add `page: "name.html"` to the part in `js/engine-parts.js` or `js/car-parts.js`. The button then appears by itself.
3. Copy the structure of a small page such as `flywheel.html`: `header.head` with the `h1` and a `.back` link, then `main` with one `<section class="chapter" id="...">` for each chapter.
4. Every page except the home page has a "Back to ..." link in its header. Pages from the engine go back to `engine.html`, the engine page to `index.html#engine-bay`, and the transmission and differential pages to `index.html`.
5. With more than one chapter, add a matching `<a href="#...">` in the `.chapters` bar at the top. With one chapter there is no bar.
6. Link to the new page from other pages where they mention the part.
7. Add the page to the map above.

Chapters that compare two things follow the same layout: animation, advantages and disadvantages (`.versus` with `.pros` and `.cons`), then a table. `engine-layouts` is one long page of `.layout` sections instead, with its own `.jump` links. `js/chapters.js` can open a link to any section inside a chapter.

## How the animations work (`js/engine-animation.js`)

- A `.stage` is one animation with its own controls: `.play`, `.speed`, stroke buttons with `data-stop`, and sliders. Everything in a stage is drawn from one crank angle, 0 to 720 degrees.
- A drawing inside it has `data-engine="kind"`. The table `kinds` maps the kind to a function that takes the SVG or canvas and returns a function that draws a given angle. An unknown kind falls back to the plain 4-stroke engine.
- Moving pieces are found with `data-move="name"`. Panels with live numbers have `data-kind`, looked up in `panels`.
- A page can bring its own kinds and panels, as `boostDrawings` and `flywheelDrawings` do. Such a file must load **before** `js/engine-animation.js`, which hands it its helpers.
- With `prefers-reduced-motion` nothing starts moving by itself. Keep that for new animations.

## 3D car (home page)

`index.html` is the car as a 3D model. It uses the same viewer, layout and side panel as the 3D engine, chosen with `data-model="car"` on `.explorer`.

- Names and definitions are in `js/car-parts.js`, shapes in `js/car-model.js`. The engine on the car is built from `js/engine-model.js`, and its outer parts copy their text from `js/engine-parts.js`, so there is one source for both.
- **The engine bay is not a page.** It is the car with its hood open: `index.html#engine-bay`. Clicking the hood ("Open hood" / "Close hood"), the Hood button or the Engine bay group opens it. This is the only part that does something straight from a click.
- Everything else shows its definition in the side panel.
- Front / Side / Rear turns the camera. It does not load a page.
- x is across the car (its left is +), y up from the road, z along it (front is +), in centimetres. Body panels are outlines laid on one shared surface with `onSide` and `onTop`, so neighbouring panels always line up.
- **Panel gaps.** Two panels that meet share one smooth line (`A_SEAM`, `HOOD_SEAM` and so on, made with `seam`). Each panel stops `GAP` short of it with `shift`, gets a folded edge with `lip` or `lipTop`, and a dark seal sits behind the gap (`onSeam`, `onSeamTop`). Do the same for any new panel. Never leave an open gap or trace the two sides by hand.
- **Layout.** The engine sits lengthwise (belt end to the front) and the car is rear-wheel drive: transmission, two-piece drive shaft, differential, then an axle shaft to each rear wheel. The front wheels only steer.
- Front and rear posts are made with `ribbon` from the glass edge and the roof edge, so they keep one width and do not twist.
- `hinge` makes a piece swing with the hood, doors or trunk. Give it to everything fixed to that panel, such as the spoiler, number plate and rear camera on the trunk lid. `clear: true` is for glass.
- The number of parts is written in the hint text in `index.html`. Update it when adding one.

## 3D engine

`engine.html` is a 3D model drawn with plain WebGL, no library. It is a 16-valve inline-4 petrol engine. Five scripts: `js/solid.js` (shape kit), `js/flat-3d.js` (WebGL drawing, camera, and dragging for the small models), `js/engine-parts.js` (names and definitions), `js/engine-model.js` (shapes and how far each travels when taken apart) and `js/model-viewer.js` (camera, clicks, side panel).

- A new part needs an entry in `js/engine-parts.js` and an `add("same-id", ...)` in `js/engine-model.js`. Update the number of parts in the hint text in `engine.html`.
- The crankshaft's and the flywheel's shapes are their own functions, `buildCrankshaft` and `buildFlywheel`, because `js/crank-view.js` also shows them turning on `crankshaft.html` and `flywheel.html`. That viewer takes any model made of pieces that turn around the crank's line, and can take it apart with the stage's `data-apart`.
- Names still show only in the hover tag, or in the side panel once a part is chosen. No labels on the model and no list of parts.

## Flywheel page

The drawings and sums are in `js/flywheel-drawings.js`, which must load after `js/crank-view.js` and before `js/engine-animation.js`. The speed swings, the stall and the dual mass springs are worked out, not drawn by hand, so change the numbers at the top of each part and not the curves.

## Forced induction page

Load order: `js/solid.js`, `js/flat-3d.js`, `js/blowers.js`, `js/turbos.js`, `js/boost-drawings.js`, `js/engine-animation.js`.

- `js/boost-drawings.js` has the flat drawings. The four turbo setups each have a rev counter that can be dragged (`data-engine="rev-meter"`). The numbers on that dial are markings of the real part, so they are allowed.
- **Superchargers** are 3D models from `js/blowers.js`, which also holds the sums for the moving air. Every angle in it that repeats must be a whole number of pockets (90° for the twin-screw, 120° for Roots), or the air drifts out of the grooves.
- **The five turbo types** are 3D models from `js/turbos.js`, which adds them to the models in `js/blowers.js`. The stage's `data-turbo` picks the boost curve that sets how fast the wheels spin. Their exhaust dots are moved step by step (`advance`), not worked out from the angle, because the gas and the wheel speed up at different times.
- The variable twin-scroll gate is shut at low revs and opens once the turbo has spooled up, and the wall also runs before the gate. The types show no wastegate.

## Transmission page

`transmission.html` opens from the transmission on the 3D car. Its own styles are in `css/transmission.css`. It does not load `js/engine-animation.js`. The basics chapter is a flat 2D drawing (`twoGears` in `js/transmission-drawings.js`), and so are the synchronizer in the manual chapter (`js/synchro-drawing.js`) and the shift ratchet in the sequential chapter (`js/ratchet-drawing.js`), and the sums of the planetary set in the automatic chapter (`js/planet-sums.js`). The clutch chapter has flat drawings and 3D models. Everything else is 3D.

- Load order: `js/solid.js`, `js/flat-3d.js`, `js/gear-kit.js` (shapes, meshing sums), `js/gear-view.js` (3D view for many moving parts, cut open), `js/gearboxes.js`, `js/clutches.js`, `js/clutch-parts.js` (what each part of a clutch does, and the box that shows it), `js/gear-parts.js` (the same texts for all other models), `js/synchro-drawing.js`, `js/ratchet-drawing.js`, `js/clutch-drawings.js` (flat drawings and graphs), `js/shift-speed.js` (the velocity from gear to gear with a dual-clutch and a manual), `js/gear-teeth.js` (straight-cut and helical gears), `js/converter-oil.js`, `js/automatics.js`, `js/planet-equations.js`, `js/planet-sums.js`, `js/gear-ways.js`, `js/chapters.js`, `js/transmission-drawings.js`. The chapters come before the drawings, so that a chapter is already hidden when its 3D picture is given back.
- **Two separate buttons.** `.play` (Pause and Play) only stops and starts all movement. `data-resume` ("Resume animation") goes on with the steps after a click on one of them, or after the pedal was used, and is switched off while the steps run. The complete 6-speed has no such button.
- A `.stage` with `data-rig="name"` shows one model. The attributes for pickers, sliders, steps and values are listed at the top of `js/transmission-drawings.js`.
- **Nothing stands beside an animation.** The drawing takes the full width. Pickers (`.pickers`, `.gate-row`), steps, controls and values are under it. `--text` keeps room for the longest step text, so nothing below moves. If the step titles of a gear change don't fit in one row, only their numbers stay.
- **A Speed slider only in the torque converter.** The user had it removed everywhere, and later asked for one there. `data-pace` on a stage sets how fast it plays.
- **Moving oil only in the torque converter.** The user had the oil dots removed from the clutches, and later asked for a simulation in the converter. `js/converter-oil.js` works out the flow from the speeds and the vane angles, and the turning force, the loss and the free stator follow from it. The vanes of the 3D model, the flat picture and the oil all use the angles in `WHEELS`. Change those, not the numbers on the page. The oil is drawn as dots, not as lines, and never shines through other parts: the user asked for both. "The way of the oil" (`roundChart`) is the upper half cut through, kept simple on purpose: only the oil is bright, and it shows only the way round the ring. It shares its outlines (`SECTION`, `outline`) with the 3D model.
- The housing of the converter carries painted stripes, one wider than the others, because a smooth shell doesn't show that it turns. The user asked for them. The flexplate has its sizes in `FLEX`. "Only the blades and the oil" (`data-only`) hides the shells of pump and turbine too, and shows the full circle instead of a half: the user wants to see just the blades and the dots there.
- **"The lock-up clutch" and "Why the pump is at the back" are text only.** Both had a drawing with steps, and the user had them removed. The second gives the two reasons the user chose: the pump is the rear half of the shell, and the lock-up clutch fits between turbine and cover.
- The lock-up plate of the 3D model and of "The way of the oil" has its sizes in `LOCK` and `SECTION` (`js/converter-oil.js`). When it grips, the engine slows down to the turbine, because the car keeps its speed.
- **Nothing spins in the clutch chapter.** The user wants to see what moves when the clutch opens and closes, and the spinning hides that. The numbers still show both speeds, and the text says that the spinning is left out. In the gearboxes the gears do turn, because their speed and direction are the point.
- **Models that are cut open are cut in half**, straight through the shaft (`HALF` in `js/gearboxes.js`), not with a quarter taken out. Parts beside the shaft that would float in front of the cut are cut too. In the complete 6-speed, the gears, the planets' pins, the parking pawl and the three shafts are whole (`whole` in `sixSpeed`), because the user wants to see every gear fully. Drums, clutches and the gears' sleeves stay cut. In the CVT, the gears and the planet carrier are whole too, and the front of the carrier is only a ring with arms, so that the planets stay in sight. Its smooth turning parts carry white stripes (`painted`), because the user couldn't tell whether they turn. The fixed case walls have none, and keys lock them to the housing.
- Every model stands in the middle of its picture, from every side and taken apart. `framed` in `js/gearboxes.js` works that out from the parts that are drawn, so don't set the places by hand. `spreadOut` calls it and takes the ends of the movement.
- **A click on a part opens a box** at the right edge of the screen, or under the drawing where the screen is narrow. It must never make the drawing smaller. This happens where the drawing's holder has the class `has-parts`. Every part name needs a text in `js/clutch-parts.js` or `js/gear-parts.js`.
- **An introduction starts with what the thing is**, then says how its parts help. The why comes in the blocks at the end of the section.
- The clutch graphs and numbers are worked out in `js/clutch-drawings.js` and `js/clutches.js`: cushion springs, damper springs, dry and wet faces, number of plates. Change the numbers at the top of each, not the curves. `plot` draws a graph again when its width changes, so that its letters keep their size.
- **The graph in the dual-clutch chapter stands still.** It compares the velocity with that of a manual, with the gears along the bottom, as the user asked (it showed the power before). `js/shift-speed.js` works it out for one car with the same engine and gears. Both change at the same moment, so that the gears below are right for both lines, and only the change itself differs. The dual-clutch line has the colours of `HALVES`, and the thin white line of the manual lies on top. The user had red filling in the gaps and a thicker, shifted manual line taken out again.
- **The gear teeth chapter** compares straight-cut gears (yellow) and helical gears (blue), in 3D and rolled out flat. Both use the sizes at the top of `js/gear-teeth.js`. The flat drawing works out where the teeth touch (`touching`) from those, so never move the white lines by hand. Don't write that straight teeth are stronger: at the same size they usually carry a little less.
- **Never set a gear's angle or speed by hand.** Everything follows from the tooth counts through `meshed`, `inRing`, `sunFrom` and `ratioOf`. One pair of gears turns the output against the input, so `ratioOf` is negative there.
- **A gear change is a list of steps**, made by `plan(from, to)`: title, text, time, and what the state goes to. `align` turns a shaft a little so the teeth meet before a collar slides in. One player runs all types.
- In the synchronizer, **yellow is the output gear and never changes its speed. Blue is the input shaft from the engine and speeds up to match it.** The output gear spins freely on the input shaft and reaches the output shaft through another gear, which isn't drawn. The user corrected this three times. No dark marks on the turning parts: the user had them removed.
- In the shift ratchet, a pawl is only lifted where the drum or the guide plate pushes it up (`pawl`). Change the shapes, not the angles. The lever turns the drum only on its way out from the middle, in the drawing and on the 3D model.
- **The sums of the planetary set** follow the video transcript and pictures in `resources/`, which belong to the user. "Where the ratios come from" and "From the planet to the ring" lead to the Willis equation, and "Three ratios from one equation" uses it. In the first two, every step moves the gears (`js/planet-sums.js`) and then works out its equation right below them, line by line (`js/planet-equations.js`, where the texts are too). The user wants every step of the sums and every formula that is put in, as part of the drawing and not as a section of its own, and nothing said twice. Each part keeps its own colour in the drawing and in the formulas (sun yellow, planet blue, carrier green, ring red), unlike in the 3D model. The tooth counts come from `PLANET` in `js/automatics.js`, and the checks put them into every line.
- The engine is in front (+z) in every gearbox, so **the driver's left is +x**. The gear lever of the manual leans there for 1st and 2nd.
- Manual and automated manual are one model, `manual(automated)`. **The complete 6-speed is the Allison 1000**, which the user asked for: three simple planetary sets in a chain (carrier 1 is ring 2, carrier 2 is ring 3, carrier 3 is the output), clutches C1 and C2, brakes C3 to C5. The tooth counts in `SETS` are those of the real gears and give its published ratios. The sets stand further apart than in the real one, so that you can see into them.
- Yellow carries the power, blue is held still, grey turns freely. Only the complete 6-speed has its own colours (`SIGNAL`), chosen by the user: green is driven, red is held still, blue is the output. The housing is grey there, so that red only marks what a brake or the pawl holds. In the dual-clutch, each clutch and all it controls has its own colour (`HALVES` in `js/gearboxes.js`), as the user asked: clutch 1 yellow, clutch 2 blue. Bright carries the power, dull turns along, a pale collar is locked and waiting, and what both share is grey.
- **The steps of a gear follow the ways through the gearbox.** Each way from the input to the output gets its own step, and only its parts are green then (`GEARS` in `js/automatics.js`, texts included). `js/gear-ways.js` shows the same ways as lines of parts under the steps, with the speed of each part (`SPEEDS`, the input shaft is 1.00). The user first had shares of the power there and wanted speeds instead, and had the tables of what each planetary set does to the power removed. In 5th, the third way runs from sun 1 to ring 2, because that sets the speed of ring 2, though the power goes the other way. Sets, suns, rings and carriers are called by their number there ("sun 3"), as on the model. The user wants detail.
- **Everything in the 6-speed is manual.** The user had "Run through all gears", "Resume animation", the steps that follow by themselves, the steps about the change itself and the graph of the pull at the wheels removed there. Its steps (`explain` in `sixSpeed`) only explain the picked gear, and a picked gear always shows the last one. The movement (`moves`) has no text, takes 2.4 s at most, and never waits for an old change. The circles beside the gears say which clutches and brakes are engaged.
- The parking pawl's tooth sits in a notch in Park and hangs clear in every other position. Its shape and way are in `PARK` in `js/automatics.js`.
- Closed chapters give their 3D pictures back (`sleep`), because browsers allow only a few at once.
- `window.transmissionStages` gives you the models in the browser console, by rig name.

## Differential page

`differential.html` opens from the differential on the 3D car. It works like the transmission page: same stylesheet, same `js/transmission-drawings.js`, same rules for drawings, boxes and buttons.

- Load order: `js/solid.js`, `js/flat-3d.js`, `js/gear-kit.js`, `js/gear-view.js`, `js/gearboxes.js`, `js/clutch-parts.js`, `js/gear-parts.js`, `js/differential.js` (the 3D models: `open`, `wheels`, `ice`, `lsd`, `iceLimited`, `geared`, `iceGeared`, `viscous`, `iceViscous`), `js/corner-drawing.js` (the flat drawings: `corner`, `balance`, `ramps`, `chain`, `shear`), `js/chapters.js`, `js/transmission-drawings.js`.
- `js/transmission-drawings.js` runs on two pages that load different models. So every entry in its tables is a function that is only called when the page has that drawing.
- **Blue is the left wheel, green the right wheel, orange the spider gears**, in every drawing, sum and key of the page.
- All speeds follow from the case and the left wheel (`turnsOf`). The ring gear is always the average of both wheels.
- **"How an open differential is built" follows a picture from the user** (`resources/`): a close-up of the teeth, with arrows where the spider gear meets the side gears. v rotate points the same way on both sides, v spin points forwards on the left and backwards on the right, and ω rotate and ω spin show what causes them. The arrows are as long as their speed is high (`SUM`) and stand at the spider gear that is seen best. The symbols are `marks` in `js/gear-view.js`. The ring gear may run out of this picture, and only half of it and two arms of the case are shown, so that the arrows stay in sight. The user first had steps that put the differential together here, then arrows around the axle shafts, and wanted neither.
- The user wanted a speed slider for each wheel instead of one for steering. The model with the wheels and the flat drawing below it share both speeds (`SPEEDS` in `js/differential.js`), and their sliders move together (`data-share`).
- **An open differential always gives both wheels the same push.** So on ice the weaker wheel sets the limit, and more throttle only spins it (`pushes`). Only the throttle slider changes that model: the user had its steps and "Resume animation" removed. The weight and the grip are in `ICE`. Grip is a typical value, not a measured one. The checks compare the numbers in the texts with these.
- **The clutch-type LSD** has the gears of the open differential and a clutch pack behind each side gear (`LSD` and `packAt` in `js/differential.js`). The 3D models and the flat drawing of the ramps (`ramps`) use the same sizes. Friction plates have the colour of their wheel, pressure rings are yellow. The plates are drawn apart and move too far, and the page says so. On ice, `limited` works out the push: the plates pass on that of the springs and a share of the whole push. Both are typical values. It is compared with the open differential (`pushes`) for the same throttle.
- **The geared LSD** follows the layout in Torsen's patents: three pairs of planet gears in pockets, each with a long toothed part, a neck and a toothed end, and the two of a pair mesh at both outer ends (`GEARED`, `CELL`, `planetTurns`). Planets have a paler tone of their side's colour. All teeth are cut as one screw, or they would only fit at one place. `chain` shows one pair rolled out. It gives the road wheel `bias` times the push of the other, so nothing if that one is in the air.
- **The viscous LSD** has its plates between the case and the right side gear only (`VISCOUS`). `oilPush` grows with the square root of the speed difference. The oil isn't drawn in the 3D model, and the page says so.
- All three LSDs are shown on the same ice, and compared with the open differential (`SUMS`). What the engine pushes too much spins the wheel in the same way for all (`spare`). The bias of 3, the 200 N at 100 rpm and the values of the clutch-type are examples, not measured ones.
- "Why off-road vehicles can lock their differentials" is small and text only, as the user asked.
- **No "Take apart" slider on this page.** The user had it removed from every model here.
- The cone-shaped gears come from `bevel`. Their points all lie in the middle of the differential, or they would not mesh. The case is cut in half through the axle, and everything else is whole.

## Checking your work

The checks need Node 22 or newer and Chrome, nothing to install. They open the pages from disk in a hidden browser. Set `CHROME` to the program if it isn't found. Extensions are turned off in it: one that opens a tab of its own would push the page into the background, where Chrome slows it to one frame a second and moving things seem to stand still.

- `node tests/run.js` runs everything, several checks at a time. Do this before every commit.
- `node tests/run.js flywheel` runs only the checks with that word in their name. Use this while you work.
- `node tests/look.js "transmission.html#manual" <folder> 1440 "[data-rig=manual]"` takes pictures. **Always look at pictures of what you changed**, at 1440 and 375 wide. Most mistakes here are visible ones that raise no error, and the checks can't see an ugly or wrong drawing. Keep the pictures outside the project.

What they cover, in `tests/checks/`:

| File | Checks |
|---|---|
| `source.js` | links, chapters and pages that exist, "Back to ..." links, no gradients, page map in this file |
| `pages.js` | every page: six window sizes, all sliders and buttons, a full turn of the crank, play and pause, hover names, reduced motion |
| `models.js` | every part of the car and engine has a shape and a text, the number in the hint text, clicks, Explore further, Back |
| `transmission.js` | every gear button, a 6-speed that shows the last step of a picked gear at once, with gears picked quickly and circles that tell the truth, the sums in basics, closed 3D pictures given back |
| `clutch.js` | the sums behind the clutch graphs, that nothing spins |
| `drawings.js` | every drawing of the transmission page and the differential page: a text for every part, the box that opens on a click, nothing beside the drawing, room for the step texts, drawings in the middle, cut in half, no two faces in the same place, flat pictures that go on moving when the 3D model above them is out of sight |
| `gears.js` | every gear change worked through without a browser: ratios, teeth that fit, never two gears locked, a synchronizer that blocks until the speeds are the same, a shift lever that comes back without the drum, a lock-up plate that comes up to the cover, the ratios and the clutch table of the Allison 1000, the speed of every part in it, the colours of the two halves of the dual-clutch, the graph of its velocity beside that of a manual, where straight and slanted teeth touch, a parking pawl that holds only in Park, a planet that rolls without slipping, every line of the planetary equations, and oil that behaves as in a real converter and never runs through a vane |
| `differential.js` | the ways of the wheels in a bend, cone-shaped gears that mesh at every angle, the ring gear as the average of both wheels, equal push, the limit of the ice, arrows at the teeth that fit the sums, the numbers in the texts, speed sliders that move both drawings, and a limited-slip differential whose plates never run into each other, whose pin stays on the ramps, and whose push on ice fits the sums, a geared one whose slanted teeth mesh all along, and a viscous one whose oil only pushes while the speeds differ |

A new page is picked up by itself. Give a new kind of sum or model its own check, and break it on purpose once to see that the check notices.

After a change to a shared file such as `engine.css`, `engine-animation.js`, `solid.js`, `flat-3d.js` or a model, look at the other pages that use it too.

Mistakes made before, so watch for them:

- Two parts of a 3D model with a face in exactly the same place show through each other in patches. Leave about 0.03 cm between them (`GAP` in `js/gearboxes.js`).
- A 3D shape with its corners in the wrong order looks inside out.
- Dots spread with one simple sequence for two directions end up on a line. Use a different sequence for each.
- A gear train with the wrong sign turns the output backwards. Look at the direction, not only at the ratio.
- Git on Windows warns that LF will be replaced by CRLF. That is harmless.
