// The differential page, mostly without a browser: the ways of the wheels in a bend, gears that mesh, and the sums of speed and push.
// What its drawings have in common with those of the transmission page is checked in tests/checks/drawings.js.
const { read, openBrowser } = require("../browser");

const load = () => {
  const scripts = ["solid", "gear-kit", "gearboxes", "clutches", "clutch-parts", "gear-parts", "differential", "corner-drawing"].map((name) => read(`js/${name}.js`)).join("\n");
  return new Function(`${scripts}\nreturn { GearKit, Differential, CornerDrawing, RIG_PARTS };`)();
};
const near = (a, b, off = 1e-6) => Math.abs(a - b) <= off;
const whole = (v) => Math.abs(v - Math.round(v)); // how far a number is from the nearest whole one

const bend = async (fail) => {
  const { ways, CAR, AROUND } = load().CornerDrawing, html = read("differential.html");
  for (let radius = 4; radius <= 14; radius++) {
    const now = ways(radius), turn = Math.PI / 2;
    if (!near(now.outside, (radius + CAR.track / 2) * turn) || !near(now.inside, (radius - CAR.track / 2) * turn)) fail(`radius ${radius}: the ways are wrong`);
    if (!near(now.outside - now.inside, CAR.track * turn)) fail(`radius ${radius}: the page says that the difference is the same in every bend`);
    if (!near(now.turnsOut * AROUND, now.outside)) fail(`radius ${radius}: the turns don't fit the way`);
  }
  if (!html.includes(`The wheels are ${CAR.track} m apart, and a wheel rolls ${AROUND.toFixed(2)} m in one turn`) || html.split(`÷ ${AROUND.toFixed(2)} m`).length !== 3) fail("the page names other sizes than the drawing");
};

// The teeth of two gears that mesh: where one has a tooth, the other has a gap, at every angle
const mesh = async (fail) => {
  const { GearKit: { applied }, Differential: D } = load(), T = D.TEETH, rig = D.wheels(), S = rig.state, named = (name) => rig.model.parts.filter((p) => p.name === name);
  const dot = (a, b) => a.reduce((sum, v, k) => sum + v * b[k], 0), cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const way = (p, v) => applied({ r: p.place.r, t: [0, 0, 0] }, v), angle = (from, to, axis) => Math.atan2(dot(cross(from, to), axis), dot(from, to)) * 180 / Math.PI;
  for (const [aC, aL] of [[0, 0], [33, 33], [71, 95], [200, 137.3], [-15, 48.8]]) {
    Object.assign(S, { aC, aL });
    rig.pose(S);
    const [upper, lower] = named("Spider gear"), pin = way(named("Cross pin")[0], [0, 1, 0]);
    for (const [spider, axis] of [[upper, pin], [lower, pin.map((v) => -v)]]) for (const [name, x] of [["Left side gear", 1], ["Right side gear", -1]]) {
      // How far the nearest teeth are from the place where the two gears touch, in steps from tooth to tooth, both measured the same way
      const touch = [x, 0, 0], along = cross([1, 0, 0], axis), side = angle(axis, way(named(name)[0], [0, 1, 0]), [1, 0, 0]) * T.side / 360;
      const own = angle(touch, way(spider, [1, 0, 0]), axis) * T.spider / 360 * Math.sign(dot(cross(axis, touch), along));
      if (!near(whole(side - own), 0.5, 1e-3)) fail(`${name} and spider gear run into each other at ${aC} and ${aL} degrees`);
    }
    // The pinion touches the ring gear in front, at +z
    const ring = angle([0, 0, 1], way(named("Ring gear")[0], [0, 1, 0]), [1, 0, 0]) * T.ring / 360, pinion = angle([1, 0, 0], way(named("Drive pinion")[0], [1, 0, 0]), [0, 0, 1]) * T.pinion / 360;
    if (!near(whole(ring + pinion), 0.5, 1e-3)) fail(`drive pinion and ring gear run into each other at ${aC} degrees`);
  }
};

