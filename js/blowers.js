// The superchargers on forced-induction.html: their shapes, the way the air moves through them, and the 3D view.
// js/turbos.js adds the turbos, and js/boost-drawings.js uses the Roots shape and flow for its flat drawings.
// Lengths are centimetres: x across, y up, z along the shafts (front is +). Every angle of a pocket of air
// is counted from the place where the two rotors meet, over the top, round the outside and back.
const Blowers = (() => {
  const { finish, triangulate, extrude, frame, lathe, rod, skin, move, join } = Solid;
  const { LENS, rgb, compile, programs, bind, wipe, lineInk, axes, look, fit, hit, orbit } = Flat3D;
  const RAD = Math.PI / 180;
  const clamp = (n) => Math.max(0, Math.min(1, n)), span = (a, from, to) => clamp((a - from) / (to - from));
  const wrap = (a, n) => ((a % n) + n) % n, mix = (p, q, t) => p + (q - p) * t, ease = (t) => t * t * (3 - 2 * t);
  const range = (n, f) => Array.from({ length: n }, (_, i) => f(i));
  const polar = (r, deg) => [r * Math.cos(deg * RAD), r * Math.sin(deg * RAD)];
  const SKINS = { alloy: "#d3dde0", shade: "#a3b6bd", dark: "#5d747d", inside: "#294a56", metal: "#8fa4ac" };

  /* ---------- Rotor outlines, anticlockwise ---------- */
  // Three lobes, traced by a small circle that rolls round the pitch circle: outside it for a lobe, inside it
  // for a valley. That way the two rotors always touch and never cut into each other.
  const ROOTS = { pitch: 4.6, bore: 6.2, long: 20, slot: 2.85, in: 62, out: 298, opens: 226, edge: 24 };
  const rootsOutline = range(120, (i) => {
    const R = ROOTS.pitch, r = R / 6, t = i * 3 + 0.5, lobe = Math.floor(t / 60) % 2 === 0, base = lobe ? R + r : R - r, k = base / r;
    const [x, y] = polar(base, t), [u, v] = polar(r, k * t);
    return lobe ? [x - u, y - v] : [x + u, y - v];
  });
  // Four round lobes that roll into six round grooves. Both are arcs around a point on the pitch circle.
  const SCREW = { apart: 5, bore: 6.08, leftBore: 6.5, long: 19, wrap: 200, seals: 150, opens: 217, ends: 350, slot: 2.8 };
  const maleOutline = range(4, (n) => {
    const lobe = Solid.arc(4, 0, 2.36, -105, 105, 18).map(([x, y]) => [Math.hypot(x, y), Math.atan2(y, x) / RAD]).filter(([r]) => r > 4);
    const edge = 34.4, root = range(4, (i) => [3.98, edge + (90 - 2 * edge) * (i + 0.5) / 4]);
    return [...lobe, ...root].map(([r, a]) => polar(r, a + n * 90));
  }).flat();
  const femaleOutline = range(6, (n) => {
    const groove = Solid.arc(6, 0, 2.44, 265, 95, 18).map(([x, y]) => [Math.hypot(x, y), Math.atan2(y, x) / RAD]).filter(([r]) => r < 5.96);
    const edge = 23.4, land = range(5, (i) => [5.96, edge + (60 - 2 * edge) * i / 4]);
    return [...groove, ...land].map(([r, a]) => polar(r, a + n * 60));
  }).flat();

  // A twisted bar: slices of the outline, each turned a little further towards the back
  const twisted = (outline, long, twist, steps) => {
    const at = ([x, y], i) => {
      const [c, s] = polar(1, twist * i / steps);
      return [x * c - y * s, x * s + y * c, long / 2 - long * i / steps];
    };
    const tris = [];
    for (let i = 0; i < steps; i++) outline.forEach((p, j) => {
      const q = outline[(j + 1) % outline.length], [a, b, c, d] = [at(p, i + 1), at(q, i + 1), at(q, i), at(p, i)];
      tris.push([a, b, c], [a, c, d]);
    });
    for (const [a, b, c] of triangulate(outline)) tris.push([at(a, 0), at(b, 0), at(c, 0)], [at(c, steps), at(b, steps), at(a, steps)]);
    return finish(tris);
  };

  /* ---------- Housings: two round bores side by side, with a slot at the top or bottom ---------- */
  // The angles on each bore where the slot begins, and where the two bores meet
  const cuts = ({ apart, bore, leftBore = bore }, slot) => {
    const meet = (leftBore ** 2 - bore ** 2) / 4 / apart, at = (x, cx, r) => Math.acos((x - cx) / r) / RAD;
    return { right: { edge: at(slot, apart, bore), cusp: at(meet, apart, bore) }, left: { edge: at(-slot, -apart, leftBore), cusp: at(meet, -apart, leftBore) } };
  };
  // Returns the outline and which of its edges are open ends of a duct
  const bores = (size, slot, above, below, far = 11) => {
    const { apart, bore, leftBore } = size, { right: to, left: from } = cuts(size, slot);
    const right = Solid.arc(apart, 0, bore, below ? -to.edge : -to.cusp, above ? to.edge : to.cusp, 40);
    const left = Solid.arc(-apart, 0, leftBore ?? bore, above ? from.edge : from.cusp, 360 - (below ? from.edge : from.cusp), 40);
    const points = [...right, ...(above ? [[slot, far], [-slot, far]] : []), ...left, ...(below ? [[-slot, -far], [slot, -far]] : [])];
    return { points, open: (a, b) => Math.abs(a[1]) === far && a[1] === b[1] };
  };
  // One piece of housing after another, from the back to the front: [length from, to, slot above, slot below]
  const shell = (size, slot, pieces) => {
    const tris = [], put = (list, z, front) => list.forEach((t) => tris.push((front ? t : [...t].reverse()).map(([x, y]) => [x, y, z])));
    const lid = (side) => { // the end wall of a duct, where only one of two pieces has the slot
      const { right, left } = cuts(size, slot);
      const across = Solid.arc(size.apart, 0, size.bore, right.edge, right.cusp, 10), back = Solid.arc(-size.apart, 0, size.leftBore ?? size.bore, left.cusp, left.edge, 10);
      return triangulate([[slot, 11], ...across, ...back.slice(1), [-slot, 11]].map(([x, y]) => [x, y * side]));
    };
    pieces.forEach(([z0, z1, above, below], n) => {
      const { points, open } = bores(size, slot, above, below);
      points.forEach((a, i) => {
        const b = points[(i + 1) % points.length];
        if (open(a, b)) return;
        tris.push([[...a, z0], [...b, z0], [...b, z1]], [[...a, z0], [...b, z1], [...a, z1]]);
      });
      if (n === 0) put(triangulate(points), z0, false);
      if (n === pieces.length - 1) return put(triangulate(points), z1, true);
      const next = pieces[n + 1];
      if (above !== next[2]) put(lid(1), z1, above);
      if (below !== next[3]) put(lid(-1), z1, below);
    });
    return finish(tris);
  };
  const flange = (slot, z0, z1, y) => {
    const out = slot + 1, wide = 0.95; // a hair wider than the duct, so the two never share a surface
    return frame("y", [[-out, z0 - 1], [out, z0 - 1], [out, z1 + 1], [-out, z1 + 1]], wide, y - 0.6, y);
  };
  // The belt end: a thick wall, the gears that keep the rotors in step, and the pulley
  const beltEnd = (size, z, x) => {
    const wider = (d) => bores({ apart: size.apart, bore: size.bore + d, leftBore: (size.leftBore ?? size.bore) + d }, 1, false, false).points;
    const around = wider(0.9), inner = wider(-0.9);
    return [
      { name: "End plate", color: SKINS.metal, shape: extrude("z", around, z - 1, z - 0.03) },
      { name: "Gear case", color: SKINS.shade, shape: extrude("z", inner, z - 4, z - 1) },
      { name: "Drive shaft", color: SKINS.alloy, shape: move(rod("z", 0.9, z - 7, z - 4), x, 0, 0) },
      { name: "Pulley", color: SKINS.dark, shape: move(lathe("z", [[0, z - 8.2], [3.6, z - 8.2], [3.6, z - 7.8], [3.2, z - 7.6], [3.2, z - 6], [3.6, z - 5.8], [3.6, z - 5.4], [0, z - 5.4]]), x, 0, 0) },
    ];
  };

  /* ---------- Roots: the pocket keeps its size, and hot air rushes back in when it opens ---------- */
  // Air that leaves, over one pocket (60 degrees). 1 is what the rotors push out. When a pocket opens, the
  // pressure behind it fills it first. Straight lobes open all at once, twisted ones from one end to the other.
  const leaving = (twist) => {
    const pulse = (a) => { const t = wrap(a - ROOTS.opens, 60) / ROOTS.edge; return t < 1 ? 1 - Math.cos(2 * Math.PI * t) : 0; };
    const over = twist * 0.92, N = 24; // the shaped outlet evens out a little less than the whole twist
    const flow = range(240, (i) => 1 - 0.825 * range(N, (k) => pulse(i / 4 + over * k / N)).reduce((s, v) => s + v) / N);
    const total = [0];
    flow.forEach((v, i) => total.push(total[i] + v / 4));
    const at = (list, a) => { const w = wrap(a, 60) * 4, i = Math.floor(w); return mix(list[i], list[(i + 1) % list.length], w - i); };
    return { flow: (a) => at(flow, a), passed: (a) => Math.floor(a / 60) * total[240] + at(total, a) };
  };
  const FLOWS = { 0: leaving(0), 60: leaving(60) };

  // Where one bit of air is. side: -1 left rotor, 1 right. pocket 0-4, off: degrees from the pocket's middle,
  // r: distance from the shaft, s: place along the rotor from the front (0) to the back (1).
  // lane: place across the ducts, -1 to 1. back: this bit comes from the outlet and rushes into the pocket.
  const rootsAir = (turned, { side, pocket, off, r, s, lane, back }, twist) => {
    const { pitch, in: IN, out: OUT, opens, edge, slot, long } = ROOTS;
    const middle = wrap(turned + 120 * pocket - (side > 0 ? 60 : 0), 600) - 120 + twist * s, a = middle + off, z = long / 2 - long * s;
    const spot = (deg, y = 0, share = 0) => {
      const [x, h] = polar(r, deg);
      return [mix(side * (pitch - x), lane * slot * 0.88, share), h + y, z];
    };
    const flow = FLOWS[twist], down = (deg) => {
      const gone = 0.085 * (flow.passed(turned) - flow.passed(turned - (deg - OUT)));
      return { p: spot(OUT, -gone, ease(clamp(gone / 2.5))), hot: 1 };
    };
    if (back) {
      if (middle < opens) return null;
      const t = span(middle, opens, opens + edge), aim = Math.min(OUT, a - 8);
      if (t < 1) return { p: t < 0.35 ? spot(OUT, -2.6 * (1 - t / 0.35), 1 - t / 0.35) : spot(mix(OUT, aim, ease((t - 0.35) / 0.65))), hot: 1, back: true, show: span(t, 0, 0.12) };
      return a - 8 < OUT ? { p: spot(a - 8), hot: 1, back: true } : { ...down(a - 8), back: true };
    }
    const hot = span(middle, opens, opens + edge);
    if (a < IN) return { p: spot(IN, (IN - a) * 0.06, ease(clamp((IN - a) * 0.024))), hot: 0 };
    return a < OUT ? { p: spot(a), hot } : down(a);
  };

  /* ---------- Twin-screw: the pocket gets shorter, so the air is squeezed before it leaves ---------- */
  // at: angle of the pocket's middle at the front end. The pocket is sealed from 150 and opens at 217.
  const screwSize = (at) => clamp((SCREW.ends - at) / (SCREW.ends - SCREW.seals));
  const squeeze = (at) => screwSize(Math.max(SCREW.seals, Math.min(SCREW.opens, at))) ** -1.4; // pressure, outside air is 1
  const FULL = squeeze(SCREW.opens);
  // order: which bit of the pocket's air came in first (0) and last (1). The first is at the front.
  const screwAir = (turned, { female, pocket, order, off, r, lane }) => {
    const { wrap: twist, seals, opens, ends, long, apart, slot } = SCREW, START = female ? -180 : 0, half = long / 2;
    const at = wrap(turned + 90 * pocket - (female ? 45 : 0), 1080) - 540, enters = START - twist + twist * order;
    const spot = (s, front = at) => {
      const round = front + twist * s, deg = female ? 360 - (360 - round) * 2 / 3 : round, [x, y] = polar(r, deg + off * (female ? 13 : 16));
      return [female ? apart - x : x - apart, y, half - long * s];
    };
    const hot = (squeeze(at) - 1) / (FULL - 1);
    if (at < enters) { // on its way down the inlet
      const q = (enters - at) * 0.006, round = START + twist * order, deg = female ? 360 - (360 - round) * 2 / 3 : round;
      const [x, y] = polar(r, deg + off * (female ? 13 : 16)), p = [female ? apart - x : x - apart, y];
      return q > 1 ? null : { p: [mix(p[0], lane * slot * 0.85, ease(q)), mix(p[1], 11, q), mix(-half, -half - 1.9 - 0.8 * off, Math.min(1, q * 4))], hot: 0 };
    }
    const back = Math.min(1, (ends - at) / twist); // where the closed end of the groove is. It moves past the front (0) once all air is out
    const s = at < seals ? order + Math.max(0, (START - at) / twist) : at < opens ? order * back : back - (1 - order) * (ends - opens) / twist;
    if (s >= 0) return { p: spot(s), hot };
    const q = -s * long / 13, p = spot(0, ends - (1 - order) * (ends - opens)); // out through the front, where its groove was, and down
    return q > 1 ? null : { p: [mix(p[0], lane * slot * 0.85, ease(q)), mix(p[1], -11, q ** 1.4), mix(half, half + 1.3 + 0.6 * off, Math.min(1, q * 4))], hot: 1 };
  };

  /* ---------- Centrifugal: thrown outwards, then slowed down in a widening channel ---------- */
  const SNAIL = { blades: 12, tip: 7, from: 60, round: 330, pipe: 15 };
  const hub = (u) => [1.5 + 5.5 * (1 - Math.cos(u * Math.PI / 2)), 4.2 - 5.4 * Math.sin(u * Math.PI / 2)];
  const cover = (u) => [4.5 + 2.5 * (1 - Math.cos(u * Math.PI / 2)), 4.2 - 3.9 * Math.sin(u * Math.PI / 2)];
  const trail = (u) => 38 * (1 - (1 - u) ** 2) + 20 * u * u; // how far a blade leans back, in degrees
  const channel = (t) => { const q = 0.75 + 1.75 * t; return { q, r: 7.9 + q }; }; // its radius, and how far out it lies
  const windAir = (turned, { u, v, w, starts }) => {
    const NEAR = 120, WHEEL = 110, gone = wrap(turned + starts, 1080), entered = turned - gone + NEAR;
    // Each bit slips in between two blades
    const gap = 360 / SNAIL.blades, own = (Math.round((u * 360 + entered) / gap) + 0.5) * gap;
    const about = (r, deg, z) => [...polar(r, deg), z];
    if (gone < NEAR) return { p: about(1.9 + 2.3 * v, own - entered + trail(0), mix(14, 4.2, gone / NEAR)), hot: 0 };
    const inside = (g) => {
      const x = (g - NEAR) / WHEEL, m = 0.12 + 0.76 * v, [r0, z0] = hub(x), [r1, z1] = cover(x);
      return [mix(r0, r1, m), own - entered - (g - NEAR) + trail(x), mix(z0, z1, m)];
    };
    if (gone < NEAR + WHEEL) return { p: about(...inside(gone)), hot: 0.45 * span(gone, NEAR, NEAR + WHEEL) };
    const [r0, left, z0] = inside(NEAR + WHEEL), since = gone - NEAR - WHEEL, first = wrap(SNAIL.from - left, 360) / SNAIL.round;
    const t = Math.min(1, first) + since * 0.0016, { q, r } = channel(Math.min(1, t)), [across, up] = polar(0.8 * q * Math.sqrt(v), w * 360);
    const settle = ease(span(since, 0, 60)), hot = 0.45 + 0.55 * span(since, 0, 120);
    if (t <= 1) return { p: about(mix(r0, r + across, settle), SNAIL.from - SNAIL.round * t, mix(z0, up, settle)), hot };
    const x = (t - 1) * SNAIL.round * RAD * r;
    return x > SNAIL.pipe - 0.5 ? null : { p: [x, r + across, up], hot };
  };
  const wheelShape = () => {
    const parts = [lathe("z", [[0, -1.6], [SNAIL.tip, -1.6], ...range(13, (i) => hub(1 - i / 12)), [1.2, 5], [0, 5.3]], 48)];
    for (let n = 0; n < SNAIL.blades; n++) {
      const from = n % 2 ? 0.34 : 0; // every other blade starts further in
      parts.push(skin(range(13, (i) => {
        const x = mix(from, 1, i / 12), a = n * 360 / SNAIL.blades + trail(x);
        return range(4, (k) => { const [r0, z0] = hub(x), [r1, z1] = cover(x); return [...polar(mix(r0, r1, k / 3), a), mix(z0, z1, k / 3)]; });
      })));
    }
    return join(...parts);
  };
  const snailShape = () => {
    const ring = (n, put) => range(n + 1, (i) => put(...polar(1, i * 360 / n)));
    const rows = range(67, (i) => { const { q, r } = channel(i / 66); return ring(20, (x, y) => [...polar(r + q * x, SNAIL.from - SNAIL.round * i / 66), q * y]); });
    const { q, r } = channel(1);
    rows.push(...[0.5, 1].map((t) => ring(20, (x, y) => [SNAIL.pipe * t, r + q * x, q * y])));
    return skin(rows);
  };

  /* ---------- The models ---------- */
  const scatter = (i, k) => wrap((i + 0.5) * k, 1);
  const rootsModel = (twist) => {
    const { pitch, bore, long, slot } = ROOTS, end = long / 2, size = { apart: pitch, bore }, shape = twisted(rootsOutline, long, twist, twist ? 30 : 1);
    const mirrored = twisted(rootsOutline, long, -twist, twist ? 30 : 1), PER = 20;
    const bits = range(2 * 5 * PER, (i) => {
      const n = Math.floor(i / 10), k = (n * 0.618 + 0.3 * scatter(i, 0.31)) % 1, back = n >= PER - 5;
      return { side: i % 2 ? 1 : -1, pocket: Math.floor(i / 2) % 5, off: (scatter(n, 0.7549) - 0.5) * 48, r: 4.75 + 1.1 * scatter(n, 0.5698), s: 0.03 + 0.94 * k, lane: scatter(i, 0.4142) * 2 - 1, back };
    });
    return {
      look: { yaw: 0.62, pitch: 0.42 }, turns: 1800,
      parts: [
        { name: "Rotor", color: SKINS.alloy, shape, at: [-pitch, 0], turn: (t) => t + 30 },
        { name: "Rotor", color: SKINS.alloy, shape: mirrored, at: [pitch, 0], turn: (t) => 30 - t },
        { name: "Air inlet", color: SKINS.metal, shape: flange(slot, -end, end, 11) },
        { name: "Air outlet", color: SKINS.metal, shape: flange(slot, -end, end, -10.4) },
        ...beltEnd(size, -end - 0.3, -pitch),
      ],
      shell: { name: "Housing", shape: shell(size, slot, [[-end - 0.3, end + 0.3, true, true]]) },
      points: [[11.7, 7, end], [-11.7, 7, end], [11.7, -7, end], [-11.7, -7, end], [4, 11, end], [-4, 11, end], [4, -11, end], [-4, -11, end],
        [11.7, 7, -end - 1], [-11.7, 7, -end - 1], [11.7, -7, -end - 1], [-11.7, -7, -end - 1], [4, 11, -end], [-4, 11, -end], [4, -11, -end], [-4, -11, -end], [-pitch, 3.6, -end - 8], [-pitch, -3.6, -end - 8]],
      count: bits.length, air: (i, turned) => rootsAir(turned, bits[i], twist), dot: 0.3,
    };
  };
  const screwModel = () => {
    const { long, apart, bore, leftBore, slot, wrap: twist } = SCREW, end = long / 2, size = { apart, bore, leftBore }, PER = 18;
    const bits = range(12 * PER, (i) => {
      const n = Math.floor(i / 12), female = n >= 9, m = female ? n - 9 : n, of = female ? PER - 9 : 9;
      return { female, pocket: i % 12, order: (m + 0.15 + 0.7 * scatter(i, 0.31)) / of, off: scatter(i, 0.7549) * 2 - 1, r: 4.6 + 1.2 * scatter(i, 0.5698), lane: scatter(i, 0.4142) * 2 - 1 };
    });
    return {
      look: { yaw: 0.62, pitch: 0.42 }, turns: 1080,
      parts: [
        { name: "Male rotor", color: SKINS.alloy, shape: twisted(maleOutline, long, twist, 44), at: [-apart, 0], turn: (t) => t + 45 },
        { name: "Female rotor", color: SKINS.shade, shape: twisted(femaleOutline, long, -twist * 2 / 3, 30), at: [apart, 0], turn: (t) => 90 - t * 2 / 3 },
        { name: "Air inlet", color: SKINS.metal, shape: flange(slot, -end - 3.2, -end + 4, 11) },
        { name: "Air outlet", color: SKINS.metal, shape: flange(slot, end - 4, end + 2.4, -10.4) },
        ...beltEnd(size, -end - 3.2, -apart),
      ],
      shell: { name: "Housing", shape: shell(size, slot, [[-end - 3.2, -end + 4, true, false], [-end + 4, end - 4, false, false], [end - 4, end + 2.4, false, true]]) },
      points: [[12, 7, end + 2], [-12, 7, end + 2], [12, -7, end + 2], [-12, -7, end + 2], [4, -11, end + 2], [-4, -11, end + 2], [4, 11, -end - 3], [-4, 11, -end - 3], [4, 11, -end + 4], [-4, 11, -end + 4], [4, -11, end - 4], [-4, -11, end - 4],
        [12, 7, -end - 4], [-12, 7, -end - 4], [12, -7, -end - 4], [-12, -7, -end - 4], [-apart, 3.6, -end - 11], [-apart, -3.6, -end - 11]],
      count: bits.length, air: (i, turned) => screwAir(turned, bits[i]), dot: 0.3,
    };
  };
  const snailModel = () => {
    const bits = range(230, (i) => ({ u: scatter(i, 0.7549), v: scatter(i, 0.5698), w: scatter(i, 0.4142), starts: scatter(i, 0.618) * 1080 }));
    const { q, r } = channel(1), end = r + q;
    return {
      look: { yaw: 0.5, pitch: 0.22 }, turns: 1080, squared: true,
      parts: [
        { name: "Impeller", color: SKINS.alloy, shape: wheelShape(), at: [0, 0], turn: (t) => -t },
        { name: "Back plate", color: SKINS.inside, shape: lathe("z", [[0, -2.4], [8.4, -2.4], [8.4, -1.8], [0, -1.8]], 48) },
        { name: "Air inlet", color: SKINS.metal, shape: lathe("z", [[4.9, 9.4], [5.7, 9.4], [5.7, 10], [4.9, 10]], 48, true) },
        { name: "Air outlet", color: SKINS.metal, shape: move(lathe("x", [[q + 0.05, SNAIL.pipe - 0.6], [q + 0.8, SNAIL.pipe - 0.6], [q + 0.8, SNAIL.pipe], [q + 0.05, SNAIL.pipe]], 40, true), 0, r, 0) },
        { name: "Gear case", color: SKINS.shade, shape: lathe("z", [[0, -6.4], [5.4, -6.4], [6, -5.8], [6, -2.4], [0, -2.4]], 40) },
        { name: "Drive shaft", color: SKINS.alloy, shape: move(rod("z", 0.8, -8.6, -6.4), 0, -2.4, 0) },
        { name: "Pulley", color: SKINS.dark, shape: move(lathe("z", [[0, -11], [3, -11], [3, -10.6], [2.6, -10.4], [2.6, -9], [3, -8.8], [3, -8.4], [0, -8.4]]), 0, -2.4, 0) },
      ],
      shell: { name: "Housing", shape: join(snailShape(), lathe("z", [[8.3, 0.7], [7.3, 0.55], ...range(10, (i) => { const [a, z] = cover(1 - i / 9); return [a + 0.3, z + 0.25]; }), [4.9, 4.6], [4.9, 9.4]], 48)) },
      points: [...range(24, (i) => { const t = i / 24, c = channel(t); return [...polar(c.r + c.q, SNAIL.from - SNAIL.round * t), 0]; }), [SNAIL.pipe, end + 1, 0], [SNAIL.pipe, r - q - 1, 0], [SNAIL.pipe, r, q + 1], [SNAIL.pipe, r, -q - 1], [5, 5, 10], [-5, 5, 10], [5, -5, 10], [-5, -5, 10], [3, -5.4, -11], [-3, -5.4, -11], [0, 1, -11]],
      count: bits.length, air: (i, turned) => windAir(turned, bits[i]), dot: 0.29,
    };
  };
  const MODELS = { roots: () => rootsModel(60), straight: () => rootsModel(0), screw: screwModel, centrifugal: snailModel };

  /* ---------- 3D view ---------- */
  // Walls between you and the rotors are only a thin tint, from whichever side you look. The far walls are solid.
  const COLD = rgb("#9fd4f5"), HOT = rgb("#ff9a5c"), WHITE = rgb("#ffffff"), INSIDE = rgb(SKINS.inside), GLASS = rgb("#9fc3cf");
  const DOTS = [`
    attribute vec3 point, normal; uniform mat4 view; uniform float size; varying vec3 color;
    void main() { color = normal; gl_Position = view * vec4(point, 1.0); gl_PointSize = size / gl_Position.w; }`, `
    precision mediump float; varying vec3 color;
    void main() {
      float far = length(gl_PointCoord - 0.5);
      if (far > 0.5) discard;
      gl_FragColor = vec4(far > 0.37 ? color * 0.45 : color, 1.0);
    }`];
  // A model holds parts, see-through shells, and dots of air. Optional for a part: at (its place), axis, turn (degrees
  // for a shaft angle and engine speed), tint (its colour at an engine speed), alpha. drive(a) gives the degrees the
  // rotors have turned, so every drawing of a stage keeps in step, and by, the time passed since the last picture.
  const swung = ([x, y, z], [u, v, w], a) => {
    const c = Math.cos(a), s = Math.sin(a), d = (u * x + v * y + w * z) * (1 - c);
    return [x * c + (v * z - w * y) * s + u * d, y * c + (w * x - u * z) * s + v * d, z * c + (u * y - v * x) * s + w * d];
  };
  const view3d = (canvas, rpmOf, drive) => {
    const model = MODELS[canvas.dataset.model](), camera = { ...model.look }, stage = canvas.closest(".stage");
    const shells = model.shells ?? [model.shell], looks = [...stage.querySelectorAll("[data-look]")], pieces = [...model.parts, ...shells], air = new Float32Array(model.count * 6);
    let gl = null, solid, plain, dots, airBuffer, turned = 0, view = null, middle, moving = 0;

    const setUp = () => {
      gl = canvas.getContext("webgl", { antialias: true, alpha: true });
      if (!gl) return;
      ({ solid, plain } = programs(gl));
      dots = compile(gl, ...DOTS);
      const made = new Map(); // parts of the same shape share it
      pieces.forEach((piece) => {
        if (!made.has(piece.shape)) made.set(piece.shape, ["fill", "lines"].map((key) => {
          const buffer = gl.createBuffer();
          gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
          gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(piece.shape[key]), gl.STATIC_DRAW);
          return buffer;
        }));
        piece.buffers = made.get(piece.shape);
      });
      airBuffer = gl.createBuffer();
      gl.enable(gl.DEPTH_TEST);
      gl.polygonOffset(1, 1);
      gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    };
    const swingOf = (piece) => (piece.turn ? piece.turn(turned, rpmOf(canvas)) * RAD : 0);
    const placeOf = ({ at: [x, y, z = 0] = [0, 0] }) => [x, y, z], AXIS = [0, 0, 1];

    const paint = () => {
      if (!gl || !canvas.clientWidth || !canvas.clientHeight) return;
      let size;
      ({ size, middle } = fit(canvas, camera, model.points, [0, 0, 0]));
      view = look(canvas, camera, middle, size);
      wipe(gl, canvas);
      const ready = (kind, piece, which) => {
        bind(gl, kind, piece.buffers[which], !which, !which);
        gl.uniformMatrix4fv(kind.at.view, false, view.matrix);
        gl.uniform3f(kind.at.shift, ...placeOf(piece));
        gl.uniform3f(kind.at.axis, ...(piece.axis ?? AXIS));
        gl.uniform1f(kind.at.swing, swingOf(piece));
      };
      const fill = (piece, color, alpha) => {
        ready(solid, piece, 0);
        gl.uniform3fv(solid.at.eye, view.eye);
        gl.uniform3fv(solid.at.light, view.light);
        gl.uniform3fv(solid.at.color, color);
        gl.uniform1f(solid.at.alpha, alpha);
        gl.drawArrays(gl.TRIANGLES, 0, piece.shape.fill.length / 6);
      };
      gl.enable(gl.POLYGON_OFFSET_FILL);
      gl.enable(gl.CULL_FACE);
      gl.cullFace(gl.FRONT);
      shells.forEach((shell) => fill(shell, shell.inside ? rgb(shell.inside) : INSIDE, 1));
      gl.disable(gl.CULL_FACE);
      const colorOf = (piece) => rgb(piece.tint?.(rpmOf(canvas)) ?? piece.color);
      model.parts.forEach((piece) => { if (!piece.alpha) fill(piece, colorOf(piece), 1); });
      gl.disable(gl.POLYGON_OFFSET_FILL);
      gl.enable(gl.BLEND);
      model.parts.forEach((piece) => {
        ready(plain, piece, 1);
        gl.uniform4f(plain.at.color, ...lineInk(view));
        gl.drawArrays(gl.LINES, 0, piece.shape.lines.length / 3);
      });

      const load = rpmOf(canvas) / 6500, boost = model.squared ? load ** 2 : 1;
      let n = 0;
      for (let i = 0; i < model.count; i++) {
        if (model.squared && scatter(i, 0.4451) > 0.5 + 0.5 * boost) continue;
        const bit = model.air(i, turned);
        if (!bit) continue;
        const tone = bit.color ?? (bit.back ? WHITE : [0, 1, 2].map((k) => mix(COLD[k], HOT[k], bit.hot * boost)));
        air.set(bit.p, n * 6);
        air.set(tone, n * 6 + 3);
        n++;
      }
      gl.useProgram(dots.program);
      gl.bindBuffer(gl.ARRAY_BUFFER, airBuffer);
      gl.bufferData(gl.ARRAY_BUFFER, air.subarray(0, n * 6), gl.DYNAMIC_DRAW);
      [0, 1].forEach((k) => { gl.enableVertexAttribArray(k); gl.vertexAttribPointer(k, 3, gl.FLOAT, false, 24, k * 12); });
      gl.uniformMatrix4fv(dots.at.view, false, view.matrix);
      gl.uniform1f(dots.at.size, model.dot * canvas.height / LENS);
      gl.drawArrays(gl.POINTS, 0, n);

      gl.depthMask(false);
      model.parts.forEach((piece) => { if (piece.alpha) fill(piece, colorOf(piece), piece.alpha); });
      gl.enable(gl.CULL_FACE);
      gl.cullFace(gl.BACK);
      shells.forEach((shell) => fill(shell, shell.glass ? rgb(shell.glass) : GLASS, 0.13));
      gl.disable(gl.CULL_FACE);
      shells.forEach((shell) => {
        ready(plain, shell, 1);
        gl.uniform4f(plain.at.color, 0.72, 0.85, 0.89, 0.5);
        gl.drawArrays(gl.LINES, 0, shell.shape.lines.length / 3);
      });
      gl.depthMask(true);
      gl.disable(gl.BLEND);
    };

    const nameAt = (px, py) => {
      if (!view) return null;
      const box = canvas.getBoundingClientRect(), { right, up } = axes(camera);
      const dx = (px - box.left - box.width / 2) * view.perPixel, dy = (box.top + box.height / 2 - py) * view.perPixel;
      const to = middle.map((v, k) => v + right[k] * dx + up[k] * dy), d = to.map((v, k) => v - view.eye[k]);
      const distance = (piece) => {
        const place = placeOf(piece), back = (p) => swung(p, piece.axis ?? AXIS, -swingOf(piece));
        return hit(piece.shape.fill, back(view.eye.map((v, k) => v - place[k])), back(d));
      };
      const nearest = (list) => list.reduce((best, piece) => { const far = distance(piece); return far < best.far ? { far, name: piece.name } : best; }, { far: Infinity, name: null }).name;
      return nearest(model.parts) ?? nearest(shells);
    };
    orbit(canvas, camera, paint, nameAt);

    // Buttons that turn the camera to a side: data-look="yaw pitch"
    const press = (chosen) => looks.forEach((b) => b.setAttribute("aria-pressed", b === chosen));
    canvas.addEventListener("turned", () => { moving++; press(null); });
    looks.forEach((button) => button.addEventListener("click", () => {
      const [yaw, pitch] = button.dataset.look.split(" ").map(Number), start = { ...camera }, own = ++moving, began = performance.now();
      const lasts = matchMedia("(prefers-reduced-motion: reduce)").matches ? 1 : 450;
      press(button);
      delete canvas.dataset.tag;
      const go = (now) => {
        if (own !== moving) return;
        const t = ease(clamp((now - began) / lasts));
        camera.yaw = mix(start.yaw, yaw, t);
        camera.pitch = mix(start.pitch, pitch, t);
        paint();
        if (t < 1) requestAnimationFrame(go);
      };
      requestAnimationFrame(go);
    }));

    canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); gl = null; });
    canvas.addEventListener("webglcontextrestored", () => { setUp(); paint(); });
    let started = false;
    new ResizeObserver(paint).observe(canvas);
    return (a) => {
      if (!canvas.clientWidth) return;
      if (!started) { // the first time it comes into view
        started = true;
        setUp();
        if (!gl) canvas.parentElement.classList.add("no-3d");
      }
      const now = drive(a);
      turned = wrap(now.turned, model.turns);
      model.advance?.(now.by, turned, rpmOf(canvas));
      paint();
    };
  };

  return { ROOTS, rootsOutline, bores, FLOWS, view3d,
    // For js/turbos.js: a turbo's compressor is the same wheel and channel as a centrifugal supercharger
    MODELS, SNAIL, SKINS, channel, cover, windAir, wheelShape, snailShape, polar, range, scatter, mix, ease, span, wrap };
})();
