// Works through every gear change of every gearbox without a browser, a fiftieth of a second at a time:
// the ratios must follow from the teeth, a collar must meet its teeth, and one shaft never has two gears locked.
// "mesh" turns the gears to many angles and measures how far the teeth of neighbours run into each other.
const { read, openBrowser } = require("../browser");

const load = () => {
  const drawings = read("js/transmission-drawings.js"), from = drawings.indexOf("  const Player ="), to = drawings.indexOf("  /* ----------", from);
  if (from < 0 || to < 0) throw Error("Player was not found in js/transmission-drawings.js. This check cuts it out from there.");
  const scripts = ["solid", "gear-kit", "gearboxes", "clutches", "clutch-drawings", "gear-teeth", "converter-oil", "automatics", "synchro-drawing", "ratchet-drawing", "planet-equations", "planet-sums"].map((name) => read(`js/${name}.js`)).join("\n");
  return new Function(`${scripts}\nconst { clamp, span, ease, mix } = GearKit;\n${drawings.slice(from, to)}\nreturn { GearKit, Gearboxes, GearTeeth, Automatics, SynchroDrawing, RatchetDrawing, PlanetSums, PlanetEquations, ConverterOil, Player };`)();
};
const angle = (part) => Math.atan2(part.place.r[1], part.place.r[0]) / Math.PI * 180;
const wrap = (a, step) => a - step * Math.round(a / step); // how far an angle is from the nearest step
const named = (rig, name) => rig.model.parts.filter((p) => p.name === name);

const BOXES = {
  manual: (kit) => kit.Gearboxes.manual(),
  amt: (kit) => kit.Gearboxes.manual(true),
  sequential: (kit) => kit.Gearboxes.sequential(),
  dct: (kit) => kit.Gearboxes.dualClutch(),
  automatic: (kit) => kit.Automatics.sixSpeed(),
  cvt: (kit) => kit.Automatics.cvt(),
};

const changes = (name) => async (fail) => {
  const kit = load(), rig = BOXES[name](kit), S = rig.state, player = kit.Player(rig, () => {});
  const layshafts = ["manual", "amt", "sequential", "dct"].includes(name);
  const locked = () => (name === "dct" ? rig.locked(S) : [rig.lockedIn(S)].filter(Boolean));
  const tooMany = () => {
    if (name === "dct") return [["1", "3", "5", "7"], ["2", "4", "6", "R"]].some((shaft) => rig.locked(S).filter((g) => shaft.includes(g)).length > 1);
    return (name === "manual" || name === "amt") && ["c12", "c34", "c5R"].filter((collar) => Math.abs(S[collar]) > 0.45).length > 1;
  };
  const move = (dt) => {
    player.tick(dt);
    rig.tie(S);
    for (const k of rig.angles) S["a" + k] += S["w" + k] * dt;
    rig.advance?.(S, dt);
    if (!player.busy) rig.settle(S, dt);
  };
  const look = (change) => {
    for (const key in S) if (typeof S[key] === "number" && !Number.isFinite(S[key])) fail(`${change}: ${key} is not a number`);
    rig.pose(S);
    if (tooMany()) fail(`${change}: two gears locked on one shaft`);
    if (!layshafts) return;
    for (const g of locked()) { // the collar's teeth sit between those of the gear it holds
      const gear = named(rig, g === "R" ? "Reverse gear" : "Gear " + g)[0] ?? named(rig, "Input shaft")[0]; // direct 4th
      const off = angle(gear) - angle(named(rig, "Output shaft")[0]);
      const wrong = name === "sequential" ? Math.abs(Math.abs(wrap(wrap(off, 60) - 7.5, 60)) - 26) > 1.2 : Math.abs(wrap(off, 15)) > 0.6; // dogs touch at one side
      if (wrong) fail(`${change}: the teeth of gear ${g} run into the collar`);
    }
  };
  const shift = (from, to) => {
    const steps = rig.plan(from, to, S), change = `${from} to ${to}`;
    if ((rig.explain?.(to) ?? steps).some((step) => !step.title || !step.text)) fail(`${change}: a step has no text`);
    player.play(steps);
    let n = 0;
    while (player.busy && n++ < 4000) { move(0.02); look(change); }
    if (player.busy) fail(`${change}: never ends`);
    S.gear = to;
    for (let i = 0; i < 60; i++) { move(0.03); look(change + ", after"); }
  };

  rig.apply(S, "N");
  S.gear = "N";
  if (rig.start !== "N") player.play(rig.plan("N", rig.start, S), { quick: true });
  S.gear = rig.start;
  for (const from of rig.gears) for (const to of rig.gears) {
    if (from === to) continue;
    if (S.gear !== from) shift(S.gear, from);
    shift(from, to);
    const change = `${from} to ${to}`, free = to === "N" || to === "P";
    if (!free && name !== "cvt") {
      const ratio = rig.ratioOf(to);
      if (Math.abs(rig.says(S).ratio - Math.abs(ratio)) > 1e-6) fail(`${change}: shows ${rig.says(S).ratio}, the teeth give ${ratio}`);
      if (S.wI !== undefined && Math.abs(S.wI / S.wO - ratio) > 0.02) fail(`${change}: turns at ${S.wI / S.wO}, the teeth give ${ratio}`);
    }
    // The automatics keep the output still in P and N. A manual may still be rolling.
    if ((to === "P" || (to === "N" && name !== "manual" && name !== "amt")) && Math.abs(S.wO ?? S.w1) > 1) fail(`${change}: still turning`);
  }
};