const sums = async (fail) => {
  const { Differential: D, RIG_PARTS } = load(), html = read("differential.html"), rig = D.wheels(), S = rig.state, count = (v) => v.toLocaleString("en-US");
  for (const [left, right] of [[3, 3], [3.6, 2.4], [2.4, 3.6], [6, 0], [0, 6], [6, 5], [0, 0]]) {
    const steer = `${left * 100} and ${right * 100} rpm`;
    Object.assign(S, { left, right });
    rig.tie(S);
    const now = rig.says(S);
    if (!near((now.left + now.right) / 2, now.ring)) fail(`${steer}: the ring gear is not the average of both wheels`);
    if (!near(now.left, left * 100) || !near(now.right, right * 100)) fail(`${steer}: the wheels turn at other speeds`);
    if (near(now.spider, 0) !== (left === right)) fail(`${steer}: the spider gears ${left === right ? "spin" : "stand still"} on their pin`);
  }
  if (D.turnsOf(0, 10).right !== -10) fail("with the ring gear held, one wheel should turn backwards when the other turns forwards");
  const { ICE } = D, ground = D.ice(), I = ground.state, holds = ICE.load * ICE.grip.ice, road = ICE.load * ICE.grip.road;
  for (let gas = 0; gas <= 1.0001; gas += 0.05) {
    I.gas = gas;
    ground.tie(I);
    const { push } = D.pushes(gas), slips = I.wL > ICE.roll + 1e-9;
    if (push > holds + 1e-9) fail(`throttle ${gas.toFixed(2)}: pushes harder than the ice can hold`);
    if (slips !== gas * ICE.full > holds + 1e-9) fail(`throttle ${gas.toFixed(2)}: the wheel on the ice ${slips ? "slips" : "grips"}`);
    if (slips && !near(push, holds)) fail(`throttle ${gas.toFixed(2)}: the push changes while the wheel slips`);
    if (!near((I.wL + ICE.roll) / 2, I.wC)) fail(`throttle ${gas.toFixed(2)}: the ring gear is not the average of both wheels`);
  }
  for (const [part, text] of [["Left tire", `${holds} N`], ["Right tire", `${count(road)} N`]]) if (!RIG_PARTS.ice[part].includes(text)) fail(`the text of the ${part.toLowerCase()} doesn't say ${text}`);
  for (const text of [`${count(ICE.load)} N of the car`, `${count(2 * road)} N`, `gives way at ${holds} N`, `stops at ${2 * holds} N`, `could hold ${count(road)} N`, `${holds} N + ${count(road)} N = ${count(holds + road)} N`]) if (!html.includes(text)) fail(`the page doesn't say ${text}`);
  if (!RIG_PARTS.open["Drive pinion"].includes(`${D.FINAL.toFixed(2)} times`)) fail("the text of the drive pinion names another ratio than the teeth");
  // At the teeth, the speed from the case and the speed from the spin add up on the left and cancel out on the right, and the model moves like that
  const built = D.open(), B = built.state, number = (text) => parseFloat(text.replace("−", "-"));
  for (const turn of ["case", "gears", "both"]) {
    B.turn = turn;
    built.tie(B);
    built.pose(B);
    const now = Object.fromEntries(Object.entries(built.says(B)).map(([key, text]) => [key, number(text)])), sum = D.sumOf(turn), real = D.turnsOf(B.wC, B.wL), shown = (name) => built.model.parts.filter((p) => p.name === name && !p.hide).length;
    if (!near(now.vLeft, now.vRotate + now.vSpin, 0.0051) || !near(now.vRight, now.vRotate - now.vSpin, 0.0051)) fail(`${turn}: the sums are wrong`);
    if (!near(real.left * now.right, real.right * now.left)) fail(`${turn}: the model turns at other speeds than the sums`);
    if (!near(sum.vSpin, sum.spider / 60 * 2 * Math.PI * D.R.side * D.TEETH.spider / D.TEETH.side / 100)) fail(`${turn}: v spin is not ω spin × the radius of the spider gear`);
    for (const [names, v] of [[["Case rotation", "Speed from case"], now.vRotate], [["Gear spin", "Speed from spin"], now.vSpin]]) if (shown(names[0]) !== (v ? 1 : 0) || shown(names[1]) !== (v ? 2 : 0)) fail(`${turn}: the arrows of ${names[0].toLowerCase()} don't fit the sums`);
  }
  // The straight arrows stand where the teeth meet. Those from the case point the same way, those from the spin opposite ways, and each is as long as its speed is high
  const reach = (name) => built.model.parts.filter((p) => p.name === name).map((p) => { const z = p.shape.fill.filter((_, i) => i % 6 === 2), x = p.shape.fill[0]; return { side: Math.sign(x), way: Math.sign(z[0]), long: Math.max(...z) - Math.min(...z) }; });
  if (!reach("Speed from case").every((a) => a.way === 1 && near(a.long, D.SUM.case / 100, 1e-3))) fail("the arrows of the case don't both point forwards, or have the wrong length");
  if (!reach("Speed from spin").every((a) => a.way === a.side && near(a.long, D.SUM.spin / 100, 1e-3))) fail("the arrows of the spin don't point forwards on the left and backwards on the right, or have the wrong length");
  const both = D.sumOf("both");
  for (const text of [`The case turns at ${both.case} rpm`, `a radius of ${D.R.side * 10} mm`, `spins at ${both.spider} rpm, with a radius of ${(D.R.side * 10 * D.TEETH.spider / D.TEETH.side).toFixed(1)} mm`]) if (!html.includes(text)) fail(`the page doesn't say: ${text}`);
};

