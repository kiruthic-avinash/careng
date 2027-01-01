// The automatic and the CVT for transmission.html: a torque converter, one planetary gear set, a complete 6-speed
// planetary transmission, and a variator with a steel push belt. Models work like those in js/gearboxes.js.
const Automatics = (() => {
  const { COLOR: C, RAD, clamp, span, ease, mix, range, polar, quad, gear, ringGear, splined, meshed, inRing, sunFrom, sector, turned, spinZ, shift, stretch, swing, then,
    coil, finish, arc, circle, extrude, band, rod, pipe, move, join, block } = GearKit;
  const { part, toward, spreadOut, HALF, GAP, RPM, IDLE, CRUISE, CREEP } = Gearboxes;
  const OUT = "#e07a3c"; // the driven part where a model has one part driving and another driven

  // Stripes painted on smooth round parts, because those look the same however far they have turned. One is wider, so that turns
  // can be counted. line runs along the surface: [distance from the shaft, place along it]. half is in degrees.
  const PAINT = "#f4f1e6", stripes = (count, half, wide) => range(count, (i) => [(i + 0.5) * 360 / count, i ? half : wide]);
  const painted = (line, list) => finish(list.flatMap(([at, half]) => line.slice(1).flatMap(([r2, z2], i) => range(6, (k) => {
    const [r1, z1] = line[i], a = at - half + k * half / 3, b = a + half / 3;
    return quad([...polar(r1, a), z1], [...polar(r1, b), z1], [...polar(r2, b), z2], [...polar(r2, a), z2]);
  }).flat())));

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
    const marks = stripes(6, 3, 8);
    const coverMarks = add("Cover", PAINT, join(painted([[13.25, -0.55], [13.25, 6.22], [11.92, 7.45], [4.2, 7.45]], marks), painted([[11.67, 6.85], [12.74, 5.88], [12.74, 2.4]], marks))); // outside, and inside where the friction ring doesn't press
    const pumpMarks = add("Pump", PAINT, painted(range(17, (i) => { const [x, , z] = inside(mix(232, 342, i / 16), shell + 0.36); return [x, z]; }), marks));
    const flexMarks = add("Flexplate", PAINT, join(marks.map(([at, half]) => extrude("z", sector(FLEX.rim + 0.5, 12.9, at, half), 8.45, 8.55))));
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
  // Built like the Allison 1000: three simple planetary sets in a row, with the tooth counts of the real gears. Each carrier
  // turns the ring of the next set: carrier 1 is ring 2, carrier 2 is ring 3, and carrier 3 is the output. The input always
  // turns sun 1. Clutch C1 joins the input to the main shaft with suns 2 and 3, and clutch C2 joins it to carrier 2. Brakes C3,
  // C4 and C5 hold rings 1, 2 and 3. Everything follows from three speeds: input (I), carrier 2 (W) and output (O).
  const SETS = { 1: { sun: 61, planet: 25, ring: 111 }, 2: { sun: 57, planet: 27, ring: 111 }, 3: { sun: 49, planet: 27, ring: 103 } };
  const ON = { 1: "15", 2: "14", 3: "13", 4: "12", 5: "23", 6: "24", R: "35", N: "5", P: "5" };
  const [Q1, Q2, Q3] = [1, 2, 3].map((n) => SETS[n].ring / SETS[n].sun);
  const SLOW = 1 / (1 + Q1); // carrier 1 when ring 1 is held, as a share of the input
  // How fast carrier 2 and the main shaft turn in each gear, with the input at 1
  const CARRIER = { 1: 0, 2: 1 / (1 + Q2), 3: (1 + Q2 * SLOW) / (1 + Q2), 4: 1, 5: 1, 6: 1, R: 0 };
  const MAIN = { 1: 1, 2: 1, 3: 1, 4: 1, 5: 1 + Q2 * (1 - SLOW), 6: 1 + Q2, R: -Q2 * SLOW };
  const ratios = Object.fromEntries(Object.keys(MAIN).map((g) => [g, (1 + Q3) / (MAIN[g] + Q3 * CARRIER[g])]));
  /* How the power flows, worked out from the teeth. T holds the turning force on the three suns, with the input's at 1. */
  const FLOW = Object.fromEntries(Object.keys(ratios).map((g) => {
    const t3 = ratios[g] / (1 + Q3), t2 = "23".includes(g) ? Q3 * t3 / (1 + Q2) : "56R".includes(g) ? -t3 : 0, t1 = "35R".includes(g) ? Q2 * t2 / (1 + Q1) : 0;
    const M = MAIN[g], W = CARRIER[g], X = ((1 + Q2) * W - M) / Q2, Y = ((1 + Q1) * X - 1) / Q1;
    const member = (part, speed, force) => ({ part, speed: Math.abs(speed) < 1e-9 ? 0 : speed, force, power: Math.abs(speed) < 1e-9 ? 0 : speed * force }); // power above 0 goes into the set
    const set = (n, t, q, sun, ring, carrier) => (t ? [member(`Sun ${n}`, sun, t), member(`Ring ${n}`, ring, q * t), member(`Carrier ${n}`, carrier, -(1 + q) * t)] : []);
    return [g, { T: [t1, t2, t3], sets: [set(1, t1, Q1, 1, Y, X), set(2, t2, Q2, M, X, W), set(3, t3, Q3, M, W, 1 / ratios[g])] }];
  }));
  const PIECES = {
    in: "Input shaft", drum: "Clutch drum", C1: "Clutch C1", C2: "Clutch C2", main: "Main shaft", s1: "Sun 1", p1: "Planets 1", x: "Carrier 1 + ring 2",
    s2: "Sun 2", p2: "Planets 2", w: "Carrier 2 + ring 3", s3: "Sun 3", p3: "Planets 3", o: "Carrier 3", out: "Output shaft",
  };
  const pc = (v) => `${Math.round(Math.abs(v) * 100)} %`, times = (v) => Math.abs(v).toFixed(2);
  const powerOf = (g, n, part) => Math.abs(FLOW[g].sets[n - 1].find((m) => m.part.startsWith(part)).power);
  const SUN3 = "in drum C1 main s3 p3 o out", RING3 = "in drum C2 w p3 o out";
  // ways: each way the force takes from the input to the output, and its share. steps: the texts, one way at a time. A step
  // names its way, and its parts where it is only about a piece of it. all: what the ways do together.
  const GEARS = {
    1: { held: "Ring 3 and carrier 2, by brake C5", ways: [[1, SUN3]], steps: [
      { title: "Through set 3", way: 0, text: "Clutch C1 joins the clutch drum to the main shaft, so sun 3 turns as fast as the input. It pushes planets 3 round. Brake C5 holds ring 3, so the planets can't just spin on the spot. They climb along the inside of the ring and take carrier 3 with them, and that is the output." }],
      all: `Sun 3 turns ${times(ratios[1])} times while the output turns once. What is lost in speed is won in force: the output pushes about three times as hard as the input. Sets 1 and 2 only turn along.` },
    2: { held: "Ring 2 and carrier 1, by brake C4", ways: [[powerOf(2, 3, "Sun"), SUN3], [powerOf(2, 3, "Ring"), "in drum C1 main s2 p2 w p3 o out"]], steps: [
      { title: "Way 1: straight to sun 3", way: 0, text: "This way is the same as in 1st: through clutch C1 and the main shaft to sun 3, which pushes planets 3 from the inside." },
      { title: "Way 2: through set 2", way: 1, text: `Sun 2 sits on the main shaft as well. Brake C4 holds ring 2, so planets 2 climb along it and turn carrier 2, at ${pc(CARRIER[2])} of the input's speed. Carrier 2 is fixed to ring 3. So ring 3, which stood still in 1st, now pushes planets 3 from the outside.` }],
      all: `Both ways meet in planets 3. Because ring 3 moves along, carrier 3 has to turn faster: the output turns once for every ${times(ratios[2])} turns of the input.` },
    3: { held: "Ring 1, by brake C3", ways: [[powerOf(3, 3, "Sun"), SUN3], [powerOf(3, 2, "Sun"), "in drum C1 main s2 p2 w p3 o out"], [powerOf(3, 1, "Sun"), "in drum s1 p1 x p2 w p3 o out"]], steps: [
      { title: "Way 1: straight to sun 3", way: 0, text: "This way stays as it was in 1st and 2nd: clutch C1, the main shaft and sun 3." },
      { title: "Way 2: through set 2", way: 1, text: "This way was there in 2nd too. Sun 2 pushes planets 2, and they turn carrier 2 and ring 3." },
      { title: "Way 3: through set 1", way: 2, text: `This way is new. Sun 1 always turns with the clutch drum. Brake C3 now holds ring 1, so planets 1 climb along it and turn carrier 1, at ${pc(SLOW)} of the input's speed. Carrier 1 is fixed to ring 2, which stood still in 2nd. Now it helps to push planets 2.` }],
      all: `All three sets work. With ring 2 moving, carrier 2 and ring 3 speed up from ${pc(CARRIER[2])} to ${pc(CARRIER[3])} of the input's speed. So the output turns once for every ${times(ratios[3])} turns of the input.` },
    4: { held: "Nothing", ways: [[powerOf(4, 3, "Sun"), SUN3], [powerOf(4, 3, "Ring"), RING3]], steps: [
      { title: "Way 1: clutch C1 to sun 3", way: 0, text: "Clutch C1 still turns the main shaft and sun 3 as fast as the input." },
      { title: "Way 2: clutch C2 to ring 3", way: 1, text: "Clutch C2 is closed for the first time. It joins the clutch drum to carrier 2, through a hollow shaft round the main shaft. Carrier 2 is fixed to ring 3, so ring 3 now turns as fast as the input too." }],
      all: "Sun 3 and ring 3 turn equally fast, so the planets between them can't roll. Set 3 turns as one block: one turn in gives one turn out, with the same force. Sets 1 and 2 turn along as part of the block and carry nothing." },
    5: { held: "Ring 1, by brake C3", ways: [[powerOf(5, 3, "Ring"), RING3], [powerOf(5, 3, "Sun"), "in drum C2 w p2 s2 main s3 p3 o out"], [powerOf(5, 1, "Sun"), "w p2 x p1 s1 drum", "goes back"]], steps: [
      { title: "Way 1: straight to ring 3", way: 0, text: "Clutch C1 is open now. Clutch C2 turns carrier 2, and ring 3 with it, as fast as the input." },
      { title: "Way 2: through set 2", way: 1, text: `Carrier 2 also pushes planets 2 round. Ring 2 turns at only ${pc(SLOW)} of the input's speed, so the planets roll along it and drive sun 2 ahead, to ${times(MAIN[5])} times the input's speed. Here sun 2 drives the main shaft, which takes this speed to sun 3.` },
      { title: "What slows ring 2 down", way: 2, text: "Planets 2 push on ring 2 as well. It is fixed to carrier 1. Brake C3 holds ring 1, so set 1 lets them turn only slowly. Their push goes on through planets 1 and sun 1, back into the clutch drum. So a small part of the power goes round in a circle." }],
      all: `Ring 3 is as fast as the input, and sun 3 is even faster. So the output turns ${times(1 / ratios[5])} times for each turn of the input. This is an overdrive: more speed, but less force.` },
    6: { held: "Ring 2 and carrier 1, by brake C4", ways: [[powerOf(6, 3, "Ring"), RING3], [powerOf(6, 3, "Sun"), "in drum C2 w p2 s2 main s3 p3 o out"]], steps: [
      { title: "Way 1: straight to ring 3", way: 0, text: "As in 5th, clutch C2 turns carrier 2 and ring 3 as fast as the input." },
      { title: "Way 2: through set 2", way: 1, text: `Brake C4 now holds ring 2 completely. Planets 2 have to roll along a ring that stands still, so they drive sun 2 even further ahead, to ${times(MAIN[6])} times the input's speed. The main shaft takes this to sun 3.` }],
      all: `Ring 3 is as fast as in 5th, but sun 3 is faster. So the output turns ${times(1 / ratios[6])} times for each turn of the input. That is the highest gear. Set 1 only turns along.` },
    R: { held: "Ring 1, by brake C3. Ring 3 and carrier 2, by brake C5", ways: [[1, "in drum s1 p1 x p2 s2 main s3 p3 o out"]], steps: [
      { title: "Set 1 slows down", way: 0, parts: "in drum s1 p1 x", text: `Clutches C1 and C2 are both open, so sun 1 is the only way out of the clutch drum. Brake C3 holds ring 1. Planets 1 climb along it and turn carrier 1 and ring 2 forwards, at ${pc(SLOW)} of the input's speed.` },
      { title: "Set 2 turns it round", way: 0, parts: "x p2 s2 main", text: `Brake C5 holds carrier 2, so planets 2 can only spin on the spot. Ring 2 turns them, and they push sun 2 the other way. So sun 2 and the main shaft turn backwards, at ${pc(MAIN.R)} of the input's speed.` },
      { title: "Set 3 slows down again", way: 0, parts: "main s3 p3 o out", text: "Brake C5 holds ring 3 too. So set 3 works as in 1st: planets 3 climb along the ring and take carrier 3 with them. But sun 3 turns backwards, so the output does too." }],
      all: `The force goes through all three sets, one after the other. The output turns backwards once for every ${times(ratios.R)} turns of the input. That makes reverse slower and stronger than 1st.` },
  };
  // What each set does to the power, and where it hands it on
  const IDLE_SET = (n) => `Nothing holds ring ${n}, so the planets have nothing to push against. This set only turns along and hands nothing on.`;
  const DOES = {
    1: [0, 0, "Ring 3 is held. Carrier 3 turns at about a third of the speed of sun 3, with about three times the force. It hands this to the output shaft."],
    2: [0, "Ring 2 is held. Carrier 2 turns slower than sun 2, with more force. It is fixed to ring 3, and that is how it hands the power to set 3.", "Gets power from two sides: from sun 3, and from set 2 through ring 3. Carrier 3 adds the two up and hands the sum to the output shaft."],
    3: ["Ring 1 is held. Carrier 1 turns much slower than sun 1, with nearly three times the force. It is fixed to ring 2, and that is how it hands the power to set 2.", "Gets power from set 1 through ring 2, and its own share through sun 2. Carrier 2 adds them up and hands the sum to ring 3.", "Gets the sum of sets 1 and 2 through ring 3, and its own share through sun 3. Carrier 3 adds them up again and hands all of it to the output shaft."],
    4: [0, 0, "Sun 3 and ring 3 turn equally fast, so nothing rolls and nothing is changed. Carrier 3 just adds up the two halves and hands them to the output shaft."],
    5: ["Works the other way round. It gets a little power from set 2 through carrier 1, and sun 1 takes it back to the clutch drum. By doing so, it slows ring 2 down without stopping it.", "Carrier 2 drives it. Sun 2 turns faster than the carrier, with less force, and hands this to sun 3 through the main shaft. A small part goes to set 1 through ring 2.", "Sun 3 comes in fast with little force, and ring 3 slower with more. Carrier 3 adds them up. It turns faster than the input, with less force."],
    6: [0, "Carrier 2 drives it, and ring 2 is held. Sun 2 turns nearly three times as fast as the carrier, with a third of the force. It hands this to sun 3 through the main shaft.", "As in 5th, it adds up a fast sun 3 and a slower ring 3. Carrier 3 turns faster than the input, with less force."],
    R: ["Ring 1 is held, as in 3rd. Carrier 1 turns slower than sun 1, with more force, and hands this to set 2 through ring 2.", "Carrier 2 is held, so this set turns the direction round. Ring 2 comes in forwards, and sun 2 leaves backwards. The main shaft hands this to sun 3.", "Ring 3 is held, as in 1st. Carrier 3 turns slower than sun 3, with three times the force, and hands this to the output shaft, backwards."],
  };
  const ENDS = { // where a part gets its power from, and where it hands it to
    from: (g, part) => ({ "Sun 1": "clutch drum", "Sun 2": "clutch C1", "Sun 3": Number(g) < 5 ? "clutch C1" : "set 2", "Ring 2": "set 1", "Ring 3": Number(g) < 4 ? "set 2" : "clutch C2", "Carrier 1": "set 2", "Carrier 2": "clutch C2" })[part],
    to: (part) => ({ "Sun 1": "clutch drum", "Sun 2": "set 3", "Ring 2": "set 1", "Carrier 1": "set 2", "Carrier 2": "set 3", "Carrier 3": "output shaft" })[part],
  };
  const POWER = { GEARS, FLOW, PIECES, DOES, IDLE_SET, ENDS };
  // The parking gear on the third carrier, and the pawl that hangs on a pin in the housing. Its outline is given as it lies
  // in Park, with the tooth at the top and the pin beside it. Then all of it is turned round the shaft by "at".
  const PARK = { teeth: 22, root: 5.6, tip: 6.5, wide: 0.22, pin: [-3.7, 6.5], lift: 15, at: -40, room: 10.5 };
  PARK.pawl = [[-0.44, 6.65], [-0.26, 5.8], [0.26, 5.8], [0.44, 6.65], [0.55, 7.4], [0.2, 7.55], ...arc(...PARK.pin, 0.6, 75, 285, 14)];
  // How far the output shaft must turn until a notch is under the tooth, the shorter way
  PARK.toNotch = (angle) => { const step = 360 / PARK.teeth, off = 90 + PARK.at - step / 2 - angle; return off - step * Math.round(off / step); };
  PARK.place = (park) => then(swing([0, 0, 1], PARK.lift * (1 - park), [...PARK.pin, 0]), spinZ(PARK.at));
  // The colours of this model only, chosen by the user: what is held still, what passes the force on, and the output
  const SIGNAL = { held: "#d2483a", power: "#4fae62", output: "#4c9ee0" };
  const sixSpeed = () => {
    const m = 0.15, r = (teeth) => teeth * m / 2, parts = [], add = (...of) => { parts.push(part(...of)); return parts.at(-1); }, FOUR = [0, 90, 180, 270];
    // The gears, the pins they turn on, the parking pawl and the three shafts are whole. Everything else is cut in half.
    const whole = (...of) => Object.assign(add(...of), { whole: true });
    const FRONT = { 1: 4.6, 2: -2.4, 3: -8.6 }, WIDE = 2.2, orbit = (n) => r(SETS[n].sun + SETS[n].planet), OUTER = { 1: 8.95, 2: 8.95, 3: 8.4 };
    const pins = (n, from, to) => join(...FOUR.map((a) => { const [x, y] = polar(orbit(n), a); return move(rod("z", 0.6, from, to), x, y, 0); }));
    const planets = (n) => FOUR.map((at) => Object.assign(whole(`Planet gear ${n}`, C.loose, gear(SETS[n].planet, r(SETS[n].planet), FRONT[n] - WIDE + 0.05, FRONT[n] - 0.05, { bore: 0.64 })), { at }));
    const sun = (n, bore) => whole(`Sun gear ${n}`, C.fixed, gear(SETS[n].sun, r(SETS[n].sun), FRONT[n] - WIDE, FRONT[n], { bore }));
    const ring = (n) => whole(`Ring gear ${n}`, C.fixed, ringGear(SETS[n].ring, r(SETS[n].ring), OUTER[n], FRONT[n] - WIDE, FRONT[n]));
    /* Shapes, from the engine backwards */
    const input = [whole("Input shaft", C.shaft, rod("z", 1.1, 16.7, 25)), add("Input shaft", C.shaft, turned([[0.02, 16.9], [8, 16.9], [8, 16.5], [0.02, 16.5]], 64))];
    const drum = add("Clutch drum", C.fixed, turned([[7.6, 16.46], [8, 16.46], [8, 6.3], [2.6, 6.3], [2.6, 4.64], [2.15, 4.64], [2.15, 6.7], [7.6, 6.7]], 64));
    const hub1 = add("C1 hub", C.fixed, turned([[4.6, 15.9], [4.9, 15.9], [4.9, 12.7], [1.44, 12.7], [1.44, 13], [4.6, 13]], 56));
    const hub2 = add("C2 hub", C.fixed, turned([[4.6, 10.9], [4.9, 10.9], [4.9, 7.6], [2, 7.6], [2, -1.56], [1.55, -1.56], [1.55, 7.9], [4.6, 7.9]], 56));
    const main = whole("Main shaft", C.shaft, rod("z", 1.35, -10.7, 15.6));
    const sun1 = sun(1, 2.15), planets1 = planets(1), ring1 = ring(1), sun2 = sun(2, 1.4), planets2 = planets(2), ring2 = ring(2), sun3 = sun(3, 1.4), planets3 = planets(3), ring3 = ring(3);
    const carrier1 = [add("Carrier 1", C.fixed, turned([[2.1, 1.9], [8.95, 1.9], [8.95, -2.36], [8.6, -2.36], [8.6, 1.5], [2.1, 1.5]], 72)), whole("Carrier 1", C.fixed, pins(1, 1.7, 4.8))];
    const carrier2 = [add("Carrier 2", C.fixed, join(turned([[1.55, -1.6], [7.3, -1.6], [7.3, -2], [1.55, -2]], 64), turned([[1.5, -5], [8.4, -5], [8.4, -8.56], [8, -8.56], [8, -5.4], [1.5, -5.4]], 64))), whole("Carrier 2", C.fixed, pins(2, -5.2, -1.8))];
    const carrier3 = [add("Carrier 3", C.fixed, join(turned([[0.02, -11.2], [6.5, -11.2], [6.5, -11.6], [0.02, -11.6]], 64), pipe("z", 5, 5.42, -13.36, -11.6, 64))), whole("Carrier 3", C.fixed, pins(3, -11.4, -8.4))];
    const output = whole("Output shaft", C.shaft, rod("z", 1.7, -23, -11.4));
    const parking = whole("Parking gear", C.shaft, band("z", splined(PARK.teeth, PARK.root, PARK.tip, PARK.wide), circle(5.45, 88), -13.4, -12.2));
    const pawl = whole("Parking pawl", C.collar, join(extrude("z", PARK.pawl, -13.3, -12.3), move(rod("z", 0.3, -13.8, -11.9), ...PARK.pin, 0)));
    // Every pack: plates in turn on the outer and on the inner part, and a piston that presses them together
    const PACKS = { 1: [4.9, 7.6, 15.7, 13.6], 2: [4.9, 7.6, 10.7, 8.6], 3: [OUTER[1], 11, FRONT[1] - 0.05], 4: [OUTER[2], 11, FRONT[2] - 0.05], 5: [OUTER[3], 11, FRONT[3] - 0.05] };
    const plates = [];
    for (const [id, [a, b, front]] of Object.entries(PACKS)) {
      range(7, (i) => {
        const lined = i % 2 === 1, shape = turned(lined ? [[a + 2 * GAP, -0.11], [b - 0.3, -0.11], [b - 0.3, 0.11], [a + 2 * GAP, 0.11]] : [[a + 0.3, -0.11], [b - 2 * GAP, -0.11], [b - 2 * GAP, 0.11], [a + 0.3, 0.11]], 56);
        plates.push(Object.assign(add(`${id > 2 ? "Brake" : "Clutch"} C${id} plate`, lined ? C.lining : C.collar, shape), { id, i, lined, front }));
      });
      if (id > 2) add("Case wall", C.fork, join(turned([[11, front + 0.3], [11.35, front + 0.3], [11.35, front - 2.5], [11, front - 2.5]], 72), ...range(12, (i) => extrude("z", sector(11.3, 11.66, i * 30 + 15, 3.5), front - 2.2, front)))).pack = id; // keys lock it to the housing
    }
    // Stripes on everything that can turn. The fixed walls have none. They lie just above the surface, outside and inside.
    const SIX = stripes(6, 3, 8), HUB = stripes(6, 5, 13), SHAFT = stripes(3, 11, 28), up = 0.03;
    const marks = [
      [input[0], SHAFT, [[0.3, 25 + up], [1.1 + up, 25 + up], [1.1 + up, 16.9]]], [input[1], SIX, [[1.5, 16.9 + up], [8 + up, 16.9 + up], [8 + up, 16.5]]], [input[1], SIX, [[2, 16.5 - up], [7.5, 16.5 - up]]],
      [drum, SIX, [[8 + up, 16.46], [8 + up, 6.3 - up], [2.7, 6.3 - up]]], [drum, SIX, [[7.6 - up, 16.4], [7.6 - up, 6.7 + up], [2.3, 6.7 + up]]],
      [hub1, HUB, [[4.6 - up, 15.85], [4.6 - up, 13 + up], [1.5, 13 + up]]], [hub1, HUB, [[1.5, 12.7 - up], [4.9, 12.7 - up]]],
      [hub2, HUB, [[4.6 - up, 10.85], [4.6 - up, 7.9 + up], [1.6, 7.9 + up]]], [hub2, HUB, [[4.9, 7.6 - up], [2 + up, 7.6 - up], [2 + up, -1.5]]],
      [main, SHAFT, [[0.3, 15.6 + up], [1.35 + up, 15.6 + up], [1.35 + up, -10.65]]],
      [ring1, SIX, [[8.56, 4.6 + up], [8.95 + up, 4.6 + up], [8.95 + up, 2.4 - up], [8.56, 2.4 - up]]], [ring2, SIX, [[8.95 + up, -2.3], [8.95 + up, -4.6 - up], [8.56, -4.6 - up]]], [ring3, SIX, [[8.4 + up, -8.5], [8.4 + up, -10.8 - up], [7.96, -10.8 - up]]],
      [carrier1[0], SIX, [[2.2, 1.9 + up], [8.95 + up, 1.9 + up], [8.95 + up, -2.3]]], [carrier1[0], SIX, [[8.6 - up, -2.3], [8.6 - up, 1.5 - up], [2.2, 1.5 - up]]],
      [carrier2[0], SIX, [[2.1, -1.6 + up], [7.3, -1.6 + up]]], [carrier2[0], SIX, [[1.6, -5 + up], [8.4 + up, -5 + up], [8.4 + up, -8.5]]], [carrier2[0], SIX, [[8 - up, -8.5], [8 - up, -5.4 - up], [1.6, -5.4 - up]]],
      [carrier3[0], HUB, [[1.8, -11.2 + up], [6.5 + up, -11.2 + up], [6.5 + up, -11.6]]], [carrier3[0], HUB, [[1.8, -11.6 - up], [5 - up, -11.6 - up], [5 - up, -13.3]]],
      [output, SHAFT, [[1.7 + up, -11.7], [1.7 + up, -23 - up], [0.3, -23 - up]]],
    ].map(([owner, list, line]) => Object.assign(add(owner.name, PAINT, painted(line, list)), { whole: owner.whole, owner }));
    const state = { gear: "1", k1: 1, k2: 0, k3: 0, k4: 0, k5: 1, park: 0, way: 0, wE: CRUISE, wI: CRUISE, wW: 0, wO: CRUISE / ratios[1], aE: 0, aI: 0, aW: 0, aO: 0 };
    const gearOf = (S) => Object.keys(ratios).find((g) => [...ON[g]].every((id) => S["k" + id] > 0.55));
    // The angle of a ring from a planet inside it
    const ringFrom = (toward, teeth, planetAngle, planet) => toward - (toward + 180 / planet - planetAngle) * planet / teeth;
    const pose = (S) => {
      // While one pack hands over to the next, both gears pass on a part of the force, so the parts of both are green
      const moves = S.wO !== 0 || S.wI !== 0, g = moves ? gearOf(S) : undefined, step = S.aim && S.aim !== g ? undefined : GEARS[g]?.steps[S.way - 1], held = (id) => S["k" + id] > 0.55;
      const tone = (yes) => (yes ? SIGNAL.power : null), path = step ? (step.parts ?? GEARS[g].ways[step.way][1]).split(" ") : moves ? Object.keys(ratios).filter((q) => [...ON[q]].every((id) => S["k" + id] > 0.03)).flatMap((q) => GEARS[q].ways.flatMap(([, parts]) => parts.split(" "))) : [], on = (key) => tone(path.includes(key)), all = (list, more) => list.forEach((p) => Object.assign(p, more));
      // The planets of a set sit on its carrier. Each is turned by the ring or the sun, and turns the other one.
      const roll = (n, list, carrier, { ring: q, sun: s }) => {
        const { sun: zs, planet: zp, ring: zr } = SETS[n];
        let other = 0;
        list.forEach((p) => {
          const at = carrier + p.at, turn = q === undefined ? meshed(at, zs, s, zp) : inRing(at, zr, q, zp);
          p.place = spinZ(turn, ...polar(orbit(n), at));
          p.tone = on("p" + n);
          other = q === undefined ? ringFrom(at, zr, turn, zp) : sunFrom(at, zs, turn, zp);
        });
        return other;
      };
      const aM = roll(3, planets3, S.aO, { ring: S.aW }), aX = roll(2, planets2, S.aW, { sun: aM }), aY = roll(1, planets1, aX, { sun: S.aI });
      all(input, { place: spinZ(S.aI), tone: on("in") });
      Object.assign(drum, { place: spinZ(S.aI), tone: on("drum") });
      Object.assign(sun1, { place: spinZ(S.aI), tone: on("s1") });
      Object.assign(ring1, { place: spinZ(aY), tone: held(3) ? SIGNAL.held : null });
      all([...carrier1, ring2], { place: spinZ(aX), tone: held(4) ? SIGNAL.held : on("x") });
      all([...carrier2, ring3], { place: spinZ(S.aW), tone: held(5) ? SIGNAL.held : on("w") });
      Object.assign(hub2, { place: spinZ(S.aW), tone: held(5) ? SIGNAL.held : on("C2") });
      Object.assign(hub1, { place: spinZ(aM), tone: on("C1") });
      Object.assign(main, { place: spinZ(aM), tone: on("main") });
      Object.assign(sun2, { place: spinZ(aM), tone: on("s2") });
      Object.assign(sun3, { place: spinZ(aM), tone: on("s3") });
      all([...carrier3, output, parking], { place: spinZ(S.aO), tone: S.park > 0.9 ? SIGNAL.held : SIGNAL.output });
      const inner = { 1: aM, 2: S.aW, 3: aY, 4: aX, 5: S.aW };
      plates.forEach((p) => {
        const k = S["k" + p.id];
        p.place = spinZ(p.lined ? inner[p.id] : p.id > 2 ? 0 : S.aI, 0, 0, p.front - 0.12 - p.i * mix(0.31, 0.235, k));
        p.tone = k > 0.55 && !p.lined ? (p.id > 2 ? SIGNAL.held : on("C" + p.id)) : null;
      });
      Object.assign(pawl, { place: PARK.place(S.park), tone: S.park > 0.9 ? SIGNAL.held : null });
      marks.forEach((p) => { p.place = p.owner.place; });
    };
    const tie = (S) => { const g = gearOf(S); if (g && [...ON[g]].every((id) => S["k" + id] > 0.98)) { S.wI = S.wO * ratios[g]; S.wW = CARRIER[g] * S.wI; } };
    const settle = (S, dt) => {
      const g = gearOf(S);
      if (!g) { S.wE = S.wI = toward(S.wE, IDLE, 30 * dt); S.wO = toward(S.wO, 0, 8 * dt); S.wW = 0; return; }
      S.wI = toward(S.wI, g === "R" ? CREEP : CRUISE, 14 * dt);
      S.wO = S.wI / ratios[g];
      S.wE = toward(S.wE, S.wI, 40 * dt);
      S.wW = CARRIER[g] * S.wI;
    };
    const NTH = { 1: "1st", 2: "2nd", 3: "3rd", 4: "4th", 5: "5th", 6: "6th", R: "Reverse" };
    // What the page says about a gear: each way of the force, and then all of it together. A picked gear shows the last one.
    const explain = (g) => {
      if (g === "N") return [{ title: "Neutral", text: "One brake is closed and all clutches are open. Nothing gets through." }];
      if (g === "P") return [{ title: "The pawl is in", text: "The steel tooth of the pawl sits in a notch of the parking gear and locks the output shaft to the housing. It holds the car by itself, but on a hill the handbrake should take the weight." }];
      return [...GEARS[g].steps.map(({ title, text }) => ({ title, text })), { title: `${NTH[g]}${g === "R" ? "" : " gear"}: all together`, text: GEARS[g].all }];
    };
    // The movement alone. The page doesn't explain it, so these steps have no text.
    const swap = (from, to) => {
      const off = [...ON[from]].find((id) => !ON[to].includes(id)), on = [...ON[to]].find((id) => !ON[from].includes(id));
      return { gear: to, to: (S) => ({ ["k" + off]: [0, 0, 0.6], ["k" + on]: [1, 0.15, 0.9], wI: [S.wO * ratios[to], 0.05, 0.9], wE: [S.wO * ratios[to], 0.05, 0.9], wW: [CARRIER[to] * S.wO * ratios[to], 0.05, 0.9] }) };
    };
    const moves = (from, to) => {
      const forward = (g) => Number(g) > 0;
      if (forward(from) && forward(to)) {
        if ([...ON[from]].some((id) => ON[to].includes(id))) return [swap(from, to)];
        const via = ["2", "3", "4", "5"].find((g) => g !== from && g !== to && [...ON[g]].some((id) => ON[from].includes(id)) && [...ON[g]].some((id) => ON[to].includes(id)));
        return [swap(from, via), swap(via, to)];
      }
      if (Number(to) > 1) return [...moves(from, "1"), ...moves("1", to)]; // always pulls away in 1st
      const steps = [];
      if (forward(from) || from === "R") {
        steps.push({ gear: from, to: () => ({ wO: 0, wI: 0, wW: 0, wE: IDLE }) }); // the car stops
        steps.push({ gear: "N", to: () => ({ k1: 0, k2: 0, k3: 0, k4: 0, k5: 1, wI: [IDLE, 0.2, 1] }) });
      } else if (from === "P") steps.push({ gear: "N", to: () => ({ park: 0 }) });
      if (to === "P") steps.push({ gear: "P", to: () => ({ park: [1, 0.35, 1] }), align: (S) => ["aO", PARK.toNotch(S.aO)], alignAt: [0, 0.35] }); // rolls until a notch is under the pawl
      else if (to !== "N") {
        const id = [...ON[to]].find((q) => q !== "5");
        steps.push({ gear: to, to: () => ({ ["k" + id]: 1, wI: [0, 0, 0.8] }) });
        steps.push({ gear: to, to: () => ({ wE: [IDLE + 12, 0, 0.5], wO: (IDLE + 6) / ratios[to] }) }); // pulls away
      }
      return steps;
    };
    const plan = (from, to) => { const list = from === to ? [] : moves(from, to); return list.map((step) => ({ ...step, time: Math.min(1.2, 2.4 / list.length) })); };
    const says = (S) => {
      const g = gearOf(S);
      return { now: g, engine: S.wE * RPM, input: S.wI * RPM, output: Math.abs(S.wO) * RPM, ratio: g ? Math.abs(ratios[g]) : null, on: [..."12345"].filter((id) => S["k" + id] > 0.55), pull: g ? Math.abs(ratios[g]) : [..."12345"].reduce((sum, id) => sum + S["k" + id], 0) > 1.4 && S.wO > 0 ? S.wI / S.wO : 0 };
    };
    return spreadOut({ gears: ["P", "R", "N", "1", "2", "3", "4", "5", "6"], start: "1", state, pose, tie, settle, plan, says, ratioOf: (g) => ratios[g], lockedIn: gearOf, angles: ["E", "I", "W", "O"],
      apply: (S, g) => { for (const id of "12345") S["k" + id] = ON[g].includes(id) ? 1 : 0; S.park = g === "P" ? 1 : 0; S.way = 0; }, explain, power: POWER, names: { ...NTH, ...Object.fromEntries([..."123456"].map((g) => [g, `${NTH[g]} gear`])), R: "reverse", N: "neutral", P: "Park" },
      model: { look: { yaw: 1.1, pitch: 0.24 }, parts, cut: HALF,
        shells: [part("Transmission housing", C.light, turned([[11.4, 19], [11.7, 19], [11.7, -14], [6, -18.5], [2.4, -21], [2.2, -20.8], [5.8, -18.3], [11.4, -13.8]], 56), { place: spinZ(3) })] } }, (name, z, p) => {
      const wall = { 3: 0, 4: -6, 5: -19 }, along = { "Input shaft": 38, "Clutch C1 plate": 33, "C1 hub": 28, "Main shaft": 28, "Clutch C2 plate": 27, "C2 hub": 21, "Clutch drum": 12, "Sun gear 1": 10, "Planet gear 1": 7, "Ring gear 1": 3.5, "Brake C3 plate": wall[3], "Carrier 1": -3, "Brake C4 plate": wall[4], "Ring gear 2": -9, "Planet gear 2": -12, "Sun gear 2": -15, "Carrier 2": -18, "Brake C5 plate": wall[5], "Ring gear 3": -22, "Planet gear 3": -25, "Sun gear 3": -28, "Carrier 3": -31.5, "Output shaft": -31.5, "Parking gear": -31.5, "Parking pawl": -31.5,
        "Case wall": wall[p.pack] }[name] ?? 0;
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

  return { converter, planetary, sixSpeed, cvt, ratios, DRIVE, LOWEST, PLANET, PARK, SIGNAL, POWER, SETS };
})();