/* ---------- Do the teeth fit between each other? ---------- */
const inside = (outline, [x, y]) => {
  let is = false;
  outline.forEach(([a, b], i) => { const [p, q] = outline.at(i - 1); if ((b > y) !== (q > y) && x < (p - a) * (y - b) / (q - b) + a) is = !is; });
  return is;
};
const toEdge = (outline, [x, y]) => Math.min(...outline.map(([a, b], i) => {
  const [p, q] = outline.at(i - 1), t = Math.max(0, Math.min(1, ((x - a) * (p - a) + (y - b) * (q - b)) / ((p - a) ** 2 + (q - b) ** 2 || 1)));
  return Math.hypot(a + t * (p - a) - x, b + t * (q - b) - y);
}));
const mesh = async (fail) => {
  const kit = load(), { Gearboxes, Automatics } = kit, ALLOWED = 0.15; // share of the tooth size. Drawn teeth are a little simplified.
  const outline = (part, teeth, size, ring) => {
    const a = angle(part) * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), [x, y] = part.place.t;
    return kit.GearKit.toothed(teeth, teeth * size / 2, ring).map(([u, v]) => [u * c - v * s + x, u * s + v * c + y]);
  };
  const near = (rig, name, z) => named(rig, name).reduce((a, b) => (Math.abs(b.place.t[2] - z) < Math.abs(a.place.t[2] - z) ? b : a));
  // pairs: [part, teeth, part, teeth, true when the second is a ring with teeth inside]
  const test = (name, rig, size, pairs) => {
    for (let i = 0; i < 40; i++) {
      for (const k of rig.angles) rig.state["a" + k] = (i * 137.5 + k.charCodeAt(0) * 41) % 360;
      if (rig.state.aR !== undefined || name === "cvt") rig.state.aR = (i * 97.3) % 360;
      rig.pose(rig.state);
      for (const [p, teethP, q, teethQ, ring] of pairs(rig)) {
        const P = outline(p, teethP, size), Q = outline(q, teethQ, size, ring);
        const deep = Math.max(0, ...P.filter((v) => inside(Q, v) !== !!ring).map((v) => toEdge(Q, v)), ...Q.filter((v) => inside(P, v)).map((v) => toEdge(P, v))) / size;
        if (deep > ALLOWED) fail(`${name}: ${p.name} (${teethP}) and ${q.name} (${teethQ}) run into each other`);
      }
    }
  };
  const one = (rig, name) => named(rig, name)[0];
  test("manual", Gearboxes.manual(), 16 / 54, (r) => [
    ...[["1", 15, 39, -4.9], ["2", 22, 32, 2.1], ["3", 28, 26, 5], ["5", 35, 19, -14.9]].map(([g, a, b, z]) => [near(r, "Layshaft gear", z), a, one(r, "Gear " + g), b]),
    [one(r, "Input shaft"), 22, one(r, "Layshaft gear"), 32], [one(r, "Reverse idler"), 18, one(r, "Reverse gear"), 34], [one(r, "Reverse idler"), 18, near(r, "Layshaft gear", -7.9), 15]]);
  test("dct", Gearboxes.dualClutch(), 16.8 / 56, (r) => [
    ...[[12, 44, -6.8, 1, "Odd"], [22, 34, -13.8, 3, "Odd"], [30, 26, -16.7, 5, "Odd"], [35, 21, -23.7, 7, "Odd"], [17, 39, 13, 2, "Even"], [26, 30, 6, 4, "Even"], [33, 23, 3.1, 6, "Even"]]
      .map(([a, b, z, g, side]) => [near(r, side + " gear", z), a, one(r, "Gear " + g), b]),
    [one(r, "Reverse idler"), 16, one(r, "Reverse gear"), 38], [one(r, "Reverse idler"), 16, near(r, "Even gear", -3.9), 13]]);
  test("sequential", Gearboxes.sequential(), 16 / 50, (r) => [
    ...[[14, 36, 5, 1], [18, 32, 12, 2], [21, 29, 2.1, 3], [23, 27, -4.9, 4], [25, 25, -7.8, 5], [27, 23, -14.8, 6]].map(([a, b, z, g]) => [near(r, "Input gear", z), a, one(r, "Gear " + g), b]),
    [one(r, "Reverse idler"), 16, one(r, "Reverse gear"), 32], [one(r, "Reverse idler"), 16, near(r, "Input gear", -17.7), 13]]);
  test("gear teeth", kit.GearTeeth.pairs(), 0.5, (r) => ["Straight-cut gear", "Helical gear"].map((name) => { const [a, b] = named(r, name); return [a, 18, b, 24]; }));
  test("planetary set", Automatics.planetary(), 0.25, (r) => named(r, "Planet gear").flatMap((p) => [[p, 18, one(r, "Sun gear"), 24], [p, 18, one(r, "Ring gear"), 60, true]]));
  test("automatic", Automatics.sixSpeed(), 0.15, (r) => [[1, 61, 25, 111], [2, 57, 27, 111], [3, 49, 27, 103]].flatMap(([n, s, p, q]) =>
    named(r, `Planet gear ${n}`).flatMap((g) => [[g, p, one(r, `Sun gear ${n}`), s], [g, p, one(r, `Ring gear ${n}`), q, true]])));
  test("cvt", Automatics.cvt(), 0.17, (r) => named(r, "Inner planet").flatMap((p, i) => {
    const outer = named(r, "Outer planet")[i];
    return [[p, 12, one(r, "Sun gear"), 36], [p, 12, outer, 12], [outer, 12, one(r, "Ring gear"), 72, true]];
  }));
};

// The synchronizer: the input shaft speeds up to match the output gear, never the other way round. The ring keeps the
// collar back until the speeds are the same, and the teeth meet when it slides in.
const synchro = async (fail) => {
  const { SynchroDrawing: D, Player } = load(), rig = D.build(), S = rig.state, player = Player(rig, () => {}), pitch = 360 / D.DOGS, rises = [];
  if (D.OUTPUT < 1.4 * D.ENGINE) fail("the output gear and the input shaft start at nearly the same speed");
  player.play(rig.loop, { loop: true });
  let locked = 0, before = { x: S.x, wI: S.wI };
  for (let t = 0; t < 60; t += 0.02) {
    player.tick(0.02); rig.tie(S);
    for (const k of rig.angles) S["a" + k] += S["w" + k] * 0.02;
    const apart = Math.abs(S.wO - S.wI);
    if (S.wO !== D.OUTPUT) fail("the output gear changes its speed, but the input shaft should match it");
    if (S.x < -0.4 && S.x < before.x && apart > 0.5) fail("the collar goes past the ring while the speeds differ");
    if (S.wI > before.wI) { rises.push(S.wI - before.wI); if (S.press < 0.9 || S.turn * D.DRAG < 2) fail("the input shaft speeds up although the ring doesn't press and block"); }
    if (S.x < -0.9) { locked++; if (Math.abs(wrap(S.aO - S.aI, pitch)) > 0.3) fail("the collar runs into the teeth of the gear"); if (apart > 0.5) fail("the gear and the shaft are locked at different speeds"); }
    before = { x: S.x, wI: S.wI };
  }
  if (!locked) fail("the collar never locks");
  const turns = Math.round(60 / rig.loop.reduce((all, step) => all + step.time, 0)); // how often the steps were played
  if (rises.length * 0.02 / turns < 4) fail("the speeds come together too fast to see");
  if (Math.max(...rises) > 1.5 * rises[Math.floor(rises.length / 2)]) fail("the input shaft doesn't speed up evenly");
};