// The limited-slip differential: plates that never run into each other, rings that follow the ramps, and the push it gives on ice
const limited = async (fail) => {
  const { GearKit, Differential: D } = load(), { LSD, ICE } = D, close = D.lsd(), pin = close.model.parts.find((p) => p.name === "Cross pin"), rings = close.model.parts.filter((p) => p.name === "Pressure ring"), html = read("differential.html"), count = (v) => `${Math.round(v).toLocaleString("en-US")} N`;
  for (let press = 0; press <= 1.001; press += 0.1) {
    const now = D.packAt(press), edges = [now.back, ...now.plates.flatMap(([a, b]) => [a, b]), now.spring, LSD.wall];
    if (edges.some((x, i) => i && x <= edges[i - 1])) fail(`pressed ${press.toFixed(1)}: the plates run into each other`);
    // The pin touches the ramps of both rings, measured on the real shapes: [along the axle, along the ring] from the middle of the pin
    close.state.press = press;
    close.pose(close.state);
    const up = GearKit.applied(pin.place, [0, 1, 0]), turned = Math.atan2(up[2], up[1]);
    for (const ring of rings) {
      const edge = new Map();
      for (let k = 0; k < ring.shape.fill.length; k += 6) {
        const [x, y, z] = GearKit.applied(ring.place, ring.shape.fill.slice(k, k + 3)), a = Math.atan2(z, y) - turned, along = Math.round(Math.atan2(Math.sin(a), Math.cos(a)) * LSD.middle * 1e4) / 1e4;
        if (Math.abs(along) < 2 && Math.hypot(y, z) < 4.6 && Math.abs(x) < (edge.get(along) ?? 9)) edge.set(along, Math.abs(x));
      }
      const line = [...edge].sort((p, q) => p[0] - q[0]);
      const gap = Math.min(...line.slice(1).map(([b, q], n) => { const [a, p] = line[n], t = Math.max(0, Math.min(1, -(a * (b - a) + p * (q - p)) / ((b - a) ** 2 + (q - p) ** 2))); return Math.hypot(a + (b - a) * t, p + (q - p) * t); })) - LSD.pin;
      if (!near(gap, 0, 0.01)) fail(`pressed ${press.toFixed(1)}: the pin is ${gap.toFixed(3)} cm away from a ramp`);
    }
  }
  if (!(D.packAt(1).room < D.packAt(0).room * 0.6)) fail("the throttle doesn't squeeze the plates");
  const rig = D.iceLimited(), S = rig.state, ice = ICE.load * ICE.grip.ice, road = ICE.load * ICE.grip.road;
  let last = 0;
  for (let gas = 0; gas <= 1.0001; gas += 0.025) {
    const now = D.limited(gas), open = 2 * D.pushes(gas).push, what = `throttle ${gas.toFixed(3)}`;
    S.gas = gas;
    rig.tie(S);
    if (now.left > ice + 1e-9 || now.right > road + 1e-9) fail(`${what}: a tire pushes harder than it can`);
    if (!near(now.left + now.right, now.total) || now.total < last - 1e-9) fail(`${what}: the sum of the push is wrong`);
    if (now.right - now.left > now.lock + 1e-6) fail(`${what}: the plates pass on more than they can hold`);
    if (now.total < open - 1e-9 || (gas > 0.2 && now.total < open + 1)) fail(`${what}: no better than an open differential`);
    const spins = S.wL > ICE.roll + 1e-9;
    if (spins && (!near(now.left, ice) || !near(now.right - now.left, now.lock, 1e-6))) fail(`${what}: the wheel spins before the plates slip`);
    if (!near((S.wL + ICE.roll) / 2, S.wC)) fail(`${what}: the ring gear is not the average of both wheels`);
    last = now.total;
  }
  const top = D.limited(1);
  for (const text of [`${count(LSD.springs)} from the springs, plus ${LSD.share * 100} %`, `${count(LSD.springs)} + ${LSD.share * 100} % × ${count(top.total)} = ${count(top.lock)}`, `${count(top.left)} + ${count(top.lock)} = ${count(top.right)}`, `up to ${count(top.total)} instead of ${count(2 * ice)}`]) if (!html.includes(text)) fail(`the page doesn't say: ${text}`);
};

