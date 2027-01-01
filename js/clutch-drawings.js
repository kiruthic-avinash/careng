// The flat drawings and graphs of the clutch chapter on transmission.html. js/transmission-drawings.js hands them their
// stage. Load js/gear-kit.js, js/clutches.js and js/clutch-parts.js first.
// - bite: the graph under the clutch disc. - damper: the damper springs at work, and the power that gets past them.
// - surfaces: a close-up of lining and steel, dry and with oil. - grip: how many plates a dry or a wet clutch needs.
const ClutchDrawings = (() => {
  const { clamp, mix, range, polar, splined, RAD } = GearKit, { bite: held, BITE } = Clutches;
  const SVG = "http://www.w3.org/2000/svg";
  const make = (tag, attrs, into) => { const el = document.createElementNS(SVG, tag); for (const k in attrs) el.setAttribute(k, attrs[k]); into?.append(el); return el; };
  const write = (svg, x, y, text, more) => { make("text", { x, y, ...more }, svg).textContent = text; };
  const line = (points) => points.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join("");
  const count = (n) => Math.round(n).toLocaleString("en-US");

  // A graph that is drawn again whenever its width changes, so that its letters keep their size. draw gets the width and
  // returns what has to follow the numbers. The function returned here does that part again.
  const plot = (svg, high, draw) => {
    let follow = null;
    svg.style.height = `${high}px`;
    const again = () => {
      const wide = svg.clientWidth;
      if (!wide) return;
      svg.setAttribute("viewBox", `0 0 ${wide} ${high}`);
      svg.replaceChildren();
      follow = draw(wide);
      follow();
    };
    new ResizeObserver(again).observe(svg);
    return (all) => (all ? again() : follow?.());
  };
  // The two axes, and a dashed line with its value for every step up
  const frame = (svg, { L, R, T, B }, steps) => {
    steps.forEach(([y, text]) => { make("path", { class: "grid", d: `M${L} ${y}H${R}` }, svg); write(svg, L - 10, y + 5, text, { "text-anchor": "end" }); });
    make("path", { class: "zero", d: `M${L} ${B}H${R}M${L} ${B}V${T}` }, svg);
  };

  // Calls move(seconds) for every picture while the drawing is on the screen and its button says so
  const runs = (svg, button, calm, move) => {
    let playing = !calm, seen = false, last = 0;
    const tick = (time) => {
      if (!seen || !playing) { last = 0; return; }
      if (last) move(Math.min((time - last) / 1000, 0.05));
      last = time;
      requestAnimationFrame(tick);
    };
    const start = () => { button.textContent = playing ? "Pause" : "Play"; if (seen && playing && !last) requestAnimationFrame(tick); };
    button.addEventListener("click", () => { playing = !playing; start(); });
    new IntersectionObserver(([entry]) => { seen = entry.isIntersecting; start(); }).observe(svg);
    start();
  };

  /* ---------- Grip while the plate comes down on the disc, with and without cushion springs ---------- */
  const bite = (svg) => {
    let S = {}, says = { depth: 0, torque: 0 };
    const again = plot(svg, 230, (wide) => {
      const box = { L: 78, R: wide - 24, T: 12, B: 200 }, END = 0.9, x = (mm) => mix(box.L, box.R, mm / END), y = (m) => mix(box.B, box.T, m / 340);
      frame(svg, box, [100, 200, 300].map((m) => [y(m), `${m} N·m`]));
      (wide < 520 ? [0, 0.4, 0.8] : [0, 0.2, 0.4, 0.6, 0.8]).forEach((mm) => write(svg, x(mm), box.B + 22, mm ? `${mm} mm` : "Touch", { "text-anchor": "middle" }));
      const lines = [true, false].map((cushion) => make("path", { class: "curve " + (cushion ? "turbo" : "blower"), d: line(range(181, (i) => { const mm = END * i / 180; return [x(mm), y(held(mm, cushion).torque)]; })) }, svg));
      const dot = make("circle", { r: 6 }, svg);
      return () => {
        const soft = S.cushion !== "no";
        lines.forEach((el, i) => el.classList.toggle("is-faint", soft === !!i));
        dot.setAttribute("class", soft ? "turbo" : "blower");
        dot.setAttribute("cx", x(says.depth));
        dot.setAttribute("cy", y(says.torque));
      };
    });
    return (state, numbers) => { S = state; says = numbers; again(); };
  };

  /* ---------- Damper springs ---------- */
  // A 4-cylinder engine at a gentle cruise. It fires twice a turn. Each beat makes the flywheel, and the outside of the disc
  // with it, run ahead a little and fall back. The gearbox behind the springs is a weight that would rather turn steadily.
  // beats: how hard the pushes swing, as [times the firing beat, N·m]. Inertias in kg·m², stiff in N·m a degree.
  const DAMPER = { mean: 40, beats: [[1, 300], [2, 130]], flywheel: 0.14, gearbox: 0.012, stiff: 8, damping: 0.2 };
  // Where everything is at one moment. beat counts the pushes. Angles in degrees, away from a perfectly steady shaft; power in kW.
  const damped = (rpm, beat, sprung = true) => {
    const { mean, beats, flywheel, gearbox, stiff, damping } = DAMPER, own = Math.sqrt(stiff / RAD / gearbox), turn = rpm * Math.PI / 30;
    let outside = 0, inside = 0, torque = mean;
    for (const [times, push] of beats) {
      const w = 2 * turn * times, q = w / own, a = 2 * Math.PI * beat * times, jolt = push / flywheel; // jolt: rad/s² of the outside
      // A weight on a spring that is shaken at the other end: how much of the shake arrives, and how late
      const real = 1 - q * q, side = 2 * damping * q, size = real * real + side * side;
      const [u, v] = sprung ? [(real + side * side) / size, (side * real - side) / size] : [1, 0];
      const moved = u * Math.cos(a) - v * Math.sin(a);
      outside -= jolt / (w * w) * Math.cos(a) / RAD;
      inside -= jolt / (w * w) * moved / RAD;
      torque += gearbox * jolt * moved;
    }
    return { outside, inside: inside - (sprung ? mean / stiff : 0), torque, power: torque * turn / 1000 };
  };
  const swing = (rpm, sprung) => { const all = range(120, (i) => damped(rpm, i / 120, sprung).torque); return (Math.max(...all) - Math.min(...all)) / 2 / DAMPER.mean; };

  const damper = (stage, calm) => {
    const svg = stage.querySelector("[data-beats]"), graph = stage.querySelector("[data-power]"), slider = stage.querySelector("[data-set=rpm]"), button = stage.querySelector(".play"), picks = [...stage.querySelectorAll("[data-sprung]")], outs = Object.fromEntries([...stage.querySelectorAll("[data-out]")].map((el) => [el.dataset.out, el]));
    const CM = 17, LARGER = 4, HALF = 17, SHOWN = 4; // the shake is drawn this many times larger, windows are twice HALF degrees wide, the graph holds this many pushes
    const at = (r, deg) => { const [x, y] = polar(r * CM, deg); return `${x.toFixed(1)} ${(-y).toFixed(1)}`; };
    const circle = (r) => `M${-r * CM} 0a${r * CM} ${r * CM} 0 1 0 ${2 * r * CM} 0a${r * CM} ${r * CM} 0 1 0 ${-2 * r * CM} 0Z`;
    const slice = (r0, r1, a0, a1) => `M${at(r1, a0)}A${r1 * CM} ${r1 * CM} 0 0 0 ${at(r1, a1)}L${at(r0, a1)}A${r0 * CM} ${r0 * CM} 0 0 1 ${at(r0, a0)}Z`;
    const middle = make("g", { transform: "translate(210 210)" }, svg), groups = [];
    const named = (name) => { const g = make("g", { "data-tag": name, role: "img", "aria-label": name }, middle); groups.push(g); return g; };
    make("path", { class: "bay-floor", d: circle(7.5) }, middle);
    const hub = named("Splined hub"), coils = named("Damper spring"), plate = named("Side plate"), lining = named("Friction lining");
    const windows = (half) => range(6, (i) => slice(3.7, 5.9, i * 60 - half, i * 60 + half)).join("");
    make("path", { class: "damper-hub", "fill-rule": "evenodd", d: circle(6.3) + windows(HALF) + `M${splined(20, 1.65, 1.42).map(([x, y]) => `${(x * CM).toFixed(1)} ${(-y * CM).toFixed(1)}`).join("L")}Z` }, hub);
    make("path", { class: "alloy-shade", "fill-rule": "evenodd", d: circle(7.5) + circle(2.9) + windows(HALF) }, plate);
    make("path", { class: "lining", d: range(24, (i) => slice(7.6, 11.4, i * 15 - 6.9, i * 15 + 6.9)).join("") }, lining);
    const wires = range(6, () => make("path", { class: "damper-coil" }, coils));
    make("path", { class: "damper-mark", d: `M${at(7.9, 90)}L${at(11.1, 90)}` }, lining);
    make("path", { class: "damper-mark", d: `M${at(1.9, 90)}L${at(2.7, 90)}` }, hub);
    make("path", { class: "damper-steady", d: `M${at(11.6, 90)}L${at(12.2, 90)}` }, middle);

    let sprung = true, beat = 0;
    const draw = () => {
      const rpm = Number(slider.value), S = damped(rpm, beat, sprung), rest = sprung ? DAMPER.mean / DAMPER.stiff : 0;
      const out = S.outside * LARGER, inn = (S.inside + rest) * LARGER - rest, turned = (el, deg) => el.setAttribute("transform", `rotate(${(-deg).toFixed(2)})`);
      turned(plate, out); turned(lining, out); turned(hub, inn);
      // A spring sits between the trailing edge of the plates' window and the leading edge of the hub's
      wires.forEach((wire, i) => { const from = i * 60 - HALF + out, to = i * 60 + HALF + inn, n = 10; wire.setAttribute("d", `M${range(n + 1, (k) => at(k === 0 || k === n ? 4.8 : k % 2 ? 5.45 : 4.15, mix(from, to, k / n))).join("L")}`); });
      again();
      outs.power.textContent = `${S.power.toFixed(1)} kW`;
      outs.squash.textContent = `${(S.outside - S.inside).toFixed(1)}°`;
    };
    const again = plot(graph, 240, (wide) => { // heights are shares of the average power
      const rpm = Number(slider.value), steady = DAMPER.mean * rpm * Math.PI / 30000, box = { L: 78, R: wide - 12, T: 12, B: 210 };
      const x = (b) => mix(box.L, box.R, b / SHOWN), y = (share) => mix(box.B, box.T, share / 2.1);
      frame(graph, box, [1, 2].map((share) => [y(share), `${(steady * share).toFixed(1)} kW`]));
      range(SHOWN, (i) => write(graph, x(i), box.B + 22, wide < 520 && i ? i + 1 : `Push ${i + 1}`, { "text-anchor": i ? "middle" : "start" }));
      [false, true].forEach((s) => make("path", { class: `curve ${s ? "turbo" : "blower"}${s === sprung ? "" : " is-faint"}`, d: line(range(241, (i) => { const b = SHOWN * i / 240; return [x(b), y(damped(rpm, b, s).torque / DAMPER.mean)]; })) }, graph));
      const now = make("path", { class: "now" }, graph), dot = make("circle", { r: 6, class: sprung ? "turbo" : "blower" }, graph);
      return () => { now.setAttribute("d", `M${x(beat)} ${box.T}V${box.B}`); dot.setAttribute("cx", x(beat)); dot.setAttribute("cy", y(damped(rpm, beat, sprung).torque / DAMPER.mean)); };
    });
    const redraw = () => { // when the speed or the springs change
      const rpm = Number(slider.value);
      again(true);
      outs.rpm.textContent = `${count(rpm)} rpm`;
      outs.swing.textContent = `± ${count(swing(rpm, sprung) * 100)} %`;
      picks.forEach((b) => b.setAttribute("aria-pressed", (b.dataset.sprung === "yes") === sprung));
      draw();
    };
    slider.addEventListener("input", redraw);
    picks.forEach((b) => b.addEventListener("click", () => { sprung = b.dataset.sprung === "yes"; redraw(); }));
    redraw();
    runs(svg, button, calm, (dt) => { beat = (beat + dt * 0.55) % SHOWN; draw(); });
    explainDrawing(stage.querySelector(".has-parts"), [svg], groups, CLUTCH_PARTS);
  };

  /* ---------- Lining on steel, seen very close ---------- */
  // Heights in drawing units, at places along the face. Both faces are the same in the two pictures. The lining's repeats
  // after LONG, so that it can slide on for ever. squash: how far the dry peaks are pushed into each other.
  // film: how far the oil keeps the wet ones apart, measured from where the very highest peaks would meet. Below 0 those still touch.
  const FACES = { wide: 640, step: 2, long: 660, lining: 74, steel: 34, squash: 20, film: -15, open: 40 };
  const jagged = (seed, points, high) => range(points, (i) => { const r = Math.abs(Math.sin((i + 1) * 127.1 + seed * 311.7) * 43758.5453) % 1; return high * (i % 2 ? 0.45 + 0.55 * r : 0.4 * r); });
  const LINING = jagged(3, 34, FACES.lining), STEEL = jagged(8, 42, FACES.steel);
  const heightAt = (points, long, x) => { const n = points.length, at = (((x / long) % 1) + 1) % 1 * n, i = Math.floor(at); return mix(points[i], points[(i + 1) % n], at - i); };
  const PLACES = range(FACES.wide / FACES.step + 1, (i) => i * FACES.step), steelAt = PLACES.map((x) => heightAt(STEEL, FACES.wide + 20, x));
  const liningAt = (slid) => PLACES.map((x) => heightAt(LINING, FACES.long, x - slid));
  const meets = (lining) => Math.max(...lining.map((h, i) => h + steelAt[i])); // how far apart the two faces are when the first peaks meet
  const HIGHEST = Math.max(...range(FACES.long / 2, (i) => meets(liningAt(i * 2))));
  // How the two faces stand at one moment. pressed: 0 apart, 1 with the full force. touching: [first, last] place of every spot where peaks meet.
  const close = (kind, slid, pressed) => {
    const lining = liningAt(slid), apart = (kind === "dry" ? meets(lining) - FACES.squash : HIGHEST + FACES.film) + (1 - pressed) * FACES.open, touching = [];
    lining.forEach((h, i) => { if (h + steelAt[i] <= apart) return; if (touching.at(-1)?.[1] === i - 1) touching.at(-1)[1] = i; else touching.push([i, i]); });
    return { lining, apart, touching };
  };
  const surfaces = (stage, calm) => {
    const svgs = [...stage.querySelectorAll("svg[data-surface]")], slider = stage.querySelector("[data-set=pressed]"), outs = Object.fromEntries([...stage.querySelectorAll("[data-out]")].map((el) => [el.dataset.out, el]));
    const FLOOR = 196, HIGH = 260, groups = []; // the steel's lowest valleys lie at FLOOR
    const views = svgs.map((svg) => {
      const kind = svg.dataset.surface, named = (name, cls) => { const g = make("g", { "data-tag": name, role: "img", "aria-label": name }, svg); groups.push(g); return make("path", { class: cls }, g); };
      make("path", { class: "bay-floor", d: `M0 0H${FACES.wide}V${HIGH}H0Z` }, svg);
      const oil = kind === "wet" ? named("Oil film", "oil-film") : null, lining = named("Friction lining", "lining"), steel = named("Steel plate", "steel"), spots = named("Touching peak", "hot-spot");
      const top = PLACES.map((x, i) => [x, FLOOR - steelAt[i]]);
      steel.setAttribute("d", `${line(top)}V${HIGH}H0Z`);
      return { kind, top, oil, lining, spots };
    });
    let slid = 0;
    const draw = () => {
      const pressed = Number(slider.value) / 100;
      for (const { kind, top, oil, lining, spots } of views) {
        const S = close(kind, slid, pressed), edge = PLACES.map((x, i) => [x, FLOOR - S.apart + S.lining[i]]);
        lining.setAttribute("d", `${line(edge)}V0H0Z`);
        oil?.setAttribute("d", `${line(edge)}${line([...top].reverse()).replace("M", "L")}Z`);
        spots.setAttribute("d", S.touching.map(([a, b]) => { // where the two overlap, down to the places where their edges cross
          const from = Math.max(0, a - 1), to = Math.min(PLACES.length, b + 2), low = edge.slice(from, to), high = top.slice(from, to);
          return `${line(low.map(([x, y], i) => [x, Math.max(y, high[i][1])]))}${line([...high].reverse()).replace("M", "L")}Z`;
        }).join(""));
        outs[kind].textContent = S.touching.length;
      }
    };
    slider.addEventListener("input", draw);
    draw();
    runs(svgs[0], stage.querySelector(".play"), calm, (dt) => { slid = (slid + dt * 45) % FACES.long; draw(); });
    explainDrawing(stage.querySelector(".has-parts"), svgs, groups, CLOSE_UP_PARTS);
  };

  /* ---------- How many plates it takes. Same size and same spring as the single-plate clutch above ---------- */
  const ENGINE = 250, RUB = { dry: BITE.rub, wet: 0.11 };
  const holds = (kind, plates) => 2 * plates * RUB[kind] * BITE.force * BITE.arm;
  const grip = (stage) => {
    const slider = stage.querySelector("[data-set=count]"), kinds = [...stage.querySelectorAll("[data-kind]")], outs = Object.fromEntries([...stage.querySelectorAll("[data-out]")].map((el) => [el.dataset.out, el]));
    let kind = "wet";
    const draw = () => {
      const n = Number(slider.value), most = holds(kind, n), enough = most >= ENGINE;
      kinds.forEach((b) => b.setAttribute("aria-pressed", b.dataset.kind === kind));
      outs.count.textContent = n;
      outs.faces.textContent = 2 * n;
      outs.rub.textContent = RUB[kind].toFixed(2);
      outs.most.textContent = `${count(most)} N·m`;
      outs.verdict.textContent = `${n === 1 ? "One" : n} ${kind} plate${n === 1 ? "" : "s"} can pass on ${count(most)} N·m. The engine gives ${ENGINE} N·m, so the clutch ${enough ? "holds" : "slips"}.`;
      outs.verdict.dataset.state = enough ? "holds" : "slips";
    };
    slider.addEventListener("input", draw);
    kinds.forEach((b) => b.addEventListener("click", () => { kind = b.dataset.kind; draw(); }));
    draw();
  };

  return { bite, damper, surfaces, close, FACES, grip, damped, swing, DAMPER, holds, ENGINE, plot, frame, make, write, line, runs };
})();