// The oil of the torque converter: the sums must behave like a real converter, and no bit of oil may run through a vane.
const oil = async (fail) => {
  const { ConverterOil: O, Automatics, Player } = load(), at = (v) => { const q = O.speedUp(1, 60, 60 * v, 12); return { q, ...O.flow(q, 60, 60 * v) }; };
  const list = Array.from({ length: 20 }, (_, i) => ({ v: i / 20, ...at(i / 20) })), start = list[0], free = list.find((o) => o.stator > 0)?.v;
  if (start.more < 1.7 || start.more > 2.5) fail(`at a standstill the turning force is ${start.more.toFixed(2)} times the engine's, not 1.7 to 2.5`);
  if (!(free >= 0.8 && free <= 0.92)) fail(`the stator lets go at ${free} of the pump's speed, not at 0.8 to 0.92`);
  list.slice(1).forEach((o, i) => {
    if (o.more > list[i].more + 0.01) fail("the turning force rises although the turbine gets faster");
    if (o.q > list[i].q) fail("the flow rises although the turbine gets faster");
    if (o.v * o.more >= 1) fail(`more comes out than goes in at ${o.v}`);
    if (Math.abs(o.gain) > 1) fail(`the flow doesn't settle at ${o.v}`);
  });
  if (at(1).q > 0.05 * start.q) fail("the oil still goes round although pump and turbine are equally fast");
  // Play all steps and look at every bit of oil, on the model and rolled out flat
  const rig = Automatics.converter(), S = rig.state, player = Player(rig, () => {}), sheet = O.Sheet(), side = O.Side(), seen = new Map();
  player.play(rig.loop, { loop: true });
  const wrong = (turned, count, k) => { const n = turned / (360 / count), near = Math.abs(n - Math.round(n)) * 360 / count; return near < 0.7 ? `runs through a vane of the ${["pump", "turbine", "stator"][k]}` : null; };
  for (let t = 0; t < 40; t += 1 / 60) {
    player.tick(1 / 60); rig.tie(S);
    for (const k of rig.angles) S["a" + k] += S["w" + k] / 60;
    rig.run(S, 1 / 60);
    if (!(S.q >= 0) || S.wS < 0 || S.wS > S.wP) { fail(`the flow or the stator goes wrong at step ${player.at + 1}`); break; }
    sheet.step(S.q, [S.wP, S.wT, S.wS], 1 / 60);
    const before = side.bits.map((bit) => side.place(bit.psi, bit.rho));
    side.step(S.q, 1 / 60);
    side.bits.forEach((bit, n) => { // seen from the side: outwards in the pump (towards the gearbox), inwards in the turbine (towards the engine)
      const [r, z] = side.place(bit.psi, bit.rho), [r0, z0] = before[n];
      if (Math.abs(z) > 0.6 && Math.abs(z0) > 0.6 && (z < 0 ? r < r0 : r > r0)) fail(`seen from the side, the oil runs the wrong way in the ${z < 0 ? "pump" : "turbine"}`);
      if (Math.hypot(r - r0, z - z0) > 0.5) fail("seen from the side, a bit of oil jumps");
    });
    for (const [n, bit] of rig.oil.bits.entries()) {
      if (bit.rho < O.RING.core || bit.rho > O.RING.shell || !Number.isFinite(bit.alpha)) fail("a bit of oil is outside the ring");
      const w = O.WHEELS[bit.wheel];
      if (!w) continue;
      const u = (bit.psi - w.from) / (w.to - w.from), inner = u > 0.15 && u < 0.85, off = bit.alpha - [S.aP, S.aT, S.aS][bit.wheel] - O.bend(w, u);
      const trouble = inner && wrong(off, w.count, bit.wheel), cell = Math.floor(off / (360 / w.count)), last = seen.get(n);
      if (trouble) fail(`a bit of oil ${trouble}`);
      if (inner && last?.wheel === bit.wheel && last.u < u && last.cell !== cell) fail("a bit of oil jumps over a vane");
      seen.set(n, inner ? { wheel: bit.wheel, cell, u } : null);
    }
    sheet.bits.forEach((bit) => {
      const [a, b] = O.FLAT.edges[bit.wheel] ?? [], u = (bit.x - a) / (b - a);
      if (u > 0.15 && u < 0.85) { const n = (bit.up - sheet.turned[bit.wheel] - O.rise(bit.wheel, u)) / O.FLAT.PITCH; if (Math.abs(n - Math.round(n)) < 0.12) fail("a bit of oil runs through a vane in the flat picture"); }
    });
  }
  // After a while the oil must still fill the whole picture, not gather in lumps
  const parts = new Array(12).fill(0);
  sheet.bits.forEach(({ x, up }) => { parts[Math.floor(x / O.FLAT.W * 4) * 3 + Math.floor((((up % 200) + 200) % 200) / 200 * 3)]++; });
  if (Math.min(...parts) < 3) fail(`the oil gathers in lumps: ${parts.join(" ")} bits in twelve equal parts of the flat picture`);
};

