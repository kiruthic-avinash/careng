// Works through every gear change of every gearbox without a browser, a fiftieth of a second at a time:
// the ratios must follow from the teeth, a collar must meet its teeth, and one shaft never has two gears locked.
// "mesh" turns the gears to many angles and measures how far the teeth of neighbours run into each other.
const { read } = require("../browser");

const load = () => {
  const drawings = read("js/transmission-drawings.js"), from = drawings.indexOf("  const Player ="), to = drawings.indexOf("  /* ----------", from);
  if (from < 0 || to < 0) throw Error("Player was not found in js/transmission-drawings.js. This check cuts it out from there.");
  const scripts = ["solid", "gear-kit", "gearboxes", "clutches", "converter-oil", "automatics", "synchro-drawing", "ratchet-drawing", "lockup-drawing"].map((name) => read(`js/${name}.js`)).join("\n");
  return new Function(`${scripts}\nconst { clamp, span, ease, mix } = GearKit;\n${drawings.slice(from, to)}\nreturn { GearKit, Gearboxes, Automatics, SynchroDrawing, RatchetDrawing, LockupDrawing, ConverterOil, Player };`)();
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
    if (steps.some((step) => !step.title || !step.text)) fail(`${change}: a step has no text`);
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
  test("planetary set", Automatics.planetary(), 0.25, (r) => named(r, "Planet gear").flatMap((p) => [[p, 18, one(r, "Sun gear"), 24], [p, 18, one(r, "Ring gear"), 60, true]]));
  test("automatic", Automatics.sixSpeed(), 0.2, (r) => [
    ...named(r, "Planet gear 1").flatMap((p) => [[p, 17, one(r, "Fixed sun gear"), 37], [p, 17, one(r, "Ring gear 1"), 71, true]]),
    ...named(r, "Long planet").flatMap((p, i) => [[p, 24, one(r, "Large sun"), 38], [p, 24, one(r, "Ring gear 2"), 85, true], [p, 24, named(r, "Short planet")[i], 18]]),
    ...named(r, "Short planet").map((p) => [p, 18, one(r, "Small sun"), 31])]);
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

// The lock-up clutch: the plate only moves to the side with less pressure, the engine only becomes as fast as the turbine once the
// ring touches, and a locked clutch must hold more than the strongest jerk of the engine. The springs may never be squashed flat.
const lockup = async (fail) => {
  const { LockupDrawing: L, ConverterOil: O, Player } = load(), rig = L.build(), S = rig.state, player = Player(rig, () => {}), { SPRING, LINING, gap } = O.LOCK, seen = new Set();
  const cover = Math.min(...O.SECTION.cover.map(([, z]) => z).filter((z) => z > 6.5)), front = Math.max(...O.SECTION.lining.map(([, z]) => z)), left = cover - front - gap;
  if (left < 0.02 || left > 0.1) fail(`the friction ring stops ${left.toFixed(2)} cm from the cover`);
  if (Math.min(...O.SECTION.lining.map(([r]) => r)) !== LINING[0] || Math.max(...O.SECTION.lining.map(([r]) => r)) !== LINING[1]) fail("the sums use another friction ring than the drawing");
  player.play(rig.loop, { loop: true });
  let last = { ...S };
  for (let t = 0; t < 50; t += 0.02) {
    player.tick(0.02); rig.tie(S);
    for (const k of rig.angles) S["a" + k] += S["w" + k] * 0.02;
    rig.run(S, 0.02);
    const moved = S.x - last.x, title = player.steps[player.at].title, slip = S.wP - S.wT, twist = L.twist(S);
    if (Math.abs(moved) > 1e-6 && moved * (S.behind - S.front) < 0) fail(`the plate moves against the pressure (${title})`);
    if (S.wP < last.wP - 1e-6 && S.x < 0.97) fail("the engine slows down before the ring touches");
    if (slip < -1e-6) fail("the engine turns slower than the turbine");
    if (slip < 1e-6 && L.holds(S) < L.passed({ ...S, front: 0, behind: 99 }) && title === "Locked") fail("the clutch is locked, but can't hold the engine");
    if (S.x < 0.9 && L.holds(S) > 0) fail("the clutch passes something on without touching");
    if (twist > 2 * (180 / SPRING.count - SPRING.tab) / 3) fail("the springs are squashed too far");
    if (title === "Locked" && slip < 1e-6) seen.add(Math.round(twist));
    last = { ...S };
  }
  if (seen.size < 3) fail("the springs don't work while the clutch is locked");
};

module.exports = { "gears lockup": lockup, "gears synchro": synchro, "gears lever": lever, "gears oil": oil, "gears ratchet": ratchet, ...Object.fromEntries(Object.keys(BOXES).map((name) => [`gears ${name}`, changes(name)])), "gears mesh": mesh };
