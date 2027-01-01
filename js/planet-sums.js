// Where the ratios of a planetary gear set come from, as flat drawings for transmission.html. Three stages, each a rig that
// js/transmission-drawings.js plays like the others:
// - rolling: how far a planet turns when the carrier turns, when it rolls, when the sun turns, and with all of it at once.
// - speeds: how fast each point of a planet moves. The edge at the ring and the edge at the sun lead to the whole equation.
// - ratios: the three sets next to each other, with the ring, the sun or the carrier held still.
// All angles here run clockwise from the top, as SVG turns things. c is the carrier, s the sun, p the planet (how far it has
// really turned, not only on its pin) and r the ring. Everything follows from the tooth counts in Z through planetOf and ringOf.
// rollingAt and speedsAt give the picture of a step, with t from 0 to 1. So a click on a step always shows the same thing.
// The steps, their texts and the equations below the first two drawings are in js/planet-equations.js.
const PlanetSums = (() => {
  const { range, toothed, span, ease, mix } = GearKit, { sun: ZS, ring: ZR, planet: ZP } = Automatics.PLANET;
  const ROLL = ZS / ZP; // how often a planet turns on its pin while it rolls once round the sun
  const PHI = 45, EPS = 30; // how far the carrier and the sun turn in the example, in degrees
  const planetOf = (c, s) => ((ZP + ZS) * c - ZS * s) / ZP, ringOf = (c, s) => ((ZR + ZS) * c - ZS * s) / ZR;
  const RPM = { c: 90, s: 60 }; // the example speeds
  RPM.p = planetOf(RPM.c, RPM.s);
  RPM.r = ringOf(RPM.c, RPM.s);

  /* ---------- Shapes and letters ---------- */
  const n1 = (v) => v.toFixed(1), at = (r, deg, x = 0, y = 0) => [x + r * Math.sin(deg * Math.PI / 180), y - r * Math.cos(deg * Math.PI / 180)];
  const closed = (points) => `M${points.map((p) => p.map(n1).join(" ")).join("L")}Z`, line = (...points) => `M${points.map((p) => p.map(n1).join(" ")).join("L")}`;
  const disc = (r, x = 0, y = 0) => `M${n1(x - r)} ${n1(y)}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
  const arc = (r, from, to, x, y) => range(25, (i) => at(r, mix(from, to, i / 24), x, y));
  const wedge = (low, high, from, to, x, y) => (Math.abs(to - from) < 0.3 ? "" : closed([...arc(high, from, to, x, y), ...(low ? arc(low, to, from, x, y) : [[x, y]])]));
  const arrow = (from, to, y, thick = 5) => { // along x, with its tip at "to"
    const way = Math.sign(to - from), long = Math.abs(to - from), head = Math.min(15, long * 0.6), h = thick / 2, wing = Math.min(8.5, h + long * 0.3), neck = to - way * head;
    return long < 1 ? "" : closed([[from, y - h], [neck, y - h], [neck, y - wing], [to, y], [neck, y + wing], [neck, y + h], [from, y + h]]);
  };
  // A gear with its first tooth at the top, or half a tooth further
  const teeth = (count, r, inward, half = 0) => closed(toothed(count, r, inward).map(([x, y]) => { const a = half * Math.PI / count, u = y * Math.cos(a) + x * Math.sin(a), v = x * Math.cos(a) - y * Math.sin(a); return [-u, -v]; }));

  const Sketch = (svg) => {
    const make = (tag, attrs, into) => { const el = document.createElementNS("http://www.w3.org/2000/svg", tag); for (const k in attrs) el.setAttribute(k, attrs[k]); into.append(el); return el; };
    const groups = [], named = (name, into = svg) => { const g = make("g", { "data-tag": name, role: "img", "aria-label": name }, into); groups.push(g); return g; };
    const path = (into, cls, d = "") => make("path", { class: cls, d }, into);
    const letter = (into, text, cls = "") => { // "r_s" becomes an r with a small s below it
      const [big, small] = text.split("_"), el = make("text", { class: cls, "aria-hidden": "true" }, into);
      el.append(big);
      if (small) make("tspan", { dy: "0.3em", class: "sub" }, el).append(small);
      return (x, y) => { el.style.display = x === null ? "none" : ""; if (x !== null) { el.setAttribute("x", n1(x)); el.setAttribute("y", n1(y)); } }; // null hides it
    };
    return { groups, named, path, letter, make };
  };
  const show = (group, on) => { group.style.display = on ? "" : "none"; };
  const wake = { wake: () => {}, sleep: () => {} };

  // A whole set. unit is the radius of a gear divided by its teeth. A white dot on each gear shows how far it turns.
  const gearSet = ({ named, path, make }, unit) => {
    const R = (z) => z * unit, orbit = R(ZS + ZP), THIRDS = [0, 120, 240];
    path(named("Ring gear"), "sums-room", disc(R(ZR) + unit * 3));
    const ring = named("Ring gear"), ringShape = path(ring, "sums-ring"), dot = (g, r) => path(g, "sums-mark", disc(unit * 1.1, ...at(r, 270)));
    dot(ring, R(ZR) + unit * 3.6);
    const carrier = named("Planet carrier");
    path(carrier, "sums-arms", THIRDS.map((a) => line([0, 0], at(orbit, a))).join("")).setAttribute("stroke-width", n1(unit * 11));
    const sun = named("Sun gear"), sunShape = path(sun, "sums-sun");
    dot(sun, R(ZS) * 0.74);
    const planets = THIRDS.map(() => { const g = named("Planet gear"), shape = path(g, "sums-planet"); dot(g, R(ZP) * 0.74); return { g, shape }; });
    const pins = named("Planet carrier");
    path(pins, "sums-pin", THIRDS.map((a) => disc(unit * 5, ...at(orbit, a))).join(""));
    let was = null;
    const turn = ({ c, s, p, r }, smooth = false) => {
      if (was !== smooth) { // smooth rollers stand for the line where the teeth meet
        was = smooth;
        ringShape.setAttribute("d", disc(R(ZR) + unit * 6) + (smooth ? disc(R(ZR)) : teeth(ZR, R(ZR), true)));
        sunShape.setAttribute("d", smooth ? disc(R(ZS)) : teeth(ZS, R(ZS)));
        planets.forEach(({ shape }) => shape.setAttribute("d", smooth ? disc(R(ZP)) : teeth(ZP, R(ZP), false, 1)));
      }
      ring.setAttribute("transform", `rotate(${n1(r)})`);
      sun.setAttribute("transform", `rotate(${n1(s)})`);
      for (const g of [carrier, pins]) g.setAttribute("transform", `rotate(${n1(c)})`);
      planets.forEach(({ g }, i) => { const [x, y] = at(orbit, c + THIRDS[i]); g.setAttribute("transform", `translate(${n1(x)} ${n1(y)}) rotate(${n1(p + THIRDS[i])})`); });
    };
    return { turn, ring, carrier, sun, pins, orbit, R };
  };

  /* ---------- How a planet turns ---------- */
  // kind: 0 only the carrier turns and the planet is locked to it, 1 the planet rolls, 2 only the sun turns, 3 all of it,
  // 4 whole turns. q is how much of the way is done.
  const pose = (kind, q) => {
    const c = kind === 2 ? 0 : (kind === 4 ? 360 : PHI) * q, s = kind === 2 || kind === 3 ? EPS * q : kind === 4 ? 360 * RPM.s / RPM.c * q : 0;
    return { kind, c, s, p: kind === 0 ? c : planetOf(c, s) };
  };
  // Each step first goes back the way the last one came, so that they all start from the same place
  const rollingAt = (phase, t) => {
    if (phase && t < 0.2) return pose(phase - 1, 1 - ease(span(t, 0, 0.16)));
    return pose(phase, phase === 4 ? Math.max(0, t - 0.2) / 0.8 : ease(span(t, phase ? 0.25 : 0.08, 0.72)));
  };
  // The steps and their equations are in js/planet-equations.js. A step lasts longer than its picture moves.
  const rig = (steps, draw) => ({
    state: { phase: 0, t: 0 }, draw, angles: [], pose: () => {}, tie: () => {}, says: () => ({}),
    loop: steps.map(({ title, text, time }, phase) => ({ title, text, time, even: true, set: { phase, t: 0 }, to: () => ({ t: 1 }) })),
  });
  const Player = (svg, steps) => { // from the state to the picture of the gears: its number and how far it is, more than 1 if it goes on
    const write = PlanetEquations.Board(svg.closest(".stage").querySelector(".equations"), steps);
    return ({ phase, t }) => { const { view, moves, time } = steps[phase]; write(phase, t * time); return { phase: view, t: moves ? t * time / moves : 1 }; };
  };
  const rolling = () => rig(PlanetEquations.ROLLING, drawRolling);

  const drawRolling = (svg) => {
    const { groups, named, path, letter } = Sketch(svg), U = 5, RS = ZS * U, RP = ZP * U, ORBIT = RS + RP;
    path(named("Planet's path"), "sums-room", disc(ORBIT + RP + 8));
    const sun = named("Sun gear"), sunShape = path(sun, "sums-sun"), planet = named("Planet gear"), planetShape = path(planet, "sums-planet");
    const arm = named("Planet carrier");
    for (const d of [`M-6 0V${-ORBIT}H6V0Z`, disc(13), disc(13, 0, -ORBIT)]) path(arm, "sums-arm", d);
    const angle = (name, cls, sign) => { const g = named(name), shape = path(g, "sums-angle of-" + cls), second = path(g, "sums-angle of-" + cls); return { g, shape, second, put: letter(g, sign, "on-light"), again: letter(g, sign, "on-light") }; };
    const phi = angle("Angle φ", "carrier", "φ"), eps = angle("Angle ε", "sun", "ε"), alpha = angle("Angle α", "carrier", "α"), beta = angle("Angle β", "planet", "β"), gamma = angle("Angle γ", "sun", "γ"), delta = angle("Angle δ", "all", "δ");
    const lines = path(svg, "sums-line"), still = path(svg, "sums-line is-still");
    const ways = [["Way a", "a"], ["Way b", "b"]].map(([name, sign]) => { const g = named(name); return { g, shape: path(g, "sums-way"), put: letter(g, sign) }; });
    const radii = [["Sun radius", "r_s"], ["Planet radius", "r_p"]].map(([name, sign]) => { const g = named(name); return { g, put: letter(g, sign) }; });
    const marks = named("Mark"), dots = path(marks, "sums-mark");
    let narrow = false, S = { phase: 0, t: 0 }, was = null;
    // A wedge with its letter in the middle. While it is still thin, the letter waits.
    const fill = (w, low, high, from, to, x, y, again) => {
      const half = (from + to) / 2, r = low ? (low + high) / 2 : high * 0.68, room = Math.abs(to - from) * Math.PI / 180 * r > 17, off = [null];
      w.shape.setAttribute("d", wedge(low, high, from, to, x, y));
      w.put(...(room ? at(r, half, x, y) : off));
      w.second.setAttribute("d", again ? wedge(low, high, from + 180, to + 180, x, y) : "");
      w.again(...(room && again ? at(r, half + 180, x, y) : off));
    };
    const paint = () => {
      const { kind, c, s, p } = rollingAt(S.phase, S.t), whole = kind === 4, [x, y] = at(ORBIT, c);
      if (was !== whole) {
        was = whole;
        sunShape.setAttribute("d", whole ? teeth(ZS, RS) : disc(RS));
        planetShape.setAttribute("d", whole ? teeth(ZP, RP, false, 1) : disc(RP));
      }
      sun.setAttribute("transform", `rotate(${n1(s)})`);
      planet.setAttribute("transform", `translate(${n1(x)} ${n1(y)}) rotate(${n1(p)})`);
      arm.setAttribute("transform", `rotate(${n1(c)})`);
      dots.setAttribute("d", disc(6, ...at(RS - 15, s)) + disc(6, ...at(RP - 15, p + 180, x, y)));
      [[phi, kind !== 2], [eps, kind > 1], [alpha, kind !== 2], [beta, kind === 1 || kind === 3], [gamma, kind > 1], [delta, kind === 3]].forEach(([w, on]) => show(w.g, on && !whole));
      if (!whole) {
        const both = kind === 3, spin = ROLL * c, back = ROLL * s;
        fill(phi, 0, 62, 0, c, 0, 0);
        fill(eps, both ? 62 : 0, both ? 90 : 62, 0, s, 0, 0);
        fill(alpha, 0, 50, 0, c, x, y);
        fill(beta, 0, 50, c, c + spin, x, y, kind === 1);
        fill(gamma, both ? 50 : 0, both ? 76 : 50, p, p + back, x, y, !both);
        fill(delta, 50, 76, 0, p, x, y);
      }
      // Lines that stay where they were at the start, and lines that turn with the gears
      still.setAttribute("d", whole ? "" : line([0, 0], [0, -RS]) + line([x, y], [x, y - RP]));
      lines.setAttribute("d", whole ? "" : kind === 3 // here they stop at the angles, so that no line runs through a letter
        ? line(at(62, s), at(RS, s)) + line([x, y], at(RP, p + 180, x, y)) + line(at(50, p, x, y), at(RP, p, x, y))
        : line([0, 0], at(RS, s)) + line([x, y], at(RP, c, x, y)) + line(at(RP, p + 180, x, y), at(RP, p, x, y)));
      const along = kind === 1 || kind === 2, far = Math.abs(c - s);
      [...ways, ...radii].forEach(({ g }) => show(g, along));
      if (along) {
        ways[0].shape.setAttribute("d", line(...arc(RS, c, s)));
        ways[1].shape.setAttribute("d", line(...arc(RP, 180 + c, 180 + p, x, y)));
        ways[0].put(...(far > 18 ? at(RS - 19, (c + s) / 2) : [null]));
        ways[1].put(...(far > 18 ? at(RP - 18, 180 + (c + p) / 2, x, y) : [null]));
        radii[0].put(-22, -RS * 0.62);
        radii[1].put(...at(RP * 0.62, 180 + p + (kind === 1 ? 17 : -19), x, y));
      }
      const near = narrow ? [-130, -312, 380, 444] : [-330, -312, 660, 444], zoom = S.phase === 4 ? ease(span(S.t, 0.02, 0.18)) : 0;
      svg.setAttribute("viewBox", near.map((v, i) => n1(mix(v, [-312, -312, 624, 624][i], zoom))).join(" "));
    };
    const lay = () => { narrow = svg.clientWidth < 640; paint(); };
    lay();
    new ResizeObserver(lay).observe(svg);
    explainDrawing(svg.closest(".has-parts"), [svg], groups, RIG_PARTS.rolling);
    const play = Player(svg, PlanetEquations.ROLLING);
    return { ...wake, paint: (now) => { if (now) S = play(now); paint(); } };
  };

  /* ---------- From the planet to the ring ---------- */
  // The speed of an edge is π · d · n. Only how long the arrows are next to each other counts, so π is left out.
  const SPEED = { r: ZR * RPM.r, s: ZS * RPM.s, c: (ZS + ZP) * RPM.c, p: ZP * RPM.p };
  const COME = 34; // the planet comes from this far before the top
  const speedsAt = (phase, t) => {
    const all = (c) => ({ c, s: c * RPM.s / RPM.c, p: c * RPM.p / RPM.c, r: c * RPM.r / RPM.c }), still = { c: 0, s: 0, p: 0, r: 0 }, grow = (from, to) => ease(span(t, from, to));
    if (phase === 0 || phase === 6) return { ...all(120 * t), teeth: true, edges: phase === 0 ? grow(0.03, 0.12) : 0 };
    if (phase === 1) return { ...still, p: 260 * t, spin: grow(0.08, 0.25), base: 0 };
    if (phase === 2) return { ...still, c: -COME * (1 - span(t, 0, 0.45)), carry: grow(0.5, 0.65) };
    if (phase === 3) return { ...all(-COME * (1 - span(t, 0, 0.3))), carry: grow(0.33, 0.43), spin: grow(0.47, 0.59), base: 1, edge: grow(0.65, 0.77) };
    if (phase === 4) return { ...still, edge: 1, chain: [0.08, 0.3, 0.5].map((a) => grow(a, a + 0.17)) };
    return { ...still, radii: [0.05, 0.22, 0.34, 0.52].map((a) => grow(a, a + 0.14)) };
  };
  const speeds = () => rig(PlanetEquations.SPEEDS, drawSpeeds);

  const drawSpeeds = (svg) => {
    const sketch = Sketch(svg), { groups, named, path, letter, make } = sketch, U = 20 / 3, set = gearSet(sketch, U), { orbit, R } = set;
    const LONG = 200 / SPEED.r, V = Object.fromEntries(Object.entries(SPEED).map(([key, v]) => [key, v * LONG])), TOP = -R(ZR), LOW = -R(ZS), RP = R(ZP);
    svg.classList.add("is-dim");
    // At the three places where planets touch: an arrow on each side, equally long
    const edges = [["Ring speed", "r", TOP - 9, V.r], ["Planet speed", "p", TOP + 9, V.r], ["Planet speed", "p", LOW - 9, V.s], ["Sun speed", "s", LOW + 9, V.s]].map(([name, key, y, long]) => ({ y, long, shapes: [0, 120, 240].map((a) => { const g = named(name); return { a, g, shape: path(g, "sums-arrow is-" + key) }; }) }));
    const over = make("g", {}, svg), middle = path(over, "sums-line is-still", line([0, 0], [0, TOP - 30])), tips = path(over, "sums-line");
    const arrows = (name, key) => { const g = named(name, over); return { g, shape: path(g, "sums-arrow is-" + key) }; };
    const carry = arrows("Carrier speed", "c"), spin = arrows("Planet speed", "p"), sunSide = arrows("Sun speed", "s"), ringSide = arrows("Ring speed", "r"), chainSun = arrows("Sun speed", "s"), chainSpin = arrows("Planet speed", "p");
    const radius = [["Sun radius", "s"], ["Planet radius", "p"], ["Ring radius", "r"]].map(([name, key]) => { const g = named(name, over); return { g, shape: path(g, "sums-radius is-" + key) }; });
    const letters = Object.fromEntries([["vr", ringSide, "v_r", "r"], ["vs", sunSide, "v_s", "s"], ["vc", carry, "v_c", "c"], ["up", spin, "v_p", "p"], ["down", spin, "−v_p", "p"], ["c1", chainSun, "v_s", "s"], ["c2", chainSpin, "v_p", "p"], ["c3", chainSpin, "v_p", "p"], ["rs", radius[0], "r_s", "s"], ["p1", radius[1], "r_p", "p"], ["p2", radius[1], "r_p", "p"], ["rr", radius[2], "r_r", "r"]].map(([id, { g }, text, key]) => [id, letter(g, text, "is-" + key)]));
    const put = (id, on, x, y) => letters[id](on ? x : null, y);
    const ROWS = range(7, (i) => (i - 3) / 3); // from the sun's side (-1) to the ring's (1)
    let narrow = false, S = { phase: 0, t: 0 };
    const paint = () => {
      const now = speedsAt(S.phase, S.t), { c, teeth: real, edges: pairs = 0, carry: k = 0, spin: q = 0, base = 0, edge = 0, chain = [0, 0, 0], radii = [0, 0, 0, 0] } = now;
      set.turn(now, !real);
      edges.forEach(({ y, long, shapes }) => shapes.forEach(({ a, g, shape }) => { show(g, pairs > 0); if (pairs) { shape.setAttribute("d", arrow(0, long * pairs, y)); g.setAttribute("transform", `rotate(${n1(c + a)})`); } }));
      over.setAttribute("transform", `rotate(${n1(c)})`);
      show(middle, !real && !radii[0]);
      const from = base * V.c, linked = chain[0] > 0 || radii[0] > 0;
      show(carry.g, k > 0);
      show(spin.g, q > 0);
      carry.shape.setAttribute("d", ROWS.map((u) => arrow(0, V.c * k, -orbit - RP * u)).join(""));
      spin.shape.setAttribute("d", ROWS.map((u) => arrow(from, from + V.p * u * q, -orbit - RP * u - (base && u < 0 ? 8 : 0))).join("")); // beside the carrier's arrow where it runs back over it
      put("vc", k > 0.95, V.c + 26, -orbit + (base ? 2 : 0));
      put("up", q > 0.95, base ? V.c + V.p * 2 / 3 + 26 : V.p + 26, TOP + (base ? RP / 3 + 2 : 0));
      put("down", q > 0.95 && !base, -V.p - 32, LOW);
      show(sunSide.g, edge > 0);
      show(ringSide.g, edge > 0);
      sunSide.shape.setAttribute("d", [1, ...(linked ? [] : [0.75, 0.5, 0.25])].map((u) => arrow(0, V.s * u * edge, LOW * u + (u === 1 ? 9 : 0))).join(""));
      ringSide.shape.setAttribute("d", arrow(0, V.r * edge, TOP - 9));
      put("vr", edge > 0.95, V.r + 26, TOP - 11);
      put("vs", edge > 0.95, V.s + 24, LOW + 13);
      tips.setAttribute("d", linked || (!k && !q) ? "" : q ? line([from - V.p * q, LOW], [from + V.p * q, TOP]) + (edge ? line([0, 0], [V.s * edge, LOW]) : "") : line([V.c * k, LOW], [V.c * k, TOP]));
      // The sun's arrow moves up to the ring's, and two spins follow
      show(chainSun.g, chain[0] > 0);
      show(chainSpin.g, chain[1] > 0);
      const y = mix(LOW + 9, TOP + 14, chain[0]);
      chainSun.shape.setAttribute("d", arrow(0, V.s, y));
      chainSpin.shape.setAttribute("d", [0, 1].map((i) => arrow(V.s + i * V.p, V.s + (i + chain[i + 1]) * V.p, y)).join(""));
      put("c1", chain[0] > 0.95, V.s / 2, y + 27);
      [0, 1].forEach((i) => put("c" + (i + 2), chain[i + 1] > 0.95, V.s + (i + 0.5) * V.p, y + 27));
      radius.forEach(({ g }, i) => show(g, radii[[0, 1, 3][i]] > 0));
      const tick = (x, v) => `M${x - 9} ${n1(v)}H${x + 9}`, SIDE = -RP - 30;
      radius[0].shape.setAttribute("d", `M0 0V${n1(LOW * radii[0])}` + tick(0, 0) + tick(0, LOW * radii[0]));
      radius[1].shape.setAttribute("d", [0, 1].map((i) => (radii[i + 1] ? `M0 ${n1(LOW - RP * i)}V${n1(LOW - RP * (i + radii[i + 1]))}` + tick(0, LOW - RP * (i + radii[i + 1])) : "")).join(""));
      radius[2].shape.setAttribute("d", `M${SIDE} 0V${n1(TOP * radii[3])}` + tick(SIDE, 0) + tick(SIDE, TOP * radii[3]));
      put("rs", radii[0] > 0.9, 24, LOW / 2);
      put("p1", radii[1] > 0.9, 24, LOW - RP / 2);
      put("p2", radii[2] > 0.9, 24, LOW - RP * 1.5);
      put("rr", radii[3] > 0.9, SIDE - 26, TOP / 2);
      svg.setAttribute("viewBox", narrow ? "-205 -452 430 506" : "-450 -452 900 506");
    };
    const lay = () => { narrow = svg.clientWidth < 640; paint(); };
    lay();
    new ResizeObserver(lay).observe(svg);
    explainDrawing(svg.closest(".has-parts"), [svg], groups, RIG_PARTS.speeds);
    const play = Player(svg, PlanetEquations.SPEEDS);
    return { ...wake, paint: (now) => { if (now) S = play(now); paint(); } };
  };

  /* ---------- Three ratios ---------- */
  const INPUT = 45; // degrees a second. The part that is driven is as fast in all three.
  const CASES = [
    { held: "ring", drives: "s", gives: "c", at: (a) => ({ s: a, r: 0, c: ZS * a / (ZR + ZS) }) },
    { held: "sun", drives: "r", gives: "c", at: (a) => ({ s: 0, r: a, c: ZR * a / (ZR + ZS) }) },
    { held: "carrier", drives: "s", gives: "r", at: (a) => ({ s: a, r: ringOf(0, a), c: 0 }) },
  ].map((way) => ({ ...way, at: (a) => { const now = way.at(a); return { ...now, p: planetOf(now.c, now.s) }; } }));
  const ratios = () => ({ state: { a: 0 }, angles: [], pose: () => {}, tie: () => {}, says: () => ({}), run: (S, dt) => { S.a += INPUT * dt; }, draw: drawRatios });
  const drawRatios = (first) => {
    const holder = first.closest(".has-parts"), svgs = [...holder.querySelectorAll("svg")], sketches = svgs.map(Sketch);
    const sets = sketches.map((sketch, i) => {
      const set = gearSet(sketch, 5 / 3), { held } = CASES[i];
      (held === "carrier" ? [set.carrier, set.pins] : [set[held]]).forEach((g) => g.classList.add("is-held"));
      svgs[i].setAttribute("viewBox", "-113 -113 226 226");
      return set;
    });
    explainDrawing(holder, svgs, sketches.flatMap((s) => s.groups), RIG_PARTS.ratios);
    return { ...wake, paint: ({ a } = { a: 0 }) => sets.forEach((set, i) => set.turn(CASES[i].at(a))) };
  };

  return { rolling, speeds, ratios, rollingAt, speedsAt, CASES, RPM, SPEED, PHI, EPS, Z: { s: ZS, p: ZP, r: ZR } };
})();
