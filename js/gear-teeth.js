// The gear teeth chapter on transmission.html: straight-cut and helical gears. Load js/gearboxes.js and js/clutch-drawings.js first.
// - pairs: the 3D model, with one pair of each kind on the same two shafts.
// - meeting: the flat drawing, in which the rims are rolled out and the lines move along which the teeth touch.
// Both use the same gears. TEETH and the sizes in mm are those of a car. The 3D model is drawn at twice the size.
const GearTeeth = (() => {
  const { RAD, range, clamp, gear, rod, meshed, spinZ } = GearKit, { make, runs } = ClutchDrawings;
  const TEETH = [18, 24], MODULE = 2.5, WIDTH = 14, SLANT = 30, PRESS = 20; // PRESS: the usual angle at which teeth push, in degrees
  const KINDS = { straight: "#f2ae1c", helical: "#3f9cf0" };

  /* ---------- The 3D model ---------- */
  const pairs = () => {
    const parts = [], add = (...of) => { parts.push(Gearboxes.part(...of)); return parts.at(-1); };
    const r = TEETH.map((n) => n * MODULE / 10), apart = r[0] + r[1], half = WIDTH / 10, AT = 4.6, LONG = 9, slope = Math.tan(SLANT * RAD);
    const shafts = ["Driving shaft", "Driven shaft"].map((name) => add(name, Gearboxes.C.shaft, rod("z", 1.1 - Gearboxes.GAP, -LONG, LONG)));
    const gears = [["Straight-cut gear", KINDS.straight, 0, AT], ["Helical gear", KINDS.helical, slope, -AT]].map(([name, color, slant, z]) =>
      r.map((q, i) => ({ z, part: add(name, color, gear(TEETH[i], q, -half, half, { bore: 1.1, slant: i ? -slant : slant, web: [q * 0.78, 1.9, 0.45] })) }))); // two gears that mesh lean opposite ways
    const state = { a1: 0, w1: 32 };
    const pose = (S) => {
      const turns = [S.a1, meshed(90, TEETH[0], S.a1, TEETH[1])];
      shafts.forEach((p, i) => { p.place = spinZ(turns[i], 0, i * apart, 0); });
      gears.forEach((pair) => pair.forEach(({ part, z }, i) => { part.place = spinZ(turns[i], 0, i * apart, z); }));
    };
    return Gearboxes.spreadOut({ state, pose, angles: ["1"], tie: () => {}, says: () => ({}), model: { look: { yaw: 1.05, pitch: 0.2 }, parts } },
      (name) => [0, 0, { "Straight-cut gear": 9, "Helical gear": -9 }[name] ?? 0]);
  };

  /* ---------- How the teeth meet ---------- */
  // Teeth touch only in a narrow zone between the two gears. Its length along the movement follows from the sizes of the gears.
  // Measured in steps from one tooth to the next, it says how many teeth of a straight-cut gear touch on average.
  const STEP = Math.PI * MODULE * Math.cos(PRESS * RAD); // from one line of contact to the next, in mm
  const ZONE = (() => {
    const [a, b] = TEETH.map((n) => { const q = n * MODULE / 2, base = q * Math.cos(PRESS * RAD); return Math.sqrt((q + MODULE) ** 2 - base ** 2) - q * Math.sin(PRESS * RAD); });
    return (a + b) / STEP;
  })();
  const lean = (slant) => WIDTH * Math.tan(slant * RAD) / (Math.PI * MODULE); // how many steps one end of a tooth is ahead of the other
  // The teeth that touch at one moment. phase counts the teeth that have gone by. Each one: its number, and the part of its width
  // that touches, from 0 to 1. long: all lines of contact together, in mm
  const touching = (slant, phase) => {
    const ahead = lean(slant), first = phase - Math.floor(phase), lines = [];
    for (let k = 0; first + k - ahead < ZONE; k++) {
      const s = first + k, from = ahead ? clamp((s - ZONE) / ahead) : 0, to = ahead ? clamp(s / ahead) : s < ZONE ? 1 : 0;
      if (to > from) lines.push({ k, from, to });
    }
    const along = WIDTH / Math.cos(Math.atan(Math.tan(slant * RAD) * Math.cos(PRESS * RAD)));
    return { lines, long: lines.reduce((sum, l) => sum + (l.to - l.from) * along, 0) };
  };
  const sidePush = (slant, drive) => drive * Math.tan(slant * RAD);

  const meeting = (stage, calm) => {
    const WIDE = 640, HIGH = 176, EDGE = 20, UNIT = (HIGH - 2 * EDGE) / WIDTH, step = STEP * UNIT, left = (WIDE - ZONE * step) / 2, BODY = 0.5, LINE = 0.12; // how much of a step a tooth and a line of contact fill
    const svgs = [...stage.querySelectorAll("svg[data-touch]")], slider = stage.querySelector("[data-set=slant]"), outs = (key) => stage.querySelectorAll(`[data-out=${key}]`), groups = [];
    const views = svgs.map((svg) => {
      const kind = svg.dataset.touch, named = (name, cls, d = "") => { const g = make("g", { "data-tag": name, role: "img", "aria-label": name }, svg); groups.push(g); return make("path", { class: cls, d }, g); };
      make("path", { class: "bay-floor", d: `M0 0H${WIDE}V${HIGH}H0Z` }, svg);
      named("Gear rim", `rim is-${kind}`, `M0 ${EDGE}H${WIDE}V${HIGH - EDGE}H0Z`);
      named("Contact zone", "touch-zone", `M${left} 0H${left + ZONE * step}V${HIGH}H${left}Z`);
      make("path", { d: `M${left} ${EDGE}H${left + ZONE * step}V${HIGH - EDGE}H${left}Z` }, make("clipPath", { id: `touch-${kind}` }, svg)); // cuts the ends of the lines flush
      return { kind, teeth: named("Tooth", `rim-tooth is-${kind}`), lines: named("Line of contact", "touch-line") };
    });
    views.forEach(({ kind, lines }) => lines.setAttribute("clip-path", `url(#touch-${kind})`));
    let phase = 0.3;
    const draw = () => {
      for (const { kind, teeth, lines } of views) {
        const slant = kind === "helical" ? Number(slider.value) : 0, ahead = lean(slant), now = touching(slant, phase), first = phase - Math.floor(phase);
        const at = (k, w) => `${(left + (first + k - ahead * w) * step).toFixed(1)} ${(HIGH - EDGE - w * (HIGH - 2 * EDGE)).toFixed(1)}`; // the side of a tooth that pushes, w of the way across
        const some = Math.ceil(left / step) + 1;
        teeth.setAttribute("d", range(2 * some + 6, (i) => i - some).map((k) => `M${at(k, 0)}L${at(k, 1)}L${at(k - BODY, 1)}L${at(k - BODY, 0)}Z`).join(""));
        lines.setAttribute("d", now.lines.map(({ k, from, to }) => `M${at(k, from)}L${at(k, to)}L${at(k - LINE, to)}L${at(k - LINE, from)}Z`).join(""));
        outs(kind).forEach((el) => { el.textContent = `${Math.round(now.long)} mm`; });
      }
    };
    const leant = () => {
      const slant = Number(slider.value);
      outs("slant").forEach((el) => { el.textContent = `${slant}°`; });
      outs("side").forEach((el) => { el.textContent = `${Math.round(sidePush(slant, 1000))} N`; });
      draw();
    };
    slider.addEventListener("input", leant);
    leant();
    runs(svgs[0], stage.querySelector(".play"), calm, (dt) => { phase = (phase + dt * 0.4) % 1; draw(); });
    explainDrawing(stage.querySelector(".has-parts"), svgs, groups, TEETH_PARTS);
  };

  return { pairs, meeting, touching, sidePush, lean, TEETH, MODULE, WIDTH, SLANT, ZONE, KINDS };
})();
