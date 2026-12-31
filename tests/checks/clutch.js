// The clutch chapter of the transmission page, without a browser: the springs, the grip and the damper follow from the
// numbers, and no part of a clutch spins while its steps play. What all models have in common is in tests/checks/drawings.js.
const { read } = require("../browser");

const load = () => {
  const drawings = read("js/transmission-drawings.js"), from = drawings.indexOf("  const Player ="), to = drawings.indexOf("  /* ----------", from);
  const scripts = ["solid", "gear-kit", "gearboxes", "clutches", "clutch-parts", "clutch-drawings"].map((name) => read(`js/${name}.js`)).join("\n");
  return new Function(`${scripts}\nconst { clamp, span, ease, mix } = GearKit;\n${drawings.slice(from, to)}\nreturn { Clutches, ClutchDrawings, Player };`)();
};
const RIGS = { pedal: "dry", disc: "disc", plates: "multi" };

const sums = async (fail) => {
  const { ClutchDrawings: D, Clutches } = load(), near = (what, a, b, off) => { if (!(Math.abs(a - b) <= off)) fail(`${what} is ${a}, it should be ${b}`); };
  // M = n × µ × F × r, as written on the page
  for (let n = 1; n <= 6; n++) for (const [kind, rub] of [["dry", 0.3], ["wet", 0.11]]) near(`grip of ${n} ${kind} plates`, D.holds(kind, n), 2 * n * rub * 5200 * 0.095, 2);
  if (D.holds("dry", 1) < D.ENGINE || D.holds("wet", 2) >= D.ENGINE || D.holds("wet", 3) < D.ENGINE) fail("the page says one dry plate or three wet ones hold the engine");
  // The cushion only delays the grip: pressed flat, both kinds of disc hold the same
  near("grip of the cushioned disc", Clutches.bite(0.8, true).torque, Clutches.bite(0.8, false).torque, 1);
  if (Clutches.bite(0.2, true).torque > 0.2 * Clutches.bite(0.2, false).torque) fail("the cushion springs don't soften the first touch");
  // The diaphragm spring always leans on the pressure plate, and the bearing on its fingers
  const rig = Clutches.disc(), all = (name) => rig.model.parts.filter((p) => p.name === name), ends = (part, from, to, low) => { // the lowest or highest z of the corners between two radii
    let found = low ? Infinity : -Infinity;
    const { r, t } = part.place, f = part.shape.fill;
    for (let i = 0; i < f.length; i += 6) { const R = Math.hypot(f[i], f[i + 1]); if (R >= from && R <= to) { const z = r[2] * f[i] + r[5] * f[i + 1] + r[8] * f[i + 2] + t[2]; found = low ? Math.min(found, z) : Math.max(found, z); } }
    return found;
  };
  for (const cushion of ["yes", "no"]) for (const p of [0, 0.3, 0.6, 1]) {
    rig.pose(Object.assign(rig.state, { p, cushion }));
    const leaf = all("Diaphragm spring")[0];
    near(`diaphragm spring to pressure plate at ${p}`, ends(leaf, 10.9, 11.3), ends(all("Pressure plate")[0], 10.4, 12, true), 0.12);
    near(`release bearing to fingers at ${p}`, ends(all("Release bearing")[0], 2.6, 4.1), ends(leaf, 3.3, 4.1, true), 0.16);
  }
  // The close-up: dry peaks always catch, oil keeps nearly all of them apart and lets the lining glide at one height
  const over = (kind, pressed) => Array.from({ length: 330 }, (_, i) => D.close(kind, i * 2, pressed)), touches = (list) => list.reduce((all, S) => all + S.touching.length, 0) / list.length, rides = (list) => Math.max(...list.map((S) => S.apart)) - Math.min(...list.map((S) => S.apart));
  const dry = over("dry", 1), wet = over("wet", 1);
  if (dry.some((S) => !S.touching.length)) fail("close-up: the dry faces lose touch while pressed together");
  if (!(touches(wet) > 0 && touches(wet) < touches(dry) / 3)) fail(`close-up: ${touches(wet).toFixed(1)} peaks touch in oil and ${touches(dry).toFixed(1)} dry`);
  if (rides(wet) > 0.01 || rides(dry) < 3) fail("close-up: the lining should glide on oil and bump when dry");
  for (const kind of ["dry", "wet"]) if (touches(over(kind, 0))) fail(`close-up: the ${kind} faces touch when the clutch is open`);
  // The damper, against a weight on a spring that is worked through in tiny steps of time
  const P = D.DAMPER, k = P.stiff * 180 / Math.PI, rub = 2 * P.damping * Math.sqrt(k * P.gearbox), dt = 2e-6;
  for (const rpm of [1500, 2000, 4000]) {
    const w = 2 * rpm * Math.PI / 30, sum = (task) => P.beats.reduce((all, [n, push]) => all + task(push / P.flywheel / (n * w), n * w), 0);
    let at = 0, speed = 0, low = Infinity, high = -Infinity;
    for (let t = 0; t < 0.8; t += dt) {
      const jolt = (k * (sum((v, f) => -v / f * Math.cos(f * t)) - at) + rub * (sum((v, f) => v * Math.sin(f * t)) - speed)) / P.gearbox;
      speed += jolt * dt; at += speed * dt;
      if (t > 0.6) { const torque = P.mean + P.gearbox * jolt; low = Math.min(low, torque); high = Math.max(high, torque); }
    }
    near(`swing behind the damper at ${rpm} rpm`, D.swing(rpm, true), (high - low) / 2 / P.mean, 0.01);
    if (D.swing(rpm, true) >= D.swing(rpm, false)) fail(`${rpm} rpm: the damper springs make it worse`);
  }
};

const still = async (fail) => {
  const kit = load();
  for (const [name, build] of Object.entries(RIGS)) {
    const rig = kit.Clutches[build](), S = rig.state, player = kit.Player(rig, () => {});
    const parts = [...rig.model.parts, ...(rig.model.shells ?? [])], seen = new Map(), angle = (part) => (part.place ? Math.atan2(part.place.r[1], part.place.r[0]) / Math.PI * 180 : 0);
    if (rig.angles.length) fail(`${name}: has angles that turn`);
    const moved = new Set(), places = new Map();
    player.play(rig.loop, { loop: true });
    const lasts = rig.loop.reduce((all, step) => all + step.time, 0);
    for (let t = 0; t < lasts * 1.2; t += 0.04) {
      player.tick(0.04); rig.tie(S); rig.run?.(S, 0.04); rig.pose(S);
      for (const part of parts) {
        const a = angle(part), first = seen.get(part) ?? a, place = part.place ? part.place.t.join() + part.place.r.join() : "";
        seen.set(part, first);
        if (Math.abs(((a - first + 540) % 360) - 180) > 1) fail(`${name}: "${part.name}" spins`);
        if (places.has(part) && places.get(part) !== place) moved.add(part.name);
        places.set(part, place);
      }
    }
    if (!moved.size) fail(`${name}: nothing moves during the steps`);
  }
};

module.exports = { "clutch sums": sums, "clutch still": still };