// The geared limited-slip differential: teeth that mesh all along, necks and pockets that leave room, and the push it gives on ice
const geared = async (fail) => {
  const { GearKit: { applied, RAD }, Differential: D } = load(), { GEARED: G, CELL, ICE } = D, rig = D.geared(), S = rig.state, named = (name) => rig.model.parts.filter((p) => p.name === name);
  const tooth = 0.95 * G.size, sun = { n: G.teeth.side, r: CELL.side }, planet = { n: G.teeth.planet, r: CELL.planet };
  const gears = ["Left", "Right"].map((side, i) => ({ sun: { ...sun, part: named(`${side} side gear`)[0], lean: i ? -G.slant : G.slant }, planets: named(`${side} planet gear`).map((part) => ({ ...planet, part, lean: i ? G.slant : -G.slant })) }));
  // Every tip of every tooth lies on one slanted line, also across the neck. Otherwise the teeth fit at one place and not at another.
  for (const { sun: a, planets } of gears) for (const { part, n, r, lean } of [a, ...planets]) {
    const f = part.shape.fill;
    for (let k = 0; k < f.length; k += 6) {
      if (Math.hypot(f[k], f[k + 1]) < r + tooth - 0.01) continue;
      const at = (Math.atan2(f[k + 1], f[k]) - lean * f[k + 2] / r) / (2 * Math.PI / n);
      if (!near(Math.abs(at - Math.round(at)), 0.13, 0.002)) { fail(`${part.name}: the teeth are not one straight screw`); break; }
    }
  }
  // Where a gear has a tooth on the line between the two axes, the other one has a gap
  const middle = ({ part }, x) => applied(part.place, [0, 0, x]), phase = (g, x, toward) => { // in teeth, counted from the line to the other gear
    const own = applied(part(g), [Math.cos(g.lean * x / g.r), Math.sin(g.lean * x / g.r), x]), c = middle(g, x);
    return (Math.atan2(own[2] - c[2], own[1] - c[1]) - Math.atan2(toward[2] - c[2], toward[1] - c[1])) * g.n / (2 * Math.PI);
  }, part = (g) => g.part.place;
  const fits = (what, a, b, from, to) => { for (const x of [from, (from + to) / 2, to]) {
    const p = middle(a, x), q = middle(b, x), apart = Math.hypot(p[1] - q[1], p[2] - q[2]), sum = phase(a, x, q) + phase(b, x, p);
    if (!near(apart, a.r + b.r, 1e-6)) fail(`${what}: the gears stand ${apart.toFixed(2)} cm apart`);
    if (!near(whole(sum + 0.5), 0, 1e-4)) fail(`${what} at ${x.toFixed(1)} cm: a tooth stands on a tooth`);
  } };
  for (const [aC, aL] of [[0, 0], [37, 37], [20, 95], [-50, 311]]) {
    Object.assign(S, { aC, aL });
    rig.pose(S);
    const [left, right] = gears;
    for (let i = 0; i < G.pairs; i++) {
      fits("left side gear and planet", left.sun, left.planets[i], G.near, G.far);
      fits("right side gear and planet", right.sun, right.planets[i], -G.far, -G.near);
      for (const s of [1, -1]) fits("the two planets of a pair", left.planets[i], right.planets[i], s * G.meet, s * G.end);
    }
  }
  const turns = D.planetTurns(50), still = D.planetTurns(0);
  turns.forEach((now, i) => { if (!near(now.side - still[i].side, -50)) fail("the right side gear doesn't fall back as far as the left one gets ahead"); });
  if (CELL.out - 0.9 < CELL.side + tooth) fail("the neck of a planet touches the other side gear");
  if (CELL.out + CELL.planet + tooth > 5.4) fail("the planets don't fit into the case");

  const html = read("differential.html"), count = (v) => `${Math.round(v).toLocaleString("en-US")} N`, ice = D.iceGeared(), T = ice.state;
  for (let gas = 0; gas <= 1.0001; gas += 0.025) for (const ground of ["ice", "air"]) {
    const now = D.sums.geared(gas, ground), what = `${ground}, throttle ${gas.toFixed(3)}`, open = ground === "air" ? 0 : 2 * D.pushes(gas).push;
    Object.assign(T, { gas, ground });
    ice.tie(T);
    if (!near(now.left + now.right, now.total) || now.left > now.ice + 1e-9 || now.right > now.road) fail(`${what}: the sum of the push is wrong`);
    if (now.right > G.bias * now.left + 1e-6) fail(`${what}: more than ${G.bias} times the push of the other wheel`);
    if (now.total < open - 1e-9) fail(`${what}: worse than an open differential`);
    if (T.wL > ICE.roll + 1e-9 && !near(now.right, G.bias * now.ice, 1e-6)) fail(`${what}: the wheel spins before the limit is reached`);
  }
  const top = D.sums.geared(1, "ice");
  for (const text of [`${G.bias} × ${count(top.left)} = ${count(top.right)}`, `up to ${count(top.total)} instead of 700 N`]) if (!html.includes(text)) fail(`the page doesn't say: ${text}`);
};