// The gear lever of the manual: the knob goes where the gate shows the gear, seen from the driver's seat with the engine in
// front, and the finger below it holds the rail of that gear and moves it the right way.
const lever = async (fail) => {
  const kit = load(), rig = kit.Gearboxes.manual(), S = rig.state, player = kit.Player(rig, () => {}), stick = named(rig, "Gear lever")[0];
  const GATE = { 1: ["left", "forward"], 2: ["left", "back"], 3: ["middle", "forward"], 4: ["middle", "back"], 5: ["right", "forward"], R: ["right", "back"] };
  const RAILS = { 1: -1.3, 2: -1.3, 3: 0, 4: 0, 5: 1.3, R: 1.3 }, FORKS = { 1: "c12", 2: "c12", 3: "c34", 4: "c34", 5: "c5R", R: "c5R" };
  const point = (y) => stick.place.r.slice(3, 6).map((v, k) => v * y + stick.place.t[k]);
  let from = "1";
  for (const to of ["2", "3", "4", "5", "R", "1", "5", "2", "4", "1"]) {
    player.play(rig.plan(from, to, S), { quick: true });
    S.gear = from = to;
    rig.pose(S);
    const [x, , z] = point(9), [fx, , fz] = point(-2.6), middle = stick.place.t, across = x - middle[0], along = z - middle[2];
    const seen = [across > 1 ? "left" : across < -1 ? "right" : "middle", along > 1 ? "forward" : along < -1 ? "back" : "middle"];
    if (seen.join() !== GATE[to].join()) fail(`in gear ${to} the knob is at ${seen.join(" ")}, not ${GATE[to].join(" ")}`);
    if (Math.abs(fx - RAILS[to]) > 0.35) fail(`in gear ${to} the finger is at ${fx.toFixed(1)}, but its rail is at ${RAILS[to]}`);
    if ((fz - middle[2]) * S[FORKS[to]] <= 0) fail(`in gear ${to} the finger moves against its fork`);
  }
};

// The shift ratchet: the drum turns one step while the lever leaves the middle, and stays put while it comes back. A pawl
// whose tip is in a notch must have room in front of it, or it would push the drum.
const ratchet = async (fail) => {
  const { RatchetDrawing: R, Player } = load(), rig = R.build(), S = rig.state, player = Player(rig, () => {}), ends = new Set();
  player.play(rig.loop, { loop: true });
  let before = { ...S }, pushed = 0, slipped = 0;
  for (let t = 0; t < 45; t += 0.02) {
    player.tick(0.02); rig.tie(S);
    const out = Math.abs(S.L) > Math.abs(before.L), turned = S.D - before.D;
    if (!out && Math.abs(turned) > 1e-6) fail("the drum turns although the lever isn't on its way out");
    if (out && turned * S.L < 0) fail("the drum turns against the lever");
    if (S.L === 0) { ends.add(S.D); if (Math.abs(S.D % R.STEP) > 1e-6) fail("the drum stops between two gears"); if (R.way(180 - S.D) > R.DIP.low + 0.01) fail("the roller doesn't rest in a dip"); }
    for (const side of [1, -1]) {
      const { by, room } = R.pawl(side, S.L, S.D), name = side > 0 ? "up" : "down";
      if (room !== null && room < -0.6) fail(`the ${name} pawl would drag the drum along with the lever at ${S.L.toFixed(0)} degrees`);
      if (side * S.push > 0 && Math.abs(turned) > 1e-6) { pushed++; if (room === null || Math.abs(room) > 0.6) fail(`the drum turns, but the ${name} pawl doesn't touch it`); }
      if (side * S.push < 0 && Math.abs(S.L) > R.SWING - 1 && room !== null) fail(`the ${name} pawl isn't lifted at the end of the way`);
      if (!S.push && by > 0.05) slipped++;
      if (by > 0.6) fail(`the ${name} pawl is stuck in the drum or the plate`);
      if (S.L === 0 && (by > 0.001 || room === null)) fail(`the ${name} pawl doesn't lie in its notch at rest`);
    }
    before = { ...S };
  }
  if (!pushed || !slipped) fail("a pawl never pushes or never slips");
  if (ends.size !== 2) fail(`the drum rests in ${ends.size} places, not in two gears`);
  // On the model of the whole gearbox, the lever takes the drum along on its way out in the same way
  const box = load(), seq = box.Gearboxes.sequential(), T = seq.state, play = box.Player(seq, () => {});
  for (const [from, to] of [["2", "3"], ["3", "2"], ["N", "1"], ["1", "N"]]) {
    seq.apply(T, from); T.arm = 0;
    play.play(seq.plan(from, to, T));
    let last = { d: T.d, arm: T.arm };
    while (play.busy) { play.tick(0.02); seq.tie(T); const d = T.d - last.d; if (Math.abs(d) > 1e-6 && Math.abs(d - (T.arm - last.arm)) > 0.02) fail(`from ${from} to ${to}, the lever and the drum don't turn together`); last = { d: T.d, arm: T.arm }; }
    if (Math.abs(T.arm) > 1e-6) fail(`from ${from} to ${to}, the lever doesn't come back`);
  }
};

// The lock-up clutch: the friction ring must come up to the cover when it closes, without going into it.
const lockup = async (fail) => {
  const { SECTION, LOCK } = load().ConverterOil;
  const cover = Math.min(...SECTION.cover.map(([, z]) => z).filter((z) => z > 6.5)), front = Math.max(...SECTION.lining.map(([, z]) => z)), left = cover - front - LOCK.gap;
  if (left < 0.02 || left > 0.1) fail(`the friction ring stops ${left.toFixed(2)} cm from the cover`);
};

