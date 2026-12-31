// The automatic and the CVT for transmission.html: a torque converter, one planetary gear set, a complete 6-speed
// planetary transmission, and a variator with a steel push belt. Models work like those in js/gearboxes.js.
const Automatics = (() => {
  const { COLOR: C, RAD, clamp, span, ease, mix, range, polar, quad, gear, ringGear, splined, meshed, inRing, sunFrom, sector, turned, spinZ, shift, stretch, swing, then,
    coil, finish, arc, circle, extrude, band, rod, pipe, move, join, block } = GearKit;
  const { part, toward, spreadOut, HALF, GAP, RPM, IDLE, CRUISE, CREEP } = Gearboxes;
  const OUT = "#e07a3c"; // the driven part where a model has one part driving and another driven

  /* ---------- Torque converter ---------- */
  // The oil runs round inside a ring. Its sizes, the vanes and all the sums are in js/converter-oil.js, which also explains
  // what psi, rho and alpha are.
  const { RING, WHEELS } = ConverterOil;
  const inside = (psi, rho, alpha = 0) => { const r = RING.R + rho * Math.cos(psi * RAD); return [...polar(r, alpha), rho * Math.sin(psi * RAD) * RING.flat]; };
  const vanes = (wheel, low, high) => join(range(wheel.count, (n) => {
    const { from, to, count } = wheel, bend = (u) => ConverterOil.bend(wheel, u), cells = 12, tris = [], thick = 0.7, at = (i, j, s) => { const u = i / cells; return inside(mix(from, to, u), mix(low, high, j), n * 360 / count + bend(u) + s * thick); };
    for (const s of [-1, 1]) for (let i = 0; i < cells; i++) { const q = quad(at(i, 0, s), at(i + 1, 0, s), at(i + 1, 1, s), at(i, 1, s)); tris.push(...(s > 0 ? q.map((t) => [...t].reverse()) : q)); }
    for (let i = 0; i < cells; i++) { tris.push(...quad(at(i, 1, -1), at(i + 1, 1, -1), at(i + 1, 1, 1), at(i, 1, 1)), ...quad(at(i, 0, 1), at(i + 1, 0, 1), at(i + 1, 0, -1), at(i, 0, -1))); }
    tris.push(...quad(at(0, 0, 1), at(0, 0, -1), at(0, 1, -1), at(0, 1, 1)), ...quad(at(cells, 0, -1), at(cells, 0, 1), at(cells, 1, 1), at(cells, 1, -1)));
    return finish(tris);
  }));
  const bowl = (from, to, rho, wall, more = []) => { // a shell along part of the ring's section, with extra points at its inner end
    const line = (q) => range(17, (i) => { const p = mix(from, to, i / 16) * RAD; return [RING.R + q * Math.cos(p), q * Math.sin(p) * RING.flat]; });
    return turned([...line(rho + wall), ...more, ...line(rho).reverse()], 72);
  };
  const converter = () => {
    const parts = [], add = (...of) => { parts.push(part(...of)); return parts.at(-1); };
    const { SECTION, LOCK, FLEX } = ConverterOil, { SPRING } = LOCK, tabs = (bands, from, to) => join(range(SPRING.count, (i) => join(...bands.map(([a, b]) => extrude("z", sector(a, b, i * 360 / SPRING.count, SPRING.tab), from, to))))), { shell, core } = RING;
    const ringOf = (count, { r, wide, at }, sides) => join(range(count, (i) => { const [x, y] = polar(r, i * 360 / count); return move(rod("z", wide, ...at, sides), x, y, 0); }));
    const { arms } = FLEX, engine = add("Engine shaft", C.shaft, join(rod("z", FLEX.flange.r, ...FLEX.flange.at, 40), rod("z", 2.4, 9.15, 12.5)));
    const crankBolts = add("Bolts", C.collar, ringOf(6, FLEX.crank, 6));
    engine.whole = crankBolts.whole = true;
    const cover = add("Cover", C.shaft, join(turned(SECTION.cover, 72), ringOf(arms, FLEX.lug, 20)));
    const [front, back] = [8.5, 8.3], disc = (r1, r2) => turned([[r1, back], [r2, back], [r2, front], [r1, front]], 72);
    const flexplate = add("Flexplate", C.fork, join(disc(1.7, FLEX.middle), disc(FLEX.rim, 13.4), range(arms, (i) => extrude("z", sector(FLEX.middle - 0.05, FLEX.rim + 0.05, i * 360 / arms, FLEX.half), back, front))));
    const starter = add("Starter ring gear", C.fixed, gear(FLEX.teeth, FLEX.gear, ...FLEX.gearAt, { bore: 13.42 }));
    const bolts = add("Bolts", C.collar, ringOf(arms, { ...FLEX.bolt, r: FLEX.lug.r }, 6));
    // Stripes painted on the housing, because a smooth round shell looks the same however far it has turned. One is wider, so that turns can be counted.
    const stripes = range(6, (i) => [i * 60 + 30, i ? 3 : 8]), PAINT = "#f4f1e6";
    const painted = (line) => finish(stripes.flatMap(([at, half]) => line.slice(1).flatMap(([r2, z2], i) => range(6, (k) => { // along a line of [distance from the shaft, place along it]
      const [r1, z1] = line[i], a = at - half + k * half / 3, b = a + half / 3;
      return quad([...polar(r1, a), z1], [...polar(r1, b), z1], [...polar(r2, b), z2], [...polar(r2, a), z2]);
    }).flat())));
    const coverMarks = add("Cover", PAINT, join(painted([[13.25, -0.55], [13.25, 6.22], [11.92, 7.45], [4.2, 7.45]]), painted([[11.67, 6.85], [12.74, 5.88], [12.74, 2.4]]))); // outside, and inside where the friction ring doesn't press
    const pumpMarks = add("Pump", PAINT, painted(range(17, (i) => { const [x, , z] = inside(mix(232, 342, i / 16), shell + 0.36); return [x, z]; })));
    const flexMarks = add("Flexplate", PAINT, join(stripes.map(([at, half]) => extrude("z", sector(FLEX.rim + 0.5, 12.9, at, half), 8.45, 8.55))));
    const pump = add("Pump", C.power, join(bowl(356, 218, shell, 0.3), bowl(350, 222, core - 0.18, 0.18), turned(SECTION.pump, 48)));
    const turbine = add("Turbine", C.light, join(bowl(142, 6, shell - 0.05, 0.28), bowl(138, 10, core - 0.18, 0.18), turned(SECTION.turbine, 48), tabs([SPRING.driven], 3.2, 5.3)));
    const output = add("Gearbox input shaft", C.light, turned(SECTION.shaft, 36));
    const stator = add("Stator", C.held, join(turned(SECTION.stator, 56), turned([[RING.R - core + 0.12, -0.7], [RING.R - core + 0.3, -0.7], [RING.R - core + 0.3, 0.7], [RING.R - core + 0.12, 0.7]], 56)));
    // The blades are parts of their own, so that they can be shown without the shells round them
    const [pumpBlades, turbineBlades, statorBlades] = [["Pump", C.power, shell], ["Turbine", C.light, shell - 0.05], ["Stator", C.held, 3.9]].map(([name, color, high], i) => { const p = add(name, color, vanes(WHEELS[i], i === 2 ? core + 0.1 : core, high)); p.blade = true; return p; });
    const rollers = add("One-way clutch", C.ring, join(range(12, (i) => { const [x, y] = polar(3.12, i * 30); return move(rod("z", 0.42, -1.4, 1.4, 14), x, y, 0); })));
    const tubeHeld = add("Fixed tube", C.shaft, turned(SECTION.tube, 48));
    const plate = add("Lock-up plate", C.light, join(turned(SECTION.plate, 72), tabs(SPRING.drive, 4.3, 5.9)));
    const lining = add("Friction ring", C.lining, turned(SECTION.lining, 72));
    const half = 180 / SPRING.count - SPRING.tab, LONG = 2 * SPRING.r * Math.sin(half * RAD), wound = coil(SPRING.coil, -LONG / 2, LONG / 2, 7, 0.13); // straight springs between the tabs
    const springs = range(SPRING.count, (i) => { const p = add("Damper spring", C.spring, wound); p.at = (i + 0.5) * 360 / SPRING.count; return p; });
    const state = { wP: 27, wT: 0, wS: 0, lock: 0, aP: 0, aT: 0, aS: 0, q: ConverterOil.speedUp(1, 27, 0, 10) }, oil = ConverterOil.Ring();
    oil.step(state.q, [0, 0, 0], [state.wP, 0, 0], 0.01); // so that every dot has its place from the start
    const share = (S) => clamp(S.wT / Math.max(1, S.wP), 0, 1);
    const more = (S) => (S.lock > 0.5 ? 1 : ConverterOil.flow(S.q, S.wP, S.wT).more);
    const pose = (S) => {
      for (const p of [engine, crankBolts, flexplate, flexMarks, starter, bolts, cover, coverMarks, pump, pumpBlades, pumpMarks]) p.place = spinZ(S.aP);
      turbine.place = turbineBlades.place = output.place = spinZ(S.aT);
      stator.place = statorBlades.place = spinZ(S.aS);
      stator.tone = statorBlades.tone = S.wS > 1 ? C.fixed : null;
      rollers.place = spinZ(S.aS / 2);
      const twist = 6 * span(S.lock, 0.9, 1); // the plate runs ahead of the turbine by as much as the springs are squashed
      plate.place = lining.place = spinZ(S.aT + twist, 0, 0, LOCK.gap * ease(S.lock));
      springs.forEach((p) => { p.place = then(stretch(1, 1, 1 - twist / (2 * half)), swing([1, 0, 0], -90), shift(SPRING.r * Math.cos(half * RAD), 0, SPRING.z), spinZ(S.aT + p.at + twist / 2)); });
      plate.tone = lining.tone = S.lock > 0.9 ? C.power : null;
      turbine.tone = turbineBlades.tone = output.tone = S.lock > 0.9 ? C.power : null;
    };
    const run = (S, dt) => {
      S.q = ConverterOil.speedUp(S.q, S.wP, S.wT, dt);
      S.wS = Math.min(ConverterOil.flow(S.q, S.wP, S.wT).stator, S.wP);
      oil.step(S.q, [S.aP, S.aT, S.aS], [S.wP, S.wT, S.wS], dt);
    };
    const loop = [
      { title: "Standing still in D", time: 3, to: () => ({ wP: 27, wT: 0, lock: 0 }), text: "The engine idles and turns the cover and the pump. The brakes hold the car, so the turbine stands still. The oil just slips past it. That is why the engine doesn't stall, although nothing is disconnected." },
      { title: "Letting go: the car creeps", time: 2.6, to: () => ({ wP: 27, wT: 14 }), text: "The pump flings oil outwards and round. It hits the vanes of the turbine and pushes them along, enough to roll the car without any throttle." },
      { title: "Pulling away: more force", time: 3.4, to: () => ({ wP: [75, 0, 0.35], wT: 26 }), text: "Oil leaves the turbine backwards. The stator stands still and turns it round, so that it enters the pump from behind and helps to push it. That raises the turning force, to about twice the engine's at the start." },
      { title: "Catching up", time: 3, to: () => ({ wP: 78, wT: 73 }), text: "The turbine is now nearly as fast as the pump. The oil hits the back of the stator's vanes. Its one-way clutch lets go, and the stator turns along so that it isn't in the way." },
      { title: "Locked", time: 2.8, to: () => ({ lock: [1, 0, 0.35], wP: [73, 0.35, 0.9] }), text: "Oil pressure pushes the lock-up plate against the cover. It slips for a moment, until the engine is as slow as the turbine. Then they turn as one, and no fuel is wasted on stirring oil." },
      { title: "Slowing down again", time: 2.4, to: () => ({ lock: [0, 0, 0.3], wP: 27, wT: [0, 0.3, 1] }), text: "Before the car stops, the plate lets go. The oil slips again and the engine keeps running." },
    ];
    const says = (S) => ({ pump: S.wP * RPM, turbine: S.wT * RPM, more: more(S), stator: S.wS > 1 ? "Turning along" : "Standing still", loss: S.lock > 0.95 ? 0 : Math.max(0, 1 - share(S) * more(S)) });
    return spreadOut({ state, pose, run, loop, says, share, oil, angles: ["P", "T", "S"], tie: (S) => { if (S.lock > 0.98 && Math.abs(S.wP - S.wT) < 0.5) S.wT = S.wP; },
      model: { look: { yaw: 1.15, pitch: 0.24 }, parts, cut: HALF, dots: oil.bits, tones: ConverterOil.TONES } }, (name, z, p) => [0, 0, p === bolts ? 25 : { "Engine shaft": 28, Bolts: 31, Flexplate: 21, "Starter ring gear": 23, Cover: 17, "Lock-up plate": 11.5, "Friction ring": 13, "Damper spring": 8, Turbine: 4, "Gearbox input shaft": 4, Stator: -3, "One-way clutch": -6, "Fixed tube": -12, Pump: -12 }[name] ?? 0]);
  };

  /* ---------- One planetary gear set ---------- */
  const PLANET = { sun: 24, ring: 60, planet: 18, m: 0.25 };
  const planetary = () => {
    const { sun: s, ring: q, planet: p, m } = PLANET, r = (teeth) => teeth * m / 2, orbit = r(s + p);
    const parts = [], add = (...of) => { parts.push(part(...of)); return parts.at(-1); };
    const sun = add("Sun gear", C.fixed, join(gear(s, r(s), -1.4, 1.4, { bore: 0.9 }), pipe("z", 0.9, 1.4, 1.4, 8)));
    const ring = add("Ring gear", C.fixed, join(ringGear(q, r(q), r(q) + 1.1, -1.4, 1.4)));
    const carrier = add("Planet carrier", C.fixed, join(extrude("z", [0, 120, 240].flatMap((a) => arc(orbit * Math.cos((a) * RAD), orbit * Math.sin((a) * RAD), 1.3, a - 80, a + 80, 10)), -2.6, -1.9), rod("z", 1.4, -8, -2.6), [0, 120, 240].map((a) => { const [x, y] = polar(orbit, a); return move(rod("z", 0.62, -1.9, 1.7), x, y, 0); })));
    const planets = [0, 120, 240].map((at) => { const g = add("Planet gear", C.loose, gear(p, r(p), -1.3, 1.3, { bore: 0.68 })); g.at = at; return g; });
    // Which part is driven, which one is held and which one gives the drive on
    const WAYS = {
      ring: { in: "sun", held: "ring", out: "carrier", speeds: { wS: 90, wR: 0 } },
      sun: { in: "ring", held: "sun", out: "carrier", speeds: { wS: 0, wR: 90 } },
      carrier: { in: "sun", held: "carrier", out: "ring", speeds: { wS: 90, wR: -90 * s / q } },
      none: { in: "sun", held: "", out: "carrier", speeds: { wS: 90, wR: 90 } },
    };
    const state = { hold: "ring", wS: 90, wR: 0, wC: 0, aS: 0, aR: 0, aC: 0 };
    const pose = (S) => {
      const way = WAYS[S.hold], bits = { sun, ring, carrier };
      ring.place = spinZ(S.aR);
      carrier.place = spinZ(S.aC);
      let last = 0;
      planets.forEach((g) => { const at = S.aC + g.at, a = inRing(at, q, S.aR, p), [x, y] = polar(orbit, at); g.place = spinZ(a, x, y); last = sunFrom(at, s, a, p); });
      sun.place = spinZ(last);
      for (const name in bits) bits[name].tone = name === way.held ? C.held : name === way.in ? C.power : name === way.out ? OUT : null;
      planets.forEach((g) => { g.tone = null; });
    };
    const run = (S, dt) => { const { speeds } = WAYS[S.hold]; for (const key in speeds) S[key] = toward(S[key], speeds[key], 110 * dt); };
    const says = (S) => {
      const now = { sun: S.wS, ring: S.wR, carrier: S.wC }, way = WAYS[S.hold], ratio = { ring: 1 + q / s, sun: 1 + s / q, carrier: -q / s, none: 1 }[S.hold];
      return { sun: now.sun * RPM, ring: now.ring * RPM, carrier: now.carrier * RPM, ratio, in: way.in, out: way.out };
    };
    return spreadOut({ state, pose, run, says, angles: ["C", "R"], tie: (S) => { S.wC = (s * S.wS + q * S.wR) / (s + q); },
      model: { look: { yaw: 0.55, pitch: 0.28 }, parts } }, (name) => [0, 0, { "Sun gear": 8, "Planet gear": 3.5, "Planet carrier": -7 }[name] ?? 0]);
  };

  /* ---------- The 6-speed ---------- */
  // Tooth counts of the ZF 6HP26. The first set always turns its carrier slower than the engine. The second one, a
  // Ravigneaux set, has two suns, long planets and short planets in one carrier, and its ring is the output.
  const Z = { ring1: 71, sun1: 37, planet1: 17, small: 31, large: 38, ring: 85, long: 24, short: 18 };
  const SLOW = Z.ring1 / (Z.ring1 + Z.sun1);
  const ON = { 1: "AD", 2: "AC", 3: "AB", 4: "AE", 5: "BE", 6: "CE", R: "BD", N: "D", P: "D" };
  // How fast the second carrier turns, as input times i plus output times o
  const CARRIER = { 1: [0, 0], 2: [0, Z.ring / (Z.ring + Z.large)], 3: [SLOW, 0], 4: [1, 0], 5: [1, 0], 6: [1, 0], R: [0, 0] };
  const ratios = (() => {
    const p = Z.ring / Z.small, q = Z.ring / Z.large, k = Z.ring / (Z.ring + Z.large); // small sun = c + p (out - c), large sun = c - q (out - c)
    return { 1: p / SLOW, 2: (k + p * (1 - k)) / SLOW, 3: 1 / SLOW, 4: 1 / (1 + (SLOW - 1) / p), 5: 1 / (1 - (SLOW - 1) / q), 6: 1 / (1 + 1 / q), R: -q / SLOW };
  })();
  const CLUTCHES = {
    A: { name: "clutch A", does: "joins the first set to the small sun" }, B: { name: "clutch B", does: "joins the first set to the large sun" },
    C: { name: "brake C", does: "holds the large sun still" }, D: { name: "brake D", does: "holds the second carrier still" }, E: { name: "clutch E", does: "joins the engine straight to the second carrier" },
  };
  const sixSpeed = () => {
    const m = 0.2, r = (teeth) => teeth * m / 2, parts = [], add = (...of) => { parts.push(part(...of)); return parts.at(-1); }, THREE = [0, 120, 240];
    const orbit1 = r(Z.sun1 + Z.planet1), orbitL = (r(Z.ring) + r(Z.large)) / 2, rLong = (r(Z.ring) - r(Z.large)) / 2, orbitS = r(Z.small) + r(Z.short), gapS = rLong + r(Z.short);
    const beside = Math.acos((orbitL ** 2 + orbitS ** 2 - gapS ** 2) / (2 * orbitL * orbitS)) / RAD; // short planet, ahead of its long one
    /* Shapes, from the engine backwards */
    const input = add("Input shaft", C.shaft, turned([[0.02, 25], [1.1, 25], [1.1, 12.5], [5.3, 12.5], [7.75, 12.5], [7.75, 16.3], [8.1, 16.3], [8.1, 12.1], [5.3, 12.1], [5.3, 8.8], [5, 8.8], [5, 12.1], [0.02, 12.1]], 64));
    const ring1 = add("Ring gear 1", C.fixed, ringGear(Z.ring1, r(Z.ring1), 7.71, 14, 16.2));
    const sun1 = add("Fixed sun gear", C.held, join(gear(Z.sun1, r(Z.sun1), 14, 16.2, { bore: 1.3 }), pipe("z", 1.3, 1.8, 16.2, 21.5)));
    const planets1 = THREE.map((at) => { const p = add("Planet gear 1", C.loose, gear(Z.planet1, r(Z.planet1), 14.1, 16.1, { bore: 0.5 })); p.at = at; return p; });
    const carrier1 = add("Carrier 1", C.fixed, join(turned([[2.4, 17], [8.9, 17], [8.9, 1.5], [8.55, 1.5], [8.55, 16.6], [2.4, 16.6]], 72), THREE.map((a) => { const [x, y] = polar(orbit1, a); return move(rod("z", 0.48, 13.8, 16.7), x, y, 0); })));
    const hubs = {
      E: add("Hub of clutch E", C.fixed, turned([[0.02, 11.6], [2.7, 11.6], [2.7, 8.9], [2.4, 8.9], [2.4, 11.2], [0.02, 11.2]], 48)),
      A: add("Hub of clutch A", C.fixed, turned([[1.05, 5.3], [5.2, 5.3], [5.2, 8], [5.5, 8], [5.5, 4.9], [1.05, 4.9]], 56)),
      B: add("Hub of clutch B", C.fixed, turned([[1.55, 1.6], [5.2, 1.6], [5.2, 4.3], [5.5, 4.3], [5.5, 1.2], [1.55, 1.2]], 56)),
      C: add("Hub of brake C", C.fixed, turned([[1.55, -1.3], [6.8, -1.3], [6.8, 0.6], [7.1, 0.6], [7.1, -1.6], [1.55, -1.6]], 56)),
      D: add("Carrier 2", C.fixed, join(turned([[2.1, -4.6], [6.8, -4.6], [6.8, -2.6], [7.1, -2.6], [7.1, -4.95], [2.1, -4.95]], 56), turned([[0.02, -11], [6.9, -11], [6.9, -11.4], [0.02, -11.4]], 56), THREE.flatMap((a) => [[orbitL, a, 0.6], [orbitS, a + beside, 0.5]].map(([o, b, w]) => { const [x, y] = polar(o, b); return move(rod("z", w, -11, -4.8), x, y, 0); })))),
    };
    const middle = add("Middle shaft", C.shaft, rod("z", 0.85, -10.97, 11.17));
    const small = add("Small sun", C.fixed, join(gear(Z.small, r(Z.small), -10.6, -8.5, { bore: 0.95 }), pipe("z", 0.95, 1.35, -8.5, 5)));
    const large = add("Large sun", C.fixed, join(gear(Z.large, r(Z.large), -7.7, -5.5, { bore: 1.45 }), pipe("z", 1.45, 1.85, -5.5, 1.4)));
    const longs = THREE.map((at) => { const p = add("Long planet", C.loose, gear(Z.long, rLong, -10.6, -5.5, { bore: 0.65 })); p.at = at; return p; });
    const shorts = THREE.map((at) => { const p = add("Short planet", C.loose, gear(Z.short, r(Z.short), -10.6, -8.5, { bore: 0.55 })); p.at = at + beside; return p; });
    const ring = add("Ring gear 2", C.fixed, ringGear(Z.ring, r(Z.ring), 9.1, -7.7, -5.5));
    const output = add("Output shaft", C.shaft, join(turned([[0.02, -12.1], [8.75, -12.1], [8.75, -7.74], [9.1, -7.74], [9.1, -12.6], [1.7, -12.6], [1.7, -24], [0.02, -24]], 64), band("z", splined(16, 3, 3.9, 0.22), circle(1.6, 64), -17, -15.4)));
    const pawl = add("Parking pawl", C.red, extrude("z", [[0, 0], [5.6, -0.6], [5.8, -1.5], [4.7, -1.9], [4.3, -1.1], [0, -1.1]].map(([x, y]) => [-x, y]), -16.9, -15.5));
    pawl.whole = output.whole = false;
    const rings = add("Brake drum, fixed", C.held, join(turned([[9.8, 0.9], [10.3, 0.9], [10.3, -4.9], [9.8, -4.9]], 72)));
    // Every pack: plates in turn on the outer and on the inner part, and a piston that presses them together
    const PACKS = { E: [2.7, 5, 11, 9], A: [5.5, 8.55, 7.8, 5.7], B: [5.5, 8.55, 4.1, 2], C: [7.1, 9.8, 0.5, -1.2], D: [7.1, 9.8, -2.7, -4.4] };
    const plates = [];
    for (const [id, [a, b, front]] of Object.entries(PACKS)) range(7, (i) => {
      const lined = i % 2 === 1, shape = turned(lined ? [[a + GAP, -0.11], [b - 0.3, -0.11], [b - 0.3, 0.11], [a + GAP, 0.11]] : [[a + 0.3, -0.11], [b - GAP, -0.11], [b - GAP, 0.11], [a + 0.3, 0.11]], 56);
      const p = add(id === "C" || id === "D" ? `Brake ${id} plate` : `Clutch ${id} plate`, lined ? C.lining : C.collar, shape);
      plates.push(Object.assign(p, { id, i, lined, front }));
    });
    const state = { gear: "1", kA: 1, kB: 0, kC: 0, kD: 1, kE: 0, park: 0, wE: CRUISE, wI: CRUISE, wW: 0, wO: CRUISE / ratios[1], aE: 0, aI: 0, aW: 0, aO: 0 };
    const gearOf = (S) => Object.keys(ratios).find((g) => [...ON[g]].every((id) => S["k" + id] > 0.55));
    const PATH = { 1: ["first", "A", "small", "short", "long"], 2: ["first", "A", "small", "short", "long"], 3: ["first", "A", "B", "small", "large", "short", "long"], 4: ["first", "A", "E", "small", "short", "long", "mid"], 5: ["first", "B", "E", "large", "long", "mid"], 6: ["E", "long", "mid"], R: ["first", "B", "large", "long"] };
    const pose = (S) => {
      const g = S.wO !== 0 || S.wI !== 0 ? gearOf(S) : undefined, path = new Set(g ? PATH[g] : []), tone = (yes) => (yes ? C.power : null), aC1 = S.aI * SLOW, held = (id) => S["k" + id] > 0.55;
      input.place = ring1.place = spinZ(S.aI);
      input.tone = tone(g);
      ring1.tone = tone(path.has("first"));
      let a = 0;
      planets1.forEach((p) => { const at = aC1 + p.at, turn = inRing(at, Z.ring1, S.aI, Z.planet1), [x, y] = polar(orbit1, at); p.place = spinZ(turn, x, y); p.tone = tone(path.has("first")); a = sunFrom(at, Z.sun1, turn, Z.planet1); });
      sun1.place = spinZ(a);
      carrier1.place = spinZ(aC1);
      carrier1.tone = tone(path.has("first"));
      ring.place = output.place = spinZ(S.aO);
      ring.tone = output.tone = tone(g);
      hubs.D.place = middle.place = hubs.E.place = spinZ(S.aW);
      hubs.D.tone = held("D") ? C.held : tone(path.has("mid") || g === "3");
      middle.tone = hubs.E.tone = held("D") ? C.held : tone(path.has("mid"));
      let aL = 0, aS = 0;
      longs.forEach((p, i) => {
        const at = S.aW + p.at, turn = inRing(at, Z.ring, S.aO, Z.long), [x, y] = polar(orbitL, at), q = shorts[i], to = S.aW + q.at, [u, v] = polar(orbitS, to), way = Math.atan2(v - y, u - x) / RAD;
        const other = meshed(way, Z.long, turn, Z.short);
        p.place = spinZ(turn, x, y);
        q.place = spinZ(other, u, v);
        p.tone = tone(path.has("long"));
        q.tone = tone(path.has("short"));
        aL = sunFrom(at, Z.large, turn, Z.long);
        aS = sunFrom(to, Z.small, other, Z.short);
      });
      large.place = hubs.B.place = hubs.C.place = spinZ(aL);
      small.place = hubs.A.place = spinZ(aS);
      small.tone = hubs.A.tone = tone(path.has("small"));
      large.tone = hubs.B.tone = hubs.C.tone = held("C") ? C.held : tone(path.has("large"));
      const outer = { A: aC1, B: aC1, C: 0, D: 0, E: S.aI }, inner = { A: aS, B: aL, C: aL, D: S.aW, E: S.aW };
      plates.forEach((p) => {
        const k = S["k" + p.id];
        p.place = spinZ(p.lined ? inner[p.id] : outer[p.id], 0, 0, p.front - 0.12 - p.i * mix(0.31, 0.235, k));
        p.tone = k > 0.55 && !p.lined ? (p.id === "C" || p.id === "D" ? C.held : g ? C.power : null) : null;
      });
      pawl.place = then(swing([0, 0, 1], mix(0, -11, S.park)), shift(5.4, 5.3 - 0.1, 0));
      pawl.hide = false;
    };
    const tie = (S) => { const g = gearOf(S); if (g && [...ON[g]].every((id) => S["k" + id] > 0.98)) { S.wI = S.wO * ratios[g]; S.wW = CARRIER[g][0] * S.wI + CARRIER[g][1] * S.wO; } };
    const settle = (S, dt) => {
      const g = gearOf(S);
      if (!g) { S.wE = S.wI = toward(S.wE, IDLE, 30 * dt); S.wO = toward(S.wO, 0, 8 * dt); S.wW = 0; return; }
      S.wI = toward(S.wI, g === "R" ? CREEP : CRUISE, 14 * dt);
      S.wO = S.wI / ratios[g];
      S.wE = toward(S.wE, S.wI, 40 * dt);
      S.wW = CARRIER[g][0] * S.wI + CARRIER[g][1] * S.wO;
    };
    const NTH = { 1: "1st", 2: "2nd", 3: "3rd", 4: "4th", 5: "5th", 6: "6th", R: "Reverse" };
    const WHY = {
      1: "Clutch A drives the small sun. Brake D holds the carrier, so the planets can only turn on the spot. Small sun to big ring: the lowest gear.",
      2: "Clutch A still drives the small sun. Now brake C holds the large sun, and the planets have to walk round it. The carrier creeps along with them and adds some speed.",
      3: "Clutches A and B drive both suns at the same speed. The planets are trapped between them, so the whole second set turns as one block. Only the first set still gears down.",
      4: "Clutch E turns the carrier at engine speed, while A turns the small sun a little slower. The two mix, and the ring ends up just below engine speed.",
      5: "The carrier runs at engine speed and the large sun is slower. The planets roll on the slower sun and push the ring ahead. The output is now faster than the engine.",
      6: "The large sun is held completely. The planets roll round it at engine speed and push the ring ahead even more: the highest gear.",
      R: "Clutch B drives the large sun. Brake D holds the carrier, and the long planets sit alone between sun and ring, so the ring turns the other way.",
    };
    const named = (id) => CLUTCHES[id].name, Big = (text) => text[0].toUpperCase() + text.slice(1);
    const swap = (from, to) => {
      const off = [...ON[from]].find((id) => !ON[to].includes(id)), on = [...ON[to]].find((id) => !ON[from].includes(id)), stays = [...ON[to]].find((id) => ON[from].includes(id));
      return [
        { title: "The computer decides", time: 1.2, gear: from, to: () => ({}), text: `Speed and throttle say it is time for ${NTH[to].toLowerCase()}. Two small valves get ready: one to empty ${named(off)}, one to fill ${named(on)}. ${Big(named(stays))} stays closed.` },
        { title: `${Big(named(off))} hands over to ${named(on)}`, time: 2.4, gear: to, to: (S) => ({ ["k" + off]: [0, 0.1, 0.75], ["k" + on]: [1, 0.25, 0.95], wI: [S.wO * ratios[to], 0.15, 0.95], wE: [S.wO * ratios[to], 0.15, 0.95], wW: [CARRIER[to][0] * S.wO * ratios[to] + CARRIER[to][1] * S.wO, 0.15, 0.95] }),
          text: `One lets go exactly as the other takes hold, so the pull never stops. While the plates slip, the engine is brought ${ratios[to] < ratios[from] ? "down" : "up"} to its new speed.` },
        { title: `${NTH[to]} gear`, time: 1.8, gear: to, to: () => ({}), text: WHY[to] },
      ];
    };
    const plan = (from, to) => {
      const forward = (g) => Number(g) > 0, off = { kA: 0, kB: 0, kC: 0, kE: 0 };
      if (forward(from) && forward(to)) {
        if ([...ON[from]].some((id) => ON[to].includes(id))) return swap(from, to);
        const via = ["2", "3", "4", "5"].find((g) => g !== from && g !== to && [...ON[g]].some((id) => ON[from].includes(id)) && [...ON[g]].some((id) => ON[to].includes(id)));
        return [...swap(from, via), ...swap(via, to)];
      }
      if (Number(to) > 1) return [...plan(from, "1"), ...plan("1", to)]; // always pulls away in 1st
      const steps = [];
      if (forward(from) || from === "R") {
        steps.push({ title: "The car stops", time: 1.6, to: () => ({ wO: 0, wI: 0, wW: 0, wE: IDLE }), text: "You brake to a standstill. The engine idles on, because the oil in the torque converter can slip." });
        steps.push({ title: "The clutches open", time: 1.1, to: () => ({ ...off, kD: 1, wI: [IDLE, 0.3, 1] }), text: "Only brake D stays closed. With one of the five closed, no force can get through. That is neutral." });
      } else if (from === "P") steps.push({ title: "The pawl lifts out", time: 1.1, to: () => ({ park: 0 }), text: "A lever pulls the locking tooth out of the wheel on the output shaft. You must press the brake pedal first, or the car could roll." });
      if (to === "P") steps.push({ title: "The pawl drops in", time: 1.3, align: () => ["aO", -((((state.aO - 11.5) % 22.5) + 22.5) % 22.5)], alignAt: [0, 0.4], to: () => ({ park: [1, 0.4, 1] }), text: "A steel tooth swings into a notched wheel on the output shaft and locks it to the housing. It holds the car by itself, but on a hill the handbrake should take the weight." });
      else if (to === "N") { if (!steps.length) steps.push({ title: "Neutral", time: 1, to: () => ({}), text: "One brake is closed and all clutches are open. Nothing gets through." }); }
      else {
        const g = to, id = [...ON[g]].find((q) => q !== "D");
        steps.push({ title: `${Big(named(id))} fills with oil`, time: 1.4, to: () => ({ ["k" + id]: 1, wI: [0, 0, 0.9] }), text: `It ${CLUTCHES[id].does}. Brake D is on already. The brakes still hold the car, so the converter slips.` });
        steps.push({ title: `${NTH[g]} gear: off you go`, time: 2.4, to: () => ({ wE: [IDLE + 12, 0, 0.5], wO: [(IDLE + 6) / ratios[g], 0.1, 1] }), text: WHY[g] });
      }
      return steps.map((s) => ({ ...s, gear: s.gear ?? to }));
    };
    const says = (S) => {
      const g = gearOf(S);
      return { engine: S.wE * RPM, input: S.wI * RPM, output: Math.abs(S.wO) * RPM, ratio: g ? Math.abs(ratios[g]) : null, on: ["A", "B", "C", "D", "E"].filter((id) => S["k" + id] > 0.55), pull: g ? Math.abs(ratios[g]) : [..."ABCDE"].reduce((sum, id) => sum + S["k" + id], 0) > 1.4 && S.wO > 0 ? S.wI / S.wO : 0 };
    };
    return spreadOut({ gears: ["P", "R", "N", "1", "2", "3", "4", "5", "6"], tour: ["1", "2", "3", "4", "5", "6", "4", "2", "1", "N", "R", "P", "N"], start: "1", first: ["1", "2"], state, pose, tie, settle, plan, says, ratioOf: (g) => ratios[g], lockedIn: gearOf, angles: ["E", "I", "W", "O"],
      apply: (S, g) => { for (const id of "ABCDE") S["k" + id] = ON[g].includes(id) ? 1 : 0; S.park = g === "P" ? 1 : 0; },
      model: { look: { yaw: 1.1, pitch: 0.24 }, parts, cut: HALF,
        shells: [part("Transmission housing", C.light, turned([[10.5, 19], [10.8, 19], [10.8, -11], [6, -17.5], [2.4, -21], [2.2, -20.8], [5.8, -17.3], [10.5, -10.8]], 56), { place: spinZ(3) })] } }, (name, z, p) => {
      const along = { "Input shaft": 34, "Ring gear 1": 29, "Planet gear 1": 25, "Fixed sun gear": 22, "Carrier 1": 12, "Hub of clutch E": 13, "Clutch E plate": 16, "Clutch A plate": 6, "Hub of clutch A": 4, "Small sun": 4, "Clutch B plate": 1, "Hub of clutch B": -2, "Large sun": -5, "Hub of brake C": -5, "Brake C plate": -8, "Brake drum, fixed": -10, "Brake D plate": -14, "Carrier 2": -19, "Middle shaft": -19, "Long planet": -24, "Short planet": -24, "Ring gear 2": -30, "Output shaft": -35, "Parking pawl": -35 }[name] ?? 0;
      return [0, 0, along + (p.i !== undefined ? 1 - p.i * 0.35 : 0)];
    });
  };

  /* ---------- CVT ---------- */
  // The belt has a fixed length, so when it rides higher on one pulley it must ride lower on the other.
  const V = { apart: 17.6, low: 3.5, even: 5.7, tan: Math.tan(11 * RAD), half: 1.2, count: 96 };
  const around2 = (r1, r2) => { const lean = Math.asin((r2 - r1) / V.apart); return 2 * V.apart * Math.cos(lean) + Math.PI * (r1 + r2) + 2 * lean * (r2 - r1); };
  const LENGTH = around2(V.even, V.even);
  const partner = (r1) => { let a = 2, b = 10; for (let i = 0; i < 40; i++) { const c = (a + b) / 2; if (around2(r1, c) < LENGTH) a = c; else b = c; } return a; };
  const HIGH = partner(V.low);
  const cvt = () => {
    const parts = [], add = (...of) => { parts.push({ whole: true, ...part(...of) }); return parts.at(-1); };
    const X = -V.apart, F = -1.6; // the second pulley sits to the side; F places the first fixed cone
    // A cone of a pulley. side 1 leans away towards +z, -1 towards -z
    const cone = (side, back) => turned([[1.5, 0], ...[[1.9, 1.9 * V.tan], [8.3, 8.3 * V.tan], [8.5, 8.5 * V.tan + 0.7], [3.4, 8.5 * V.tan + 1.1], [3, back], [1.5, back]].map(([r, z]) => [r, z * side])], 64);
    const input = add("Input shaft", C.shaft, rod("z", 1, 11.5, 27));
    const shaft1 = add("First shaft", C.shaft, rod("z", 1.48, -9, 10.6)), shaft2 = add("Second shaft", C.shaft, join(rod("z", 1.48, -10, 9), rod("z", 2.8, 9, 10.2)));
    const fixed1 = add("Fixed cone", C.fixed, cone(-1, 5)), slide1 = add("Sliding cone", C.collar, join(cone(1, 4.2), pipe("z", 6.6, 7, 3, 5.6, 56)));
    const fixed2 = add("Fixed cone", C.fixed, cone(1, 5)), slide2 = add("Sliding cone", C.collar, join(cone(-1, 4.2), pipe("z", 6.6, 7, -5.6, -3, 56)));
    const wall1 = add("Fixed wall", C.fork, pipe("z", 1.48, 6.55, 8.3, 8.8, 48)), wall2 = add("Fixed wall", C.fork, pipe("z", 1.48, 6.55, -8.8, -8.3, 48));
    const oil1 = add("Oil pressure", C.oil, pipe("z", 3.2, 6.5, 0, 1, 40)), oil2 = add("Oil pressure", C.oil, pipe("z", 3.2, 6.5, 0, 1, 40));
    [fixed1, slide2, wall2, oil2].forEach((p) => { p.alpha = 0.24; }); // the belt runs behind these
    /* The belt: thin steel elements threaded on two packs of steel rings */
    const STEP = LENGTH / V.count, half = STEP * 0.45, slope = (y) => V.half - 0.03 + y * V.tan;
    const outline = [[-slope(-0.85), -0.85], [slope(-0.85), -0.85], [slope(0), 0], [0.32, 0], [0.32, 0.24], [0.98, 0.24], [0.8, 0.72], [0, 0.98], [-0.8, 0.72], [-0.98, 0.24], [-0.32, 0.24], [-0.32, 0], [-slope(0), 0]];
    const element = Solid.extrude("x", outline, -half, half), bands = join([-1, 1].map((s) => Solid.box(-STEP * 0.56, STEP * 0.56, 0.02, 0.21, s > 0 ? 0.36 : -1.08, s > 0 ? 1.08 : -0.36)));
    const links = range(V.count, () => [add("Steel element", C.loose, element), add("Steel rings", C.spring, bands)]);
    /* Forward and reverse, in front of the first pulley: a planetary set with pairs of planets */
    const T = { sun: 36, ring: 72, planet: 12, m: 0.17 }, r = (teeth) => teeth * T.m / 2, inner = r(T.sun + T.planet), outer = r(T.ring - T.planet), lean = Math.acos((inner ** 2 + outer ** 2 - r(24) ** 2) / (2 * inner * outer)) / RAD, THREE = [0, 120, 240];
    const cut = (...of) => { const p = add(...of); p.whole = false; return p; };
    const sun = cut("Sun gear", C.fixed, gear(T.sun, r(T.sun), 12.4, 14.4, { bore: 1 + GAP }));
    const ring = cut("Ring gear", C.fixed, join(ringGear(T.ring, r(T.ring), 6.7, 12.4, 14.4), turned([[6.7, 12.4], [7, 12.4], [7, 15.6], [6.7, 15.6]], 56)));
    const carrier = cut("Planet carrier", C.fixed, join(turned([[0.02, 10.6], [5.8, 10.6], [5.8, 11.2], [0.02, 11.2]], 48), turned([[2.2, 15.2], [5.8, 15.2], [5.8, 20.6], [5.5, 20.6], [5.5, 15.6], [2.2, 15.6]], 48), THREE.flatMap((a) => [[inner, a], [outer, a + lean]].map(([o, b]) => { const [x, y] = polar(o, b); return move(rod("z", 0.38, 11.2, 15.2), x, y, 0); }))));
    const planets = THREE.map((a) => [cut("Inner planet", C.loose, gear(T.planet, r(T.planet), 12.5, 14.3, { bore: 0.4 })), cut("Outer planet", C.loose, gear(T.planet, r(T.planet), 12.5, 14.3, { bore: 0.4 })), a]);
    const hub = cut("Clutch hub", C.fixed, turned([[1 + GAP, 20.2], [2.6, 20.2], [2.6, 16.2], [2.3, 16.2], [2.3, 19.8], [1 + GAP, 19.8]], 48));
    const plates = [];
    range(7, (i) => {
      const lined = i % 2 === 1, a = turned(lined ? [[2.6 + GAP, -0.13], [5.2, -0.13], [5.2, 0.13], [2.6 + GAP, 0.13]] : [[2.9, -0.13], [5.5 - GAP, -0.13], [5.5 - GAP, 0.13], [2.9, 0.13]], 48);
      plates.push(Object.assign(cut("Forward clutch plate", lined ? C.lining : C.collar, a), { i, lined, pack: "kF", from: 19.4 }));
      if (i < 5) plates.push(Object.assign(cut("Reverse brake plate", lined ? C.lining : C.collar, turned(lined ? [[7 + GAP, -0.13], [8.6, -0.13], [8.6, 0.13], [7 + GAP, 0.13]] : [[7.3, -0.13], [8.9, -0.13], [8.9, 0.13], [7.3, 0.13]], 56)), { i, lined, pack: "kR", from: 15.4 }));
    });
    const state = { gear: "N", g: 0, goal: 0.1, mode: "smooth", at: 0, v: 0, kF: 1, kR: 0, wE: 70, wI: 70, w1: 70, aE: 0, aI: 0, a1: 0, a2: 0, run: 0 };
    const radii = (S) => { const r1 = mix(V.low, HIGH, S.g); return [r1, partner(r1)]; };
    const pose = (S) => {
      const [r1, r2] = radii(S), drive = S.kF + S.kR > 0.6 && Math.abs(S.w1) > 0.5, back = S.kR > 0.5, tone = drive ? C.power : null, z = F + V.half - r1 * V.tan;
      input.place = sun.place = hub.place = spinZ(S.aI);
      shaft1.place = wall1.place = carrier.place = spinZ(S.a1);
      input.tone = sun.tone = hub.tone = shaft1.tone = carrier.tone = shaft2.tone = tone;
      hub.tone = !back ? tone : null;
      fixed1.place = spinZ(S.a1, 0, 0, F);
      slide1.place = spinZ(S.a1, 0, 0, F + 2 * V.half - 2 * r1 * V.tan);
      const F2 = F + 2 * V.half - (V.even * 2) * V.tan, s1 = F + 2 * V.half - 2 * r1 * V.tan + 4.2, s2 = F2 - 2 * V.half + 2 * r2 * V.tan - 4.2;
      shaft2.place = wall2.place = spinZ(S.a2, X);
      fixed2.place = spinZ(S.a2, X, 0, F2);
      slide2.place = spinZ(S.a2, X, 0, F2 - 2 * V.half + 2 * r2 * V.tan);
      oil1.place = then(stretch(1, 1, Math.max(0.05, 8.3 - s1)), spinZ(S.a1, 0, 0, s1));
      oil2.place = then(stretch(1, 1, Math.max(0.05, s2 + 8.3)), spinZ(S.a2, X, 0, -8.3));
      // Once round the belt: over the first pulley, along one side, round the second pulley and back
      const tilt = Math.asin((r2 - r1) / V.apart) / RAD, wrap1 = 180 - 2 * tilt, wrap2 = 180 + 2 * tilt, straight = V.apart * Math.cos(tilt * RAD), arc1 = r1 * wrap1 * RAD, arc2 = r2 * wrap2 * RAD;
      const z2 = F2 - V.half + r2 * V.tan; // the middles of the two V grooves are not always quite in line, so the belt runs a little askew
      const all = arc1 + arc2 + 2 * straight, up = 90 - tilt; // the belt leaves the first pulley at the top, at this angle
      links.forEach(([el, bd], i) => {
        let s = ((((i * STEP + S.run) % LENGTH) + LENGTH) % LENGTH) * all / LENGTH, x, y, turn, zone, beside = 0; // beside: 0 at the first pulley, 1 at the second
        if (s < arc1) { const a = -up + s / r1 / RAD; [x, y] = polar(r1, a); turn = a - 90; zone = 1; } else if ((s -= arc1) < straight) {
          const [p, q] = polar(r1, up), d = polar(1, up + 90); x = p + d[0] * s; y = q + d[1] * s; turn = up - 90; zone = 2; beside = s / straight;
        } else if ((s -= straight) < arc2) { const a = up + s / r2 / RAD; [x, y] = polar(r2, a); x += X; turn = a - 90; zone = 3; beside = 1; } else {
          s -= arc2; const [p, q] = polar(r2, -up), d = polar(1, -up + 90); x = X + p + d[0] * s; y = q + d[1] * s; turn = -up - 90; zone = 4; beside = 1 - s / straight;
        }
        el.place = bd.place = spinZ(turn, x, y, mix(z, z2, beside));
        // Between the pulleys, only the side that runs towards the second one is squeezed
        el.tone = drive && (zone === (back ? 4 : 2) || zone === 1 || zone === 3) ? C.power : null;
      });
      const aRing = back ? 0 : S.a1; // held by the brake, or turning along with everything else
      let aSun = 0;
      planets.forEach(([p, q, a]) => {
        const at = S.a1 + a, to = at + lean, [x, y] = polar(inner, at), [u, v] = polar(outer, to), turnQ = inRing(to, T.ring, S.aR ?? aRing, T.planet), way = Math.atan2(y - v, x - u) / RAD, turnP = meshed(way, T.planet, turnQ, T.planet);
        q.place = spinZ(turnQ, u, v);
        p.place = spinZ(turnP, x, y);
        p.tone = q.tone = tone;
        aSun = sunFrom(at, T.sun, turnP, T.planet);
      });
      sun.place = spinZ(aSun);
      ring.place = spinZ(S.aR ?? aRing);
      ring.tone = back ? C.held : tone;
      plates.forEach((p) => {
        const k = S[p.pack], fwd = p.pack === "kF", a = fwd ? (p.lined ? S.aI : S.a1) : (p.lined ? S.aR ?? aRing : 0);
        p.place = spinZ(a, 0, 0, p.from - p.i * mix(0.42, 0.28, k));
        p.tone = k > 0.55 && !p.lined ? (fwd ? tone : C.held) : null;
      });
    };
    const advance = (S, dt) => {
      const [r1, r2] = radii(S);
      S.run += S.w1 * RAD * r1 * dt;
      S.a2 += S.w1 * r1 / r2 * dt;
      // The ring gear follows from the sun and the carrier
      S.aR = (S.aR ?? 0) + (S.w1 + (S.wI - S.w1) * T.sun / T.ring) * dt;
    };
    const tie = (S) => { if (S.kF > 0.98) S.w1 = S.wI; else if (S.kR > 0.98) S.w1 = -S.wI; };
    const settle = (S, dt) => {
      if (S.gear === "D" && S.mode !== "hand") { // drives by itself: speeds up, holds, slows down
        S.at = (S.at + dt) % DRIVE.lasts;
        S.v = DRIVE.speed(S.at);
        S.g = toward(S.g, gFor(DRIVE.ratio(S.mode, S.v)), (S.mode === "steps" ? 1.6 : 0.6) * dt);
        const [r1, r2] = radii(S);
        S.goal = S.g;
        S.wE = S.wI = S.v * r2 / r1;
        return;
      }
      if (S.gear !== "N") S.g = toward(S.g, S.goal, 0.32 * dt);
      const goal = S.gear === "N" ? IDLE : S.gear === "R" ? CREEP : 70;
      S.wE = S.wI = toward(S.wE, goal, 24 * dt);
      if (S.gear === "N") S.w1 = toward(S.w1, 0, 30 * dt);
    };
    const plan = (from, to) => {
      const steps = [];
      if (from !== "N") steps.push({ title: "The car stops", time: 1.6, to: () => ({ w1: 0, wI: 0, g: 0, goal: 0, wE: IDLE }), text: "While the car slows down, the pulleys go back to the lowest ratio, ready to pull away again. The belt can only change its place while it runs." },
        { title: from === "D" ? "The forward clutch opens" : "The reverse brake opens", time: 1, to: () => ({ kF: 0, kR: 0, wI: [IDLE, 0.3, 1] }), text: "Now the sun gear turns, but nothing is locked to anything. The planets just spin." });
      if (to === "D") steps.push({ title: "The forward clutch closes", time: 1.3, to: () => ({ kF: 1, wI: [0, 0, 0.9], w1: 0 }), text: "It locks the input shaft to the planet carrier. The whole gear set turns as one block and changes nothing." }, { title: "Off you go", time: 2, to: () => ({ wI: 34, wE: [36, 0, 0.6], w1: 34, at: 0 }), text: "The first pulley turns at engine speed. The belt rides low on it and high on the second one: the strongest pull." });
      if (to === "R") steps.push({ title: "The reverse brake closes", time: 1.3, to: () => ({ kR: 1, wI: [0, 0, 0.9], w1: 0 }), text: "It holds the ring gear still. The planets come in pairs, so the carrier has to turn the other way round." }, { title: "Backwards", time: 2, to: () => ({ wI: 30, wE: [33, 0, 0.6], w1: -30 }), text: "The pulleys and the belt now run backwards, still in the lowest ratio." });
      return steps.length ? steps : [{ title: "Neutral", time: 1, to: () => ({}), text: "Nothing is locked." }];
    };
    const says = (S) => { const [r1, r2] = radii(S), on = S.kF > 0.5 || S.kR > 0.5; return { engine: S.wE * RPM, output: Math.abs(S.w1 * r1 / r2) * RPM, ratio: r2 / r1, r1: r1 * 10, r2: r2 * 10, on }; };
    return spreadOut({ gears: ["R", "N", "D"], start: "N", first: ["N", "D"], state, pose, tie, settle, advance, plan, says, ratioOf: (g) => (g === "N" ? 0 : 1), lockedIn: (S) => (S.kF > 0.5 ? "D" : S.kR > 0.5 ? "R" : undefined), angles: ["E", "I", "1"],
      apply: (S, g) => { S.kF = g === "D" ? 1 : 0; S.kR = g === "R" ? 1 : 0; },
      model: { look: { yaw: 2.65, pitch: 0.32 }, parts, cut: HALF } }, (name, z, p) => {
      if (p === fixed1 || p === slide2 || p === wall2 || p === oil2) return [0, 0, p === fixed1 ? -9 : p === slide2 ? -7 : -12];
      if (p === slide1 || p === wall1 || p === oil1) return [0, 0, p === slide1 ? 3 : 7];
      if (p === fixed2 || p === shaft2) return [0, 0, 5];
      const front = { "Input shaft": 22, "Clutch hub": 20, "Forward clutch plate": 17, "Sun gear": 15, "Inner planet": 13, "Outer planet": 13, "Ring gear": 11, "Reverse brake plate": 11, "Planet carrier": 8 }[name];
      if (front) return [0, 0, front];
    }, [{ g: 0 }, { g: 1 }]);
  };

  // The automatic drive of the CVT model: its speed over time, and the ratio for each speed.
  // Smooth keeps the engine at one speed. Steps pretends to have six gears.
  const LOWEST = HIGH / V.low, DRIVE = {
    lasts: 19, steps: range(6, (i) => LOWEST ** (1 - i * 0.4)), top: 70 * LOWEST, start: 34 / LOWEST,
    speed: (t) => (t < 11 ? mix(DRIVE.start, DRIVE.top, t / 11) : t < 13 ? DRIVE.top : mix(DRIVE.top, DRIVE.start, (t - 13) / 6)),
    ratio: (mode, v) => (mode === "steps" ? DRIVE.steps.find((q) => v * q <= 82) ?? 1 / LOWEST : clamp(70 / v, 1 / LOWEST, LOWEST)),
  };
  const gFor = (ratio) => { let a = 0, b = 1; for (let i = 0; i < 24; i++) { const g = (a + b) / 2, r1 = mix(V.low, HIGH, g); if (partner(r1) / r1 > ratio) a = g; else b = g; } return a; };

  return { converter, planetary, sixSpeed, cvt, ratios, DRIVE, LOWEST };
})();