// The viscous limited-slip differential: plates that never touch, and oil that only pushes while the speeds differ
const viscous = async (fail) => {
  const { Differential: D } = load(), { VISCOUS: V, ICE } = D, html = read("differential.html"), rig = D.iceViscous(), S = rig.state, close = D.viscous();
  const step = (V.to - V.from - V.thick) / (V.plates - 1), places = close.model.parts.filter((p) => / plate$/.test(p.name)).map((p) => p.place.t[0]);
  if (places.length !== V.plates || places.some((x, i) => i && places[i - 1] - x < V.thick + 0.05)) fail("the plates touch");
  if (!near(places[0], -V.from) || !near(places.at(-1), -V.from - step * (V.plates - 1))) fail("the plates stand in the wrong place");
  const asked = (gas) => gas * 2 * ICE.full;
  for (let gas = 0; gas <= 1.0001; gas += 0.025) {
    const now = D.sums.viscous(gas), what = `throttle ${gas.toFixed(3)}`, rpm = now.slips * ICE.spin * 5, open = D.pushes(gas);
    S.gas = gas;
    rig.tie(S);
    if (!near(now.left + now.right, now.total) || now.left > now.ice + 1e-9) fail(`${what}: the sum of the push is wrong`);
    if (!near(now.right - now.left, D.oilPush(rpm), 1e-6)) fail(`${what}: the oil doesn't push as its speed says`);
    if (!near(asked(gas), now.total + now.slips * (2 * ICE.full - 2 * now.ice), 1e-6)) fail(`${what}: the push of the engine doesn't add up`);
    if (now.slips > open.slips + 1e-9 || (open.slips > 0 && !(now.slips < open.slips))) fail(`${what}: the oil doesn't hold the wheel back`);
    if (!open.slips && now.oil > 0) fail(`${what}: the oil helps before a wheel spins`);
  }
  if (!near(D.oilPush(100), 200) || !near(D.oilPush(400), 400)) fail("the page names another push for 100 and 400 rpm");
  S.gas = 1;
  rig.tie(S);
  const top = D.sums.viscous(1), tens = (v) => (Math.round(v / 10) * 10).toLocaleString("en-US"), left = Math.round(S.wL * 5 / 50) * 50, open = (ICE.roll + ICE.spin) * 5;
  for (const text of [`spin at ${open} rpm`, `back to about ${left} rpm`, `about ${tens(top.oil)} N`, `up to about ${tens(top.total)} N`]) if (!html.includes(text)) fail(`the page doesn't say: ${text}`);
};