// The sums of the planetary set: nothing slips, the arrows add up, the teeth fit, and the ratios in the page are right.
const planet = async (fail) => {
  const { GearKit, PlanetSums: P } = load(), { s: zs, p: zp, r: zr } = P.Z, html = read("transmission.html"), same = (a, b) => Math.abs(a - b) < 1e-6 * Math.max(1, Math.abs(a));
  for (let phase = 0; phase < 5; phase++) for (let i = 0; i <= 200; i++) {
    const { kind, c, s, p } = P.rollingAt(phase, i / 200);
    if (kind === 0 ? !same(p, c) || s : !same(zs * (c - s), zp * (p - c))) return fail(`step ${phase + 1}: the planet slips on the sun`);
  }
  const end = P.rollingAt(3, 1), { c, s, p, r } = P.RPM;
  if (!same(end.c, P.PHI) || !same(end.s, P.EPS) || !same(end.p, 65)) fail(`all at once ends at ${end.p} degrees`);
  if (!same(P.SPEED.c + P.SPEED.p, P.SPEED.r) || !same(P.SPEED.c - P.SPEED.p, P.SPEED.s)) fail("the arrows don't add up");
  if (!same(zr * r, (zr + zs) * c - zs * s) || !same(zp * p, (zp + zs) * c - zs * s)) fail("the example speeds don't fit the equations");
  const fits = (what, now) => [0, 120, 240].forEach((third) => { // the same sums as for the 3D models, which count the other way round from the right
    const to = 90 - now.c - third, gear = 90 - now.p - third + 180 / zp;
    if (Math.abs(wrap(gear - GearKit.meshed(to, zs, 90 - now.s, zp), 360 / zp)) > 0.01) fail(`${what}: the planet's teeth run into the sun`);
    if (Math.abs(wrap(gear - GearKit.inRing(to, zr, 90 - now.r, zp), 360 / zp)) > 0.01) fail(`${what}: the planet's teeth run into the ring`);
  });
  for (const phase of [0, 6]) for (const t of [0, 0.13, 0.5, 0.91]) fits(`speeds, step ${phase + 1}`, P.speedsAt(phase, t));
  const ratio = { ring: 1 + zr / zs, sun: 1 + zs / zr, carrier: -zr / zs };
  for (const way of P.CASES) {
    const now = way.at(77), { held, drives, gives } = way;
    fits(held, now);
    if (now[held[0]] !== 0) fail(`the ${held} should be held still`);
    if (!same(now[drives] / now[gives], ratio[held])) fail(`${held} held: the drawing has a ratio of ${now[drives] / now[gives]}`);
    if (!html.includes(`= ${ratio[held].toFixed(2).replace("-", "−")}</b>`)) fail(`${held} held: the page doesn't say ${ratio[held].toFixed(2)}`);
  }
};

// The equations below the planetary drawings: with the example angles and speeds, and any size of tooth, both sides of every
// line must be the same.
const equations = async (fail) => {
  const { PlanetSums: { Z, RPM, PHI, EPS }, PlanetEquations: { ROLLING, SPEEDS, pieces } } = load(), m = 1.7, turn = Z.s / Z.p;
  const known = { m, π: Math.PI, φ: PHI, α: PHI, ε: EPS, β: turn * PHI, γ: turn * EPS, δ: PHI + turn * (PHI - EPS) };
  for (const g of "spr") Object.assign(known, { ["z_" + g]: Z[g], ["d_" + g]: m * Z[g], ["r_" + g]: m * Z[g] / 2, ["n_" + g]: RPM[g], ["v_" + g]: Math.PI * m * Z[g] * RPM[g] });
  Object.assign(known, { n_c: RPM.c, v_c: Math.PI * m * (Z.s + Z.p) * RPM.c, v_po: known.v_r, v_pi: known.v_s });
  const value = (side, more) => { const all = { ...known, ...more }; return new Function(...Object.keys(all), "return " + side.replace(/\{([^/]+)\/([^}]+)\}/g, "(($1)/$2)").replace(/(\d),(\d)/g, "$1$2").replace(/·/g, "*").replace(/−/g, "-").replace(/°/g, ""))(...Object.values(all)); };
  const words = (eq) => pieces(eq).map((p) => p.text).join(" ");
  let count = 0;
  for (const [step, { title, lines }] of [...ROLLING, ...SPEEDS].entries()) lines.forEach((l, i) => [].concat(l.eq).forEach((eq) => {
    const text = words(eq), earlier = lines.slice(0, i).flatMap((q) => [].concat(q.eq)).flatMap(pieces).map((p) => p.key), ways = step === 2 ? { a: EPS * known.r_s, b: known.γ * known.r_p } : { a: PHI * known.r_s, b: known.β * known.r_p };
    if (l.do) pieces(eq).forEach((p) => { if (p.from !== p.key && !earlier.includes(p.from)) fail(`${title}, line ${i + 1}: "${p.text}" comes from nowhere`); });
    if (!text.includes("=")) return; // the speed of one point
    const sides = text.split("=").map((side) => value(side, ways));
    count++;
    if (sides.some((v) => !(Math.abs(v - sides[0]) < 1e-9 * Math.abs(sides[0])))) fail(`${title}, line ${i + 1}: ${text} is wrong: ${sides.map((v) => v.toFixed(2)).join(" and ")}`);
  }));
  if (count < 55) fail(`only ${count} equations found`);
  const end = (steps) => words(steps.at(-1).lines.findLast((l) => l.result).eq);
  if (end(ROLLING) !== words(SPEEDS[6].lines[0].eq)) fail("the second drawing doesn't go on with the equation that the first one ends with");
  if (end(SPEEDS) !== "z_r · n_r = (z_r + z_s) · n_c − z_s · n_s") fail("the equations don't end with the one for the whole set");
};

