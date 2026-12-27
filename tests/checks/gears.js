// Works through every gear change of every gearbox without a browser, a fiftieth of a second at a time:
// the ratios must follow from the teeth, a collar must meet its teeth, and one shaft never has two gears locked.
// "mesh" turns the gears to many angles and measures how far the teeth of neighbours run into each other.
const { read } = require("../browser");

const load = () => {
  const drawings = read("js/transmission-drawings.js"), from = drawings.indexOf("  const Player ="), to = drawings.indexOf("  /* ----------", from);
  if (from < 0 || to < 0) throw Error("Player was not found in js/transmission-drawings.js. This check cuts it out from there.");
  const scripts = ["solid", "gear-kit", "gearboxes", "clutches", "automatics"].map((name) => read(`js/${name}.js`)).join("\n");
  return new Function(`${scripts}\nconst { clamp, span, ease, mix } = GearKit;\n${drawings.slice(from, to)}\nreturn { GearKit, Gearboxes, Automatics, Player };`)();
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

module.exports = { ...Object.fromEntries(Object.keys(BOXES).map((name) => [`gears ${name}`, changes(name)])), "gears mesh": mesh };