// The speed sliders of the wheels, in the browser: they stand under the 3D model and under the flat drawing, move together and move both drawings
const speeds = async (fail) => {
  const page = await openBrowser({ width: 1440, height: 1000 });
  try {
    await page.go("differential.html#open-differential", 900);
    for (const [from, to] of [["wheels", "balance"], ["balance", "wheels"]]) {
      for (const rig of ["wheels", "balance"]) { // both must be built, which happens when they come into sight
        await page.run((r) => document.querySelector(`[data-rig=${r}] [data-picture], [data-rig=${r}] canvas`).scrollIntoView({ block: "center", behavior: "instant" }), rig);
        for (let i = 0; i < 100 && !await page.run((r) => !!transmissionStages[r].peek().view, rig); i++) await page.wait(100);
      }
      for (const [left, right] of [[500, 100], [200, 400]]) {
        const now = await page.run(async (from, to, left, right) => {
          const stage = (r) => document.querySelector(`[data-rig=${r}]`), slider = (r, side) => stage(r).querySelector(`[data-hand=${side}]`), wait = (ms) => new Promise((done) => setTimeout(done, ms));
          for (const [side, v] of [["left", left], ["right", right]]) { slider(from, side).value = v; slider(from, side).dispatchEvent(new Event("input", { bubbles: true })); }
          stage("balance").querySelector("svg").scrollIntoView({ block: "center", behavior: "instant" });
          await wait(400);
          const { S } = transmissionStages.balance.peek(), before = { x: S.x, more: S.more };
          await wait(500);
          return { shown: ["left", "right"].map((side) => Number(slider(to, side).value)), said: stage("balance").querySelector("[data-out=left]").textContent, busy: transmissionStages.wheels.peek().player.busy, pins: S.x - before.x, more: S.more - before.more };
        }, from, to, left, right);
        const what = `${left} and ${right} rpm set at the ${from}`;
        if (now.shown.join() !== [left, right].join()) fail(`${what}: the sliders at the ${to} stand at ${now.shown.join(" and ")}`);
        if (now.said !== `${left} rpm`) fail(`${what}: the flat drawing says ${now.said}`);
        if (now.busy) fail(`${what}: the steps go on and change the speeds again`);
        if (!(now.pins > 0) || !near(now.more / now.pins, (left - right) / (left + right), 0.01)) fail(`${what}: the flat drawing moves at other speeds`);
      }
    }
    const step = await page.run(async () => { // a click on "Right-hand bend" must reach the flat drawing too
      document.querySelectorAll("[data-rig=wheels] [data-steps] button")[1].click();
      document.querySelector("[data-rig=wheels] canvas").scrollIntoView({ block: "center", behavior: "instant" });
      await new Promise((done) => setTimeout(done, 2500));
      document.querySelector("[data-rig=balance] svg").scrollIntoView({ block: "center", behavior: "instant" });
      await new Promise((done) => setTimeout(done, 400));
      return ["left", "right"].map((side) => document.querySelector(`[data-rig=balance] [data-out=${side}]`).textContent).join(" and ");
    });
    if (step !== "360 rpm and 240 rpm") fail(`the step "Right-hand bend" leaves the flat drawing at ${step}`);
  } finally { await page.close(); }
};

module.exports = { "differential bend": bend, "differential mesh": mesh, "differential sums": sums, "differential limited": limited, "differential geared": geared, "differential viscous": viscous, "differential speeds": speeds };