// The 6-speed: the ratios and the clutch table of the Allison 1000. In each gear, both halves of every closed pack must turn
// equally fast, worked out from the teeth, and a closed brake stands still.
const allison = async (fail) => {
  const RATIOS = { 1: 3.10, 2: 1.81, 3: 1.41, 4: 1.00, 5: 0.71, 6: 0.61, R: -4.49 }, ON = { 1: "15", 2: "14", 3: "13", 4: "12", 5: "23", 6: "24", R: "35" };
  const { sixSpeed, SIGNAL } = load().Automatics, rig = sixSpeed(), S = rig.state, html = read("transmission.html"), table = html.slice(html.indexOf('<table class="closed">')).split("</table>")[0];
  // Smooth parts that can turn carry stripes that turn with them. The fixed walls have none.
  for (const k of rig.angles) S["a" + k] = 40 + k.charCodeAt(0);
  rig.pose(S);
  for (const name of ["Input shaft", "Clutch drum", "C1 hub", "C2 hub", "Main shaft", "Ring gear 1", "Ring gear 2", "Ring gear 3", "Carrier 1", "Carrier 2", "Carrier 3", "Output shaft"]) {
    const all = named(rig, name), marks = all.filter((p) => p.owner);
    if (!marks.length || all.some((p) => Math.abs(wrap(angle(p) - angle(all[0]), 360)) > 1e-6)) fail(`${name} has no stripes that turn with it`);
  }
  if (named(rig, "Case wall").some((p) => p.owner)) fail("the fixed walls have stripes");
  for (const g in RATIOS) {
    if (Math.abs(rig.ratioOf(g) - RATIOS[g]) > 0.0051) fail(`gear ${g} has a ratio of ${rig.ratioOf(g).toFixed(3)}, not ${RATIOS[g]}`);
    const row = table.split("<tr>").find((r) => r.startsWith(`<th scope="row">${g === "R" ? "Reverse" : g}<`)), cells = row.match(/<td>.*?<\/td>/g);
    if (cells.slice(0, 5).map((c, i) => (c.includes("On") ? i + 1 : "")).join("") !== ON[g] || !cells[5].includes(`>${Math.abs(RATIOS[g]).toFixed(2)}<`)) fail(`the table is wrong for gear ${g}`);
    rig.apply(S, g);
    for (let i = 0; i < 400; i++) rig.settle(S, 0.05);
    const plates = (id) => rig.model.parts.filter((p) => p.id === id), look = () => { rig.pose(S); return [..."12345"].map((id) => [true, false].map((lined) => angle(plates(id).find((p) => p.lined === lined)))); };
    const before = look(), dt = 0.5 / Math.abs(S.wI);
    // The colours: the held ring is red, the output is blue, and nothing that turns is red
    const colour = (name) => named(rig, name)[0].tone, held = { 3: "Ring gear 1", 4: "Ring gear 2", 5: "Ring gear 3" };
    for (const id in held) if ((colour(held[id]) === SIGNAL.held) !== ON[g].includes(id)) fail(`gear ${g}: ${held[id]} has the wrong colour`);
    if (colour("Carrier 3") !== SIGNAL.output || colour("Sun gear 3") !== SIGNAL.power) fail(`gear ${g}: the output isn't blue, or the third sun isn't green`);
    for (const k of rig.angles) S["a" + k] += S["w" + k] * dt;
    const places = rig.model.parts.filter((p) => p.place).map((p) => [p, p.tone, angle(p)]), turned = look().map((pair, i) => pair.map((a, k) => wrap(a - before[i][k], 360)));
    for (const [p, tone, was] of places) if (tone === SIGNAL.held && Math.abs(wrap(angle(p) - was, 360)) > 1e-6) fail(`gear ${g}: ${p.name} is red, but it turns`);
    for (const [i, [inner, outer]] of turned.entries()) {
      const id = String(i + 1), closed = ON[g].includes(id);
      if (closed && Math.abs(inner - outer) > 1e-6) fail(`gear ${g}: C${id} is closed, but it slips`);
      if (!closed && g !== "4" && Math.abs(inner - outer) < 1e-3) fail(`gear ${g}: C${id} is open, but both sides turn equally fast`);
      if (i > 1 && Math.abs(outer) > 1e-9) fail(`gear ${g}: the fixed plates of C${id} turn`);
    }
  }
};

// The speeds on the page for the 6-speed. They are worked out a second time, from one equation for each set and one for each
// closed clutch. Each way is a chain of parts that touch and that are connected in that gear.
const speeds = async (fail) => {
  const { sixSpeed, WAYS: { GEARS, SPEEDS, PIECES }, SETS } = load().Automatics, rig = sixSpeed(), ON = { 1: "15", 2: "14", 3: "13", 4: "12", 5: "23", 6: "24", R: "35" };
  const [a, b, c] = [1, 2, 3].map((n) => SETS[n].ring / SETS[n].sun), same = (x, y) => Math.abs(x - y) < 1e-9;
  const solve = (m) => { const n = m.length; for (let i = 0; i < n; i++) { const p = m.slice(i).reduce((best, row, k) => (Math.abs(row[i]) > Math.abs(m[best][i]) ? i + k : best), i); [m[i], m[p]] = [m[p], m[i]]; m.forEach((row, j) => { if (j !== i) { const f = row[i] / m[i][i]; for (let k = i; k <= n; k++) row[k] -= f * m[i][k]; } }); } return m.map((row, i) => row[n] / row[i]); };
  const TOUCH = ["in drum", "drum C1", "drum C2", "drum s1", "C1 main", "C2 w", "main s2", "main s3", "s1 p1", "p1 x", "x p2", "s2 p2", "p2 w", "w p3", "s3 p3", "p3 o", "o out"];
  const CLOSED = { 1: [1, 0, 0, 0, 0, 1], 2: [0, 0, 1, 0, 0, 1], 3: [0, 0, 0, 0, 1, 0], 4: [0, 1, 0, 0, 0, 0], 5: [0, 0, 1, 0, 0, 0] }; // of the main shaft, carriers 1 to 3 and ring 1
  for (const g in ON) {
    const [main, x, w, o] = solve([[0, 1 + a, 0, 0, -a, 1], [1, b, -(1 + b), 0, 0, 0], [1, 0, c, -(1 + c), 0, 0], ...[...ON[g]].map((id) => [...CLOSED[id]])]);
    const real = { in: 1, drum: 1, C1: 1, C2: 1, s1: 1, main, s2: main, s3: main, x, w, o, out: o };
    for (const key in PIECES) if (key[0] === "p" ? SPEEDS[g][key] !== undefined : !same(SPEEDS[g][key], real[key])) fail(`gear ${g}: ${PIECES[key]} turns at ${real[key]}, not at ${SPEEDS[g][key]}`);
    if (!same(1 / o, rig.ratioOf(g))) fail(`gear ${g}: the output doesn't turn at the ratio`);
    const { ways, steps } = GEARS[g];
    for (const [parts, effect] of ways) {
      const keys = parts.split(" ");
      if (keys[0] !== "in" || (keys.at(-1) !== "out") !== !!effect) fail(`gear ${g}: a way doesn't lead from the input to the output, and doesn't say why`);
      keys.forEach((key, i) => { if (!PIECES[key] || (i && !TOUCH.includes(`${keys[i - 1]} ${key}`) && !TOUCH.includes(`${key} ${keys[i - 1]}`))) fail(`gear ${g}: the way breaks at ${key}`); });
      for (const id of "12") if (keys.includes("C" + id) && !ON[g].includes(id)) fail(`gear ${g}: a way goes through C${id}, which is open`);
    }
    if (ways.some((_, i) => !steps.some((s) => s.way === i))) fail(`gear ${g}: a way isn't explained`);
    for (const id of "12") if (ON[g].includes(id) && !ways.some(([parts]) => parts.split(" ").includes("C" + id))) fail(`gear ${g}: no way goes through C${id}, though it is closed`);
  }
};

// The dual-clutch: every part that belongs to one clutch has its colour, in every gear, and only the parts on the way of the power are bright
const halves = async (fail) => {
  const kit = load(), { HALVES } = kit.Gearboxes, rig = kit.Gearboxes.dualClutch(), S = rig.state, OWN = { 1: /^(Odd .*|Inner shaft|Gear [1357])$/, 2: /^(Even .*|Hollow shaft|Gear [246]|Reverse gear|Reverse idler)$/ };
  for (const g of rig.gears) {
    rig.apply(S, g);
    rig.pose(S);
    const mine = g === "N" ? 0 : "1357".includes(g) ? 1 : 2, output = named(rig, "Output shaft")[0].tone;
    for (const n of [1, 2]) {
      const list = rig.model.parts.filter((p) => OWN[n].test(p.name)), { on, off } = HALVES[n];
      if (list.length < 11) fail(`clutch ${n}: only ${list.length} parts found`);
      if (named(rig, "Steel plate").filter((p) => p.tone === (n === mine ? on : off)).length !== 5) fail(`gear ${g}: the steel plates of clutch ${n} have the wrong colour`);
      for (const p of list) if (p.tone !== on && p.tone !== off) fail(`gear ${g}: ${p.name} doesn't have the colour of clutch ${n}`);
      const bright = list.filter((p) => p.tone === on).map((p) => p.name), gear = g === "R" ? "Reverse gear" : `Gear ${g}`;
      if (n !== mine ? bright.length : !bright.includes(gear) || bright.filter((name) => /^(Gear|Reverse gear)/.test(name)).length !== 1) fail(`gear ${g}: bright for clutch ${n} are ${bright}`);
    }
    if (output !== (mine ? HALVES[mine].on : null)) fail(`gear ${g}: the output doesn't have the colour of the clutch that drives it`);
    if (named(rig, "Clutch drum")[0].tone) fail("the drum belongs to both clutches, so it must be grey");
  }
  for (const [colour, file, find] of [[HALVES[2].on, "css/transmission.css", ".line-key.even { color: "], [HALVES[2].on, "css/transmission.css", "--half: "]]) if (!read(file).includes(find + colour)) fail(`the page shows another colour than the model: ${find}`);
};

// The parking pawl: clear of the turning gear in every position but Park, and there its tooth sits in a notch and holds it.
// It never runs into a tooth on the way, and its pin is inside the housing.
const parking = async (fail) => {
  const kit = load(), { GearKit: K, Automatics: { PARK } } = kit, rig = kit.Automatics.sixSpeed(), S = rig.state, player = kit.Player(rig, () => {});
  const wheel = K.splined(PARK.teeth, PARK.root, PARK.tip, PARK.wide), pawl = named(rig, "Parking pawl")[0], gear = named(rig, "Parking gear")[0];
  const dense = (line) => line.flatMap(([a, b], i) => { const [c, d] = line[(i + 1) % line.length]; return K.range(12, (k) => [a + (c - a) * k / 12, b + (d - b) * k / 12]); });
  const arm = dense(PARK.pawl), rim = dense(wheel);
  const back = ({ r, t }, [x, y]) => [r[0] * (x - t[0]) + r[1] * (y - t[1]), r[3] * (x - t[0]) + r[4] * (y - t[1])], on = (place, [x, y]) => K.applied(place, [x, y, 0]);
  const hits = (turn = 0) => {
    const g = K.then(gear.place, K.spinZ(turn));
    return arm.some((p) => inside(wheel, back(g, on(pawl.place, p)))) || rim.some((p) => inside(PARK.pawl, back(pawl.place, on(g, p))));
  };
  if (Math.hypot(...PARK.pin) + 0.3 > PARK.room) fail("the pin of the pawl is outside the housing");
  const go = (from, to) => {
    player.play(rig.plan(from, to, S));
    for (let n = 0; player.busy && n < 4000; n++) {
      player.tick(0.02);
      rig.tie(S);
      for (const k of rig.angles) S["a" + k] += S["w" + k] * 0.02;
      if (!player.busy) rig.settle(S, 0.02);
      rig.pose(S);
      if (hits()) return fail(`${from} to ${to}: the pawl runs into the parking gear`);
      if (S.park > 0.3 && Math.abs(S.wO) > 0.01) return fail(`${from} to ${to}: the pawl drops while the car moves`);
    }
    S.gear = to;
    for (let i = 0; i < 46; i++) if (to !== "P" && hits(i / 2)) return fail(`in ${to}, the gear can't turn freely under the pawl`);
    if (to === "P" && !(hits(3) && hits(-3))) fail("in Park, the pawl doesn't hold the gear");
  };
  rig.apply(S, "N");
  S.wO = 0;
  const tour = ["N", "1", "P", "N", "P", "R", "P", "3", "P", "1", "N", "P", "R"];
  tour.slice(1).forEach((to, i) => { go(tour[i], to); S.aO += 7.3 * (to !== "P"); });
};

// The graph of the velocity from gear to gear: the dual-clutch pulls all the time, the manual lets go at every change and gets
// no faster then, both change at the same moment, and no engine turns too fast. The graph stands still.
const velocity = async (fail) => {
  const scripts = ["solid", "gear-kit", "gearboxes", "clutches", "clutch-parts", "clutch-drawings", "shift-speed"].map((name) => read(`js/${name}.js`)).join("\n");
  const { both, turns, CAR } = new Function(`${scripts}\nreturn ShiftSpeed;`)(), { dual, manual, when } = both();
  if (when.length !== 3 || dual.at(-1).gear !== 4) fail(`${when.length} changes, the graph names four gears`);
  if (dual.some((p, i) => i && p.speed <= dual[i - 1].speed)) fail("the dual-clutch stops getting faster");
  if (dual.some((p, i) => p.gear !== manual[i].gear)) fail("the two don't change at the same moment");
  for (const [name, run] of [["dual-clutch", dual], ["manual", manual]]) {
    if (run.some((p) => turns(p.speed, p.gear) * 30 / Math.PI > CAR.top + 60)) fail(`${name}: the engine turns too fast`);
    if (Math.max(...run.map((p) => p.speed)) * 3.6 > 148) fail(`${name}: the line leaves the graph`);
    // The energy of the car is the work of the push less drag and rolling
    const work = run.slice(0, -1).reduce((sum, p) => sum + (p.force - CAR.drag * p.speed ** 2 - CAR.roll) * p.speed * 0.01, 0), energy = CAR.mass * run.at(-1).speed ** 2 / 2;
    if (Math.abs(work / energy - 1) > 0.01) fail(`${name}: ${Math.round(work)} J of work, but ${Math.round(energy)} J in the car`);
  }
  let missing = 0;
  when.forEach((from, n) => {
    const gap = manual.slice(from, from + 85), open = gap.filter((p) => p.force < 1e-6);
    if (open.length < 35 || open.at(-1).speed >= open[0].speed) fail(`change ${n + 1}: the manual gets faster with its clutch open`);
    const lost = (dual[from + 85].speed ** 2 - manual[from + 85].speed ** 2);
    if (lost <= missing) fail(`change ${n + 1}: the manual doesn't fall behind`);
    missing = lost;
  });
  const page = await openBrowser({ width: 1440, height: 800 });
  try {
    await page.go("transmission.html#dual-clutch", 1000);
    const look = () => page.run(() => { const svg = document.querySelector("[data-rig=dct] [data-shift-speed]"); svg.scrollIntoView({ block: "center", behavior: "instant" }); return svg.innerHTML; });
    await look();
    await page.wait(400);
    const first = await look();
    await page.wait(1500);
    if (!first.includes("curve") || first !== await look()) fail("the graph is empty or moves");
  } finally { await page.close(); }
};

// Straight-cut and helical teeth: straight ones touch along one or two whole widths, the total of slanted ones hardly changes,
// without a slant both are the same, and the numbers on the page are those of the sums.
const teeth = async (fail) => {
  const { GearTeeth: T } = load(), html = read("transmission.html"), longs = (slant) => Array.from({ length: 1000 }, (_, i) => T.touching(slant, i / 1000)), all = (slant) => longs(slant).map((t) => t.long);
  const straight = new Set(all(0).map((v) => v.toFixed(6)));
  if ([...straight].map(Number).sort((a, b) => a - b).join() !== `${T.WIDTH},${2 * T.WIDTH}`) fail(`straight teeth touch along ${[...straight].join(" or ")} mm`);
  // The share of the time in which two touch, against the textbook formula for the contact ratio
  const mean = all(0).reduce((a, b) => a + b) / 1000 / T.WIDTH, cos = Math.cos(Math.PI / 9), sin = Math.sin(Math.PI / 9), [a, b] = T.TEETH, ratio = (Math.sqrt((a + 2) ** 2 - (a * cos) ** 2) + Math.sqrt((b + 2) ** 2 - (b * cos) ** 2) - (a + b) * sin) / (2 * Math.PI * cos);
  if (Math.abs(mean - ratio) > 0.01) fail(`${mean.toFixed(3)} straight teeth touch on average, the formula says ${ratio.toFixed(3)}`);
  const slanted = all(T.SLANT);
  if (Math.max(...slanted) - Math.min(...slanted) > 1.5) fail(`the slanted lines go from ${Math.min(...slanted).toFixed(1)} to ${Math.max(...slanted).toFixed(1)} mm`);
  for (let slant = 5; slant <= 40; slant += 5) {
    const now = longs(slant).map((t) => t.long), jump = Math.max(...now.map((v, i) => Math.abs(v - now.at(i - 1))));
    if (jump > 0.5) fail(`at ${slant} degrees the length of contact jumps by ${jump.toFixed(1)} mm`);
  }
  if (Math.round(T.sidePush(30, 1000)) !== 577 || T.sidePush(0, 1000) !== 0) fail("the side push is wrong");
  if (!html.includes(`${T.TEETH[0]} and ${T.TEETH[1]} teeth that are ${T.WIDTH} mm wide`) || !html.includes(`data-set="slant" min="0" max="40" step="5" value="${T.SLANT}"`)) fail("the page names other gears than the sums");
  const page = await openBrowser({ width: 1440, height: 900 });
  try {
    await page.go("transmission.html#gear-teeth", 800);
    const at = (slant) => page.run((v) => {
      const stage = document.querySelector("#teeth-meet"), slider = stage.querySelector("[data-set=slant]"), play = stage.querySelector(".play");
      if (play.textContent === "Pause") play.click();
      slider.value = v;
      slider.dispatchEvent(new Event("input"));
      return { side: stage.querySelector("[data-out=side]").textContent, same: stage.querySelector("[data-out=straight]").textContent === stage.querySelector("[data-out=helical]").textContent };
    }, slant);
    if ((await at(30)).side !== "577 N" || !(await at(0)).same) fail("the slider doesn't change the drawing and the side push");
  } finally { await page.close(); }
};

module.exports = { "gears teeth": teeth, "gears allison": allison, "gears velocity": velocity, "gears speeds": speeds, "gears halves": halves, "gears parking": parking, "gears equations": equations, "gears planet": planet, "gears lockup": lockup, "gears synchro": synchro, "gears lever": lever, "gears oil": oil, "gears ratchet": ratchet, ...Object.fromEntries(Object.keys(BOXES).map((name) => [`gears ${name}`, changes(name)])), "gears mesh": mesh };
