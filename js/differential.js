// The 3D models on differential.html: the teeth inside an open differential, where the spin of its gears adds to the rotation of its case (open), the whole differential with two
// wheels in a bend (wheels), and with one wheel on ice (ice). The clutch-type limited-slip differential has the same gears (lsd, and iceLimited with one wheel on ice).
// So does the viscous one (viscous, iceViscous). The geared one has planet gears in place of the spider gears (geared, iceGeared). Load js/gearboxes.js first. js/transmission-drawings.js runs them.
// x runs along the axle (the car's left is +), y up, z along the car (front is +). All gears are cones with their points in the
// middle of the differential. Angles in degrees around x: aC the case with the ring gear, aL the left wheel. The right wheel
// and the spider gears follow from those two (turnsOf), and so does the drive pinion.
const Differential = (() => {
  const { RAD, COLOR: C, clamp, mix, range, polar, splined, around, circle, band, lathe, rod, join, move, block, finish, arc, swing, spinZ, shift, stretch, then } = { ...Solid, ...GearKit };
  const TEETH = { pinion: 11, ring: 41, spider: 10, side: 16 }, FINAL = TEETH.ring / TEETH.pinion;
  const SIDE = { left: "#3f9cf0", right: "#4fae62" }, SPIDER = "#e08a3c", GAP = Gearboxes.GAP;
  const turned = (profile, n = 60) => lathe("x", Solid.area(profile) > 0 ? profile : [...profile].reverse(), n, true); // [radius, x] all the way round

  /* ---------- Cone-shaped gears ---------- */
  // Around z, with the point of the cone at 0. r: pitch radius at the wide end. mate: the teeth of the gear it meshes with at a right
  // angle. narrow: how big the other end is, as a share. twist: how far the teeth curve round on the way there, in degrees.
  // body: [radius, z] from the wide end round the back, through the bore and to the narrow end. The first tooth points along x.
  const bevel = ({ teeth, mate, r, narrow, twist = 0, body }) => {
    const size = 2 * r / teeth, cone = Math.atan(teeth / mate), z0 = r * mate / teeth, cuts = twist ? 6 : 1, tris = [];
    const points = range(teeth, (i) => [[-1.2, -0.35], [0.95, -0.13], [0.95, 0.13], [-1.2, 0.35]].map(([d, k]) => ({ at: (i + k) * 360 / teeth, r: r + d * size * Math.cos(cone), z: z0 - d * size * Math.sin(cone) }))).flat();
    const row = (t) => { const by = mix(1, narrow, t); return points.map((p) => [...polar(p.r * by, p.at + twist * t), p.z * by]); };
    const loop = ([q, z], turn) => points.map((p) => [...polar(q, p.at + turn), z]);
    const rows = [...range(cuts + 1, (i) => row(1 - i / cuts)), ...body.map((p, i) => loop(p, twist * i / (body.length - 1)))];
    rows.forEach((low, k) => {
      const high = rows[(k + 1) % rows.length];
      low.forEach((_, i) => { const j = (i + 1) % low.length; tris.push([low[i], low[j], high[j]], [low[i], high[j], high[i]]); });
    });
    return finish(tris);
  };
  const LEFT = (shape) => Solid.spin(Solid.lean(shape, 90), 90), RIGHT = (shape) => Solid.spin(Solid.lean(shape, 90), -90); // from z to +x or -x, with the first tooth up
  const R = { ring: 9, side: 3.5 }, CURVE = 7;
  const shapes = () => ({
    pinion: join(bevel({ teeth: TEETH.pinion, mate: TEETH.ring, r: R.ring / FINAL, narrow: 0.72, twist: -CURVE * FINAL, body: [[1.6, 9.7], [1.6, 17], [0.001, 17], [0.001, 6.55], [1.2, 6.55]] }), rod("z", 3.2, 17 + GAP, 18.2, 32)),
    stub: bevel({ teeth: TEETH.pinion, mate: TEETH.ring, r: R.ring / FINAL, narrow: 0.72, twist: -CURVE * FINAL, body: [[1.6, 9.7], [1.6, 14], [0.001, 14], [0.001, 6.55], [1.2, 6.55]] }),
    arm: join(Solid.box(-1.7, 5, 4.75, 5.4, -1.1, 1.1, 1), block(4.3 + GAP, 5, 4.9, 8.5, -1.1, 1.1), move(rod("x", 0.62, 5 + GAP, 5.55, 6), 0, 7.3, 0)),
    ring: LEFT(bevel({ teeth: TEETH.ring, mate: TEETH.pinion, r: R.ring, narrow: 0.72, twist: CURVE, body: [[8.9, 4.3], [6, 4.3], [6, 2.3]] })),
    side: bevel({ teeth: TEETH.side, mate: TEETH.spider, r: R.side, narrow: 0.62, body: [[3.1, 3.3], [2.4, 3.5], [2.4, 3.95], [1.45, 3.95], [1.45, 1.5]] }),
    spider: bevel({ teeth: TEETH.spider, mate: TEETH.side, r: R.side * TEETH.spider / TEETH.side, narrow: 0.62, body: [[1.9, 4.5], [0.94, 4.6], [0.94, 2.2]] }),
    casing: join(
      turned([[1.75, 8.4], [2.8, 8.4], [2.8, 5.6], [5, 5], [8.6, 5], [8.6, 4.3 + GAP], [5.94, 4.3 + GAP], [5.94, -3.6], [5, -4.9], [2.8, -5.5], [2.8, -8.4], [1.75, -8.4], [1.75, -4.3], [4.6, -3.9], [5.35, -3.1], [5.35, 3.1], [4.6, 3.9], [1.75, 4.3]]),
      range(10, (i) => { const [z, y] = polar(7.5, i * 36 + 18); return move(rod("x", 0.62, 5 + GAP, 5.55, 6), 0, y, z); })),
    tire: join(turned([[7.6, -2.6], [9.6, -3], [10.5, -2.7], [10.5, 2.7], [9.6, 3], [7.6, 2.6]]),
      [-1, 1].map((s) => band("x", splined(32, 10.45, 11, 0.34), around(splined(32, 10.45, 11, 0.34), 10.3), s * 1.4 - 1.25, s * 1.4 + 1.25))),
    stripe: band("x", arc(0, 0, 11.04, -6, 6, 4), arc(0, 0, 10.6, -6, 6, 4), -2.7, 2.7, false), // painted across the tire, to show how fast it turns
    rim: join( // with five spokes
      turned([[7.56, -2.7], [7.56, 2.7], [6.9, 2.7], [6.9, -2.7]]), rod("x", 2.3, -1.6, 1.9, 30),
      range(5, (i) => { const at = i * 72, [z, y] = polar(1, at), across = [-y, z], P = (q, w) => [z * q + across[0] * w, y * q + across[1] * w]; return Solid.extrude("x", [P(2.1, -0.95), P(7, -0.75), P(7, 0.75), P(2.1, 0.95)], 0.4, 1.5); })),
  });

  // Where everything stands. All speeds follow the same rule, so this also works for speeds.
  const turnsOf = (aC, aL) => ({ left: aL, right: 2 * aC - aL, spider: (aL - aC) * TEETH.side / TEETH.spider, pinion: -aC * FINAL });
  const X = [1, 0, 0], Y = [0, 1, 0], HALF = { a: Y, b: Y }; // the case is cut in half through the axle, and its upper half taken away
  const WHEEL = 17; // where the wheels stand

  /* ---------- The clutch packs of a limited-slip differential ---------- */
  // Behind each side gear, from the middle outwards: a pressure ring, steel plates that turn with the case, friction plates on the hub of
  // the side gear between them, and a disc spring. The ends of the cross pin sit in notches between the two pressure rings. The sides of a
  // notch are ramps of 45 degrees, so when the pin falls behind by some way, each ring moves outwards by the same way.
  // All in cm, along the axle from the middle: gap: half the space between the rings, back: the back of a ring, wall: the inside of the case.
  // slide: how far a ring moves at full throttle, much more than in a real one. middle: the radius at which the ramps are measured.
  // springs and share: what the plates can pass on, as push at the wheel in N: that of the springs, and a share of the whole push.
  const LSD = { gap: 0.15, back: 4.4, wall: 6.93, steel: 0.2, lining: 0.24, pairs: 3, spring: 0.4, give: 0.4, slide: 0.5, middle: 4.95, pin: 0.9, springs: 200, share: 0.4 };
  // Where everything in a pack is when the rings are pushed apart by press (0 to 1): the back of the ring, the plates [from, to, steel?], the front of the spring
  const packAt = (press) => {
    const from = LSD.back + LSD.slide * press, flat = 1 - LSD.give * press, to = LSD.wall - LSD.spring * flat, count = 2 * LSD.pairs + 1;
    const wide = (i) => (i % 2 ? LSD.lining : LSD.steel), room = (to - from - range(count, wide).reduce((a, b) => a + b)) / (count + 1);
    let x = from;
    return { back: from, spring: to, flat, room, plates: range(count, (i) => { const a = x + room; x = a + wide(i); return [a, x, i % 2 === 0]; }) };
  };
  const lsdShapes = () => {
    const edge = LSD.pin * Math.SQRT2, wide = (edge - LSD.gap) / LSD.middle / RAD; // half a notch, in degrees
    const angles = [...new Set([0, 180].flatMap((m) => [...range(7, (i) => m + wide * (i / 3 - 1)), ...range(19, (i) => m + wide + (180 - 2 * wide) * (i + 1) / 20)]))], tris = [];
    const rows = angles.map((at) => {
      const off = Math.abs(((at + 90) % 180 + 180) % 180 - 90) * RAD * LSD.middle, x = Math.max(LSD.gap, edge - off); // where the ring starts, here
      return [[4.5, x], [5.4, x], [5.4, LSD.back], [2.62, LSD.back], [2.62, 3.9], [4.5, 3.9]].map(([r, q]) => [q, r * Math.cos(at * RAD), r * Math.sin(at * RAD)]);
    });
    rows.forEach((low, k) => { const high = rows[(k + 1) % rows.length]; low.forEach((_, i) => { const j = (i + 1) % low.length; tris.push([low[i], low[j], high[j]], [low[i], high[j], high[i]]); }); });
    const plate = (outer, inner, thick) => band("x", outer, around(outer, inner), 0, thick), tabs = splined(8, 5.2, 5.6, 0.16);
    return {
      spider: bevel({ teeth: TEETH.spider, mate: TEETH.side, r: R.side * TEETH.spider / TEETH.side, narrow: 0.62, body: [[1.5, 4.1], [0.94, 4.2], [0.94, 2.2]] }),
      press: finish(tris), hub: band("x", splined(24, 2.3, 2.5), around(splined(24, 2.3, 2.5), 1.45), 3.95 + GAP, LSD.wall - 0.1),
      steel: plate(tabs, 2.72, LSD.steel), lining: plate(circle(5, 72), 2.53, LSD.lining),
      spring: turned([[2.75, LSD.spring], [2.75, LSD.spring - 0.16], [5.1, 0], [5.1, 0.16]]),
      casing: join(
        turned([[1.75, 9.6], [2.8, 9.6], [2.8, 7.7], [5.94, 7.5], [5.94, 5], [8.6, 5], [8.6, 4.3 + GAP], [5.94, 4.3 + GAP], [5.94, -7.5], [2.8, -7.7], [2.8, -9.6], [1.75, -9.6], [1.75, -LSD.wall], [5.47, -LSD.wall], [5.47, LSD.wall], [1.75, LSD.wall]]),
        range(10, (i) => { const [z, y] = polar(7.5, i * 36 + 18); return move(rod("x", 0.62, 5 + GAP, 5.55, 6), 0, y, z); })),
    };
  };
  const PRESS = "#f0c552";
  const packOf = (add, made, side, s) => { // one pack, and a function that places it
    const Side = side === "left" ? "Left" : "Right", cut = { whole: false }, flip = (shape) => (s > 0 ? shape : Solid.mirror(shape));
    const ring = add("Pressure ring", PRESS, flip(made.press), cut), hub = add(`${Side} side gear`, SIDE[side], flip(made.hub)), spring = add("Disc spring", C.fixed, flip(made.spring), cut);
    const shapes = { steel: flip(made.steel), lining: flip(made.lining) }, plates = packAt(0).plates.map(([, , steel]) => add(steel ? "Steel plate" : "Friction plate", steel ? C.light : SIDE[side], steel ? shapes.steel : shapes.lining, cut));
    return (press, spun, wheel) => {
      const now = packAt(press);
      ring.place = then(shift(s * LSD.slide * press, 0, 0), spun);
      hub.place = wheel;
      spring.place = then(then(stretch(now.flat, 1, 1), shift(s * now.spring, 0, 0)), spun);
      plates.forEach((p, i) => { p.place = then(shift(s * now.plates[i][0], 0, 0), now.plates[i][2] ? spun : wheel); });
    };
  };

  /* ---------- The geared limited-slip differential ---------- */
  // No cone-shaped gears here. Each side gear meshes with three planet gears, which lie in pockets of the case, beside the axle. A planet of
  // the left side gear and one of the right side gear form a pair: they mesh with each other at both ends, outside the side gears, and have a
  // narrow neck where they pass the other side gear. So if one side gear turns faster than the case, the other one turns slower by as much.
  // All teeth are slanted. slant: how far a tooth of the left side gear leans back for each cm along the axle, so that the throttle pushes
  // both side gears outwards. In cm along the axle: near and far: the teeth of a side gear, end: the end of a planet, wall: that of its pocket.
  // bias: how many times more push the road wheel may get than the one on the ice.
  const GEARED = { teeth: { side: 18, planet: 9 }, size: 0.28, pairs: 3, slant: -0.5, near: 0.13, far: 2.62, neck: 0.2, meet: 2.75, end: 4.05, wall: 4.1, bias: 3 };
  const PLANET = { left: "#9fd0fb", right: "#a5dcae" };
  const ALONG = { r: [0, 1, 0, 0, 0, 1, 1, 0, 0], t: [0, 0, 0] }; // from gears around z to gears around x, with angles from the top to the front
  const CELL = (() => { // where the planets stand around the axle
    const { teeth, size } = GEARED, side = teeth.side * size / 2, planet = teeth.planet * size / 2, out = side + planet;
    return { side, planet, out, half: Math.asin(planet / out) / RAD };
  })();
  const gearedShapes = () => {
    const { teeth, size, slant, near, far, neck, meet, end, wall, pairs } = GEARED, { side, planet, out, half } = CELL;
    const teethOn = (n, r, from, to, lean, bore) => Solid.lean(GearKit.gear(n, r, from, to, { bore, slant: lean, cuts: 10 }), lean * (from + to) / 2 / r / RAD); // as if all teeth were cut in one go
    const tube = (r, bore, from, to) => GearKit.turned([[bore, from], [r, from], [r, to], [bore, to]], 40);
    const planetOf = (s) => { // s: 1 for a planet of the left side gear, -1 for the right one
      const along = (a, b) => [a * s, b * s].sort((p, q) => p - q), lean = -slant * s;
      return join(teethOn(teeth.planet, planet, ...along(neck, end), lean, 0.4), tube(0.9, 0.4, ...along(-meet, neck)), teethOn(teeth.planet, planet, ...along(-end, -meet), lean, 0.4));
    };
    const sideOf = (s) => { const along = (a, b) => [a * s, b * s].sort((p, q) => p - q); return join(teethOn(teeth.side, side, ...along(near, far), slant * s, 1.45), tube(1.95, 1.45, ...along(far, 3.92))); };
    // The pockets: how far out the hole in the case reaches in each direction
    const room = planet + 0.95 * size + 0.04, open = side + 0.95 * size + 0.07, reach = Math.asin(room / out) / RAD;
    const hole = (at) => Math.max(open, ...range(pairs, (i) => [-half, half].map((h) => { const a = (((at - i * 360 / pairs - h) % 360 + 540) % 360 - 180) * RAD, far = room * room - (out * Math.sin(a)) ** 2; return Math.cos(a) > 0 && far > 0 ? out * Math.cos(a) + Math.sqrt(far) : 0; })).flat());
    const edges = range(pairs, (i) => [-1, 1].flatMap((s) => [-0.04, 0.04].map((d) => i * 360 / pairs + s * (half + reach) + d))).flat();
    const angles = [...new Set([...range(180, (i) => i * 2), ...edges.map((a) => (a + 360) % 360)])].sort((a, b) => a - b);
    return {
      planets: { left: planetOf(1), right: planetOf(-1) }, suns: { left: sideOf(1), right: sideOf(-1) },
      pockets: band("z", angles.map((a) => polar(5.94, a)), angles.map((a) => polar(hole(a), a)), -wall, wall),
      washer: turned([[1.5, 3.95], [2.15, 3.95], [2.15, 4.07], [1.5, 4.07]]), middle: turned([[1.5, -0.1], [2.4, -0.1], [2.4, 0.1], [1.5, 0.1]]),
      casing: join(
        turned([[1.75, 8.4], [2.8, 8.4], [2.8, 5.6], [5, 5], [8.6, 5], [8.6, 4.3 + GAP], [5.94, 4.3 + GAP], [5.94, wall], [1.75, wall]]),
        turned([[1.75, -wall], [5.94, -wall], [5.94, -4.7], [2.8, -5.4], [2.8, -8.4], [1.75, -8.4]]),
        range(10, (i) => { const [z, y] = polar(7.5, i * 36 + 18); return move(rod("x", 0.62, 5 + GAP, 5.55, 6), 0, y, z); })),
    };
  };
  // How far each gear has turned inside the case, when the left side gear is ahead of the case by this much
  const planetTurns = (ahead) => range(GEARED.pairs, (i) => {
    const { teeth: { side, planet } } = GEARED, { half } = CELL, mid = i * 360 / GEARED.pairs;
    const left = GearKit.meshed(mid + half, side, ahead, planet), right = GearKit.meshed(mid - 90, planet, left, planet);
    return { mid, left, right, side: GearKit.meshed(mid - half + 180, planet, right, side) };
  });
  const gearedOf = (add, made) => {
    const pockets = add("Case", C.fork, made.pockets, { whole: false });
    const washers = [made.washer, Solid.mirror(made.washer), made.middle].map((shape) => add("Friction washer", PRESS, shape));
    const suns = ["left", "right"].map((side) => add(`${side === "left" ? "Left" : "Right"} side gear`, SIDE[side], made.suns[side]));
    const planets = range(GEARED.pairs, () => ["left", "right"].map((side) => add(`${side === "left" ? "Left" : "Right"} planet gear`, PLANET[side], made.planets[side])));
    return (S, spun) => {
      const turns = planetTurns(S.aL - S.aC), inside = (deg, at, r = CELL.out) => then(spinZ(deg, ...(at === undefined ? [0, 0] : polar(r, at))), ALONG, spun);
      pockets.place = inside(0);
      washers.forEach((p) => { p.place = spun; });
      suns.forEach((p, i) => { p.place = inside(i ? turns[0].side : S.aL - S.aC); });
      planets.forEach(([left, right], i) => { left.place = inside(turns[i].left, turns[i].mid + CELL.half); right.place = inside(turns[i].right, turns[i].mid - CELL.half); });
    };
  };

  /* ---------- The viscous limited-slip differential ---------- */
  // The gears of an open differential, and a sealed chamber of thick silicone oil between the case and the right side gear. Plates that turn
  // with the case and plates that turn with the wheel stand close together in it, but don't touch. In cm along the axle: from and to: the plates.
  // at100: how much push the oil passes on when one wheel turns 100 rpm faster than the other, in N. It grows with the square root of the speed.
  const VISCOUS = { from: 4.85, to: 7.2, thick: 0.12, plates: 9, at100: 200 };
  const viscousShapes = () => {
    const slots = range(10, (i) => GearKit.sector(3.3, 4.6, i * 36, 5, 3)), plate = (outer, inner) => Solid.extrude("x", outer, -VISCOUS.thick, 0, [circle(inner, 48), ...slots]);
    return {
      hub: band("x", splined(24, 2.3, 2.5), around(splined(24, 2.3, 2.5), 1.45), -7.25, -3.95 - GAP),
      outer: plate(splined(8, 5.1, 5.3, 0.16), 2.72), inner: plate(circle(5, 60), 2.53),
      seals: join(turned([[2.54, -4.65], [2.97, -4.65], [2.97, -4.4], [2.54, -4.4]]), turned([[1.47, -7.75], [1.72, -7.75], [1.72, -7.4], [1.47, -7.4]])),
      casing: join(
        turned([[1.75, 8.4], [2.8, 8.4], [2.8, 5.6], [5, 5], [8.6, 5], [8.6, 4.3 + GAP], [5.94, 4.3 + GAP], [5.94, -7.9], [2.8, -8.1], [2.8, -9.9], [1.75, -9.9], [1.75, -7.35], [5.35, -7.35], [5.35, -4.7], [3, -4.7], [3, -4.35], [5.35, -4.35], [5.35, 3.1], [4.6, 3.9], [1.75, 4.3]]),
        range(10, (i) => { const [z, y] = polar(7.5, i * 36 + 18); return move(rod("x", 0.62, 5 + GAP, 5.55, 6), 0, y, z); })),
    };
  };
  const viscousOf = (add, made) => {
    const hub = add("Right side gear", SIDE.right, made.hub), seals = add("Seal", C.dark, made.seals, { whole: false }), { from, to, thick, plates } = VISCOUS;
    const stack = range(plates, (i) => add(i % 2 ? "Wheel plate" : "Case plate", i % 2 ? SIDE.right : C.light, i % 2 ? made.inner : made.outer, { whole: false }));
    return (S, spun, now) => {
      const wheel = swing(X, now.right);
      hub.place = wheel;
      seals.place = spun;
      stack.forEach((p, i) => { p.place = then(shift(-from - i * (to - from - thick) / (plates - 1), 0, 0), i % 2 ? wheel : spun); });
    };
  };

  // The parts, and a function that places them. wheels: with short axle shafts and a wheel at each end
  // bare: two arms in place of the case, half a ring gear and short shafts, to look at the teeth from close by
  // kind: what makes it a limited-slip differential: "clutch" (see LSD), "geared" or "viscous". Each has its own case
  const SHAPES = { clutch: lsdShapes, geared: gearedShapes, viscous: viscousShapes };
  const build = (wheels, bare, kind) => {
    const lsd = kind === "clutch", geared = kind === "geared";
    const made = { ...shapes(), ...SHAPES[kind]?.() }, parts = [], add = (name, color, shape, more) => { parts.push(Gearboxes.part(name, color, shape, { whole: true, ...more })); return parts.at(-1); };
    const pinion = add("Drive pinion", C.collar, bare ? made.stub : made.pinion), ring = add("Ring gear", C.fixed, made.ring, { whole: !bare && !kind }), casing = add("Case", C.fork, bare ? join(made.arm, Solid.tip(made.arm, 180)) : made.casing, { whole: !!bare });
    const pin = geared ? {} : add("Cross pin", C.light, rod("y", 0.9, ...(bare ? [-5.7, 5.7] : lsd ? [-5.35, 5.35] : [-6.1, 6.1]))), spiders = (geared ? [] : [1, -1]).map((s) => add("Spider gear", SPIDER, Solid.tip(made.spider, -90 * s)));
    const ends = [["left", 1, LEFT], ["right", -1, RIGHT]].map(([side, s, turn]) => {
      const name = side === "left" ? "Left" : "Right", to = wheels ? WHEEL + 1.5 : kind ? 15 : 26;
      return { side, s, gear: geared ? {} : add(`${name} side gear`, SIDE[side], turn(made.side)), shaft: add(`${name} axle shaft`, C.shaft, rod("x", 1.45 - GAP, Math.min(1.55 * s, to * s), Math.max(1.55 * s, to * s))),
        stripe: wheels ? [] : [add(`${name} axle shaft`, SIDE[side], block(...[({ clutch: 9.9, geared: 8.7, viscous: 10.2 }[kind] ?? 4.2) * s, (to - 0.3) * s].sort((a, b) => a - b), 1.2, 1.62, -0.42, 0.42))], // shows that the shaft turns
        wheel: wheels ? [add(`${name} tire`, "#566c75", made.tire), add(`${name} tire`, SIDE[side], made.stripe), add(`${name} wheel`, SIDE[side], s > 0 ? made.rim : Solid.mirror(made.rim))] : [] };
    });
    const packs = lsd ? ends.map(({ side, s }) => packOf(add, made, side, s)) : [], more = geared ? gearedOf(add, made) : kind === "viscous" ? viscousOf(add, made) : null;
    const pose = (S) => {
      const slide = lsd ? LSD.slide * S.press : 0, lag = slide / LSD.middle / RAD; // under load, the pin falls behind the case a little, down the ramps
      const now = turnsOf(S.aC - lag, S.aL), spun = swing(X, S.aC);
      pinion.place = spinZ(180 / TEETH.pinion + 90 * FINAL - S.aC * FINAL);
      ring.place = casing.place = spun;
      pin.place = swing(X, S.aC - lag);
      more?.(S, spun, now);
      packs.forEach((place, i) => place(S.press, spun, swing(X, now[ends[i].side])));
      spiders.forEach((p, i) => { p.place = then(swing(Y, 180 / TEETH.spider + (i ? 1 : -1) * now.spider), pin.place); });
      ends.forEach(({ side, s, gear, shaft, stripe, wheel }) => {
        [gear, shaft, ...stripe].forEach((p) => { p.place = swing(X, now[side]); });
        wheel.forEach((p) => { p.place = then(swing(X, now[side]), shift(WHEEL * s, 0, 0)); });
      });
    };
    return { parts, add, pose };
  };
  const LOOK = { yaw: 3.85, pitch: 0.5 };

  /* ---------- Case rotation plus or minus gear spin ---------- */
  // Follows the user's picture: a close-up of a spider gear between the two side gears, on an arm of the case, with arrows where the teeth meet.
  // The arrows always stand at the spider gear that can be seen best, and change over to the other one after half a turn.
  // There the spider gear pushes both side gears with the speed it gets from the case (v rotate), the same way on both sides. Its own
  // spin moves the teeth forwards on the left and backwards on the right (v spin). SUM: case is the speed of the case and the change at a
  // wheel is spin, both in rpm. TURNS: what moves in each view, chosen with the buttons.
  const RPM = 5; // a wheel drawn at 1 degree a second stands for 5 rpm
  const SUM = { case: 300, spin: 150 }, TURNS = { both: [1, 1], case: [1, 0], gears: [0, 1] }, SLOW = 15; // here 1 degree a second stands for 15 rpm, so that the arrows can be followed
  const PUSH = { rotate: "#35d6e8", spin: "#ff86b6" };
  const sumOf = (turn) => {
    const [c, g] = TURNS[turn], now = { case: c * SUM.case, spin: g * SUM.spin, left: c * SUM.case + g * SUM.spin, right: c * SUM.case - g * SUM.spin };
    const speed = (rpm) => rpm / 60 * 2 * Math.PI * R.side / 100; // of the teeth of a side gear, in m/s
    return { ...now, spider: now.spin * TEETH.side / TEETH.spider, vRotate: speed(now.case), vSpin: speed(now.spin), vLeft: speed(now.left), vRight: speed(now.right) };
  };
  // Arrows, for a case whose arm points up: y leads out to the spider gear, z the way the arm moves. They are as long as their speed is high, 1 cm for 100 rpm.
  const ARROW = 4.05, FROM = 1.1; // how far out the straight ones are, and how far beside the middle of the spider gear they start
  const straight = (x, rpm, way, big) => {
    const [thin, wide, head] = big ? [0.32, 0.78, 1.15] : [0.25, 0.58, 0.8], a = FROM, c = FROM + rpm / 100, b = c - head;
    const outline = [[x - thin, a], [x + thin, a], [x + thin, b], [x + wide, b], [x, c], [x - wide, b], [x - thin, b]].map(([p, z]) => [p, z * way]);
    return Solid.extrude("y", Solid.area(outline) > 0 ? outline : outline.reverse(), ARROW - 0.14, ARROW + 0.14);
  };
  const bent = (spot, r, from, to, thin, wide) => { // spot(angle, across, radius) gives the place
    const tris = [], neck = to - 26, n = Math.ceil((neck - from) / 8);
    const at = (a, w) => [[-w, r - 0.1], [w, r - 0.1], [w, r + 0.1], [-w, r + 0.1]].map(([across, q]) => spot(a * RAD, across, q));
    const rows = [...range(n + 1, (i) => at(mix(from, neck, i / n), thin)), ...range(4, (i) => at(mix(neck, to, i / 3), mix(wide, 0.03, i / 3)))];
    const face = (a, b, c, d) => tris.push([a, b, c], [a, c, d]);
    rows.slice(1).forEach((high, k) => { const low = rows[k]; range(4, (i) => face(low[i], low[(i + 1) % 4], high[(i + 1) % 4], high[i])); });
    face(...[...rows[0]].reverse());
    face(...rows.at(-1));
    return finish(tris);
  };
  const round = (a, w, r) => [w, r * Math.cos(a), r * Math.sin(a)], about = (a, w, r) => [r * Math.cos(a), 3 + w, r * Math.sin(a)]; // around the axle, and around the pin
  const LOOKS = { yaw: 3.85, pitch: 0.85 }, BACK = [0, 0, -1];
  const open = () => {
    const { parts, add, pose: turn } = build(false, true), state = { aC: 215, aL: 215, wC: 0, wL: 0, turn: "both" };
    const arrow = (name, which, shape) => Object.assign(add(name, PUSH[which], shape), { which: which === "rotate" ? 0 : 1 });
    const arrows = [
      arrow("Case rotation", "rotate", bent(round, 3.1, 48, 138, 0.38, 0.9)), arrow("Gear spin", "spin", bent(about, 2.75, 52, 128, 0.26, 0.58)),
      ...[1, -1].flatMap((s) => [arrow("Speed from case", "rotate", straight(2.75 * s, SUM.case, 1, true)), arrow("Speed from spin", "spin", straight(4.2 * s, SUM.spin, s, false))]),
    ];
    // The symbols beside the arrows, as on the user's picture: letter, small letters, which arrow, place
    const tip = (rpm) => FROM + rpm / 100 + 0.75, letters = [
      ["ω", "rotate", 0, round(150 * RAD, 0, 3.1)], ["ω", "spin", 1, about(90 * RAD, -0.1, 3.5)],
      ...[1, -1].flatMap((s) => [["v", "rotate", 0, [2.75 * s, ARROW, tip(SUM.case)]], ["v", "spin", 1, [5 * s, ARROW, s * tip(SUM.spin)]]]),
    ];
    const marks = letters.map(([letter, small, which, place]) => ({ letter, small, tone: Object.values(PUSH)[which], which, place, spot: place, hide: false }));
    const pose = (S) => {
      turn(S);
      const { yaw, pitch } = S.camera ?? LOOKS, best = Math.atan2(Math.cos(yaw) * Math.cos(pitch), Math.sin(pitch) - 0.6) / RAD; // towards you, and a little lower
      const spun = swing(X, S.aC + (Math.cos((S.aC - best) * RAD) < 0 ? 180 : 0));
      arrows.forEach((p) => { p.place = spun; p.hide = !TURNS[S.turn][p.which]; });
      marks.forEach((m) => { m.spot = GearKit.applied(spun, m.place); m.hide = !TURNS[S.turn][m.which]; });
    };
    const tie = (S) => { const now = sumOf(S.turn); S.wC = now.case / SLOW; S.wL = now.left / SLOW; };
    const minus = (v, text) => (v < 0 ? "−" : "") + text, speed = (v) => minus(v, Math.abs(v).toFixed(2)), rpm = (v) => minus(v, `${Math.abs(v)} rpm`);
    const says = (S) => {
      const now = sumOf(S.turn);
      return { vRotate: speed(now.vRotate), vSpin: speed(now.vSpin), vLeft: `${speed(now.vLeft)} m/s`, vRight: `${speed(now.vRight)} m/s`, left: rpm(now.left), right: rpm(now.right), case: rpm(now.case), spider: rpm(now.spider) };
    };
    // A close-up: the picture only holds a ball around the middle of the differential, and the ring gear and the shafts run out of it
    const CLOSE = 6.7, points = range(12, (i) => range(7, (k) => { const [x, y] = polar(Math.sin(k * 30 * RAD) * CLOSE, i * 30); return [x, y, Math.cos(k * 30 * RAD) * CLOSE]; })).flat();
    return { state, pose, angles: ["C", "L"], tie, says, model: { look: LOOKS, parts, marks, points, middle: [0, 0, 0], cut: { a: BACK, b: BACK } } };
  };

  /* ---------- With wheels, in a bend ---------- */
  // left and right: how fast each wheel turns, in 100 rpm. The ring gear follows as their average. The flat drawing below the model
  // (balance in js/corner-drawing.js) shows the same two speeds, so both read and change the ones in SPEEDS.
  // TIGHT: in the tightest bend a normal car can make, the middle of the axle runs on a circle of 3.75 m. The wheels are 1.5 m apart,
  // so each differs by 0.75 / 3.75 from the middle.
  const TIGHT = 0.2, CRUISE = 3;
  const SPEEDS = { left: CRUISE, right: CRUISE };
  const sharing = (state) => Object.defineProperties(state, Object.fromEntries(["left", "right"].map((side) => [side, { enumerable: true, get: () => SPEEDS[side], set: (v) => { SPEEDS[side] = v; } }])));
  const wheels = () => {
    const { parts, pose } = build(true), state = sharing({ aC: 0, aL: 0, wC: 0, wL: 0 });
    const bend = (way) => () => ({ left: [CRUISE * (1 + TIGHT * way), 0, 0.2], right: [CRUISE * (1 - TIGHT * way), 0, 0.2] }); // way: 1 to the right, -1 to the left
    const loop = [
      { title: "Straight ahead", time: 4.5, to: bend(0), text: "Both wheels turn equally fast. The spider gears don't spin on their pin. They push both side gears along, as if everything were one solid block." },
      { title: "Right-hand bend", time: 6.5, to: bend(1), text: "The left wheel is on the outside and has farther to go. The spider gears are still carried round, but now they also spin on the pin. The left wheel gains exactly as much speed as the right one loses." },
      { title: "Left-hand bend", time: 6.5, to: bend(-1), text: "Now it is the other way round. The spider gears spin the other way, the right wheel turns faster and the left one slower." },
    ];
    const tie = (S) => { S.wL = S.left * 100 / RPM; S.wC = (S.left + S.right) / 2 * 100 / RPM; };
    const says = (S) => { const now = turnsOf(S.wC, S.wL); return { left: now.left * RPM, right: now.right * RPM, ring: S.wC * RPM, spider: now.spider * RPM }; };
    return Gearboxes.framed({ state, pose, loop, angles: ["C", "L"], tie, says, model: { look: { yaw: 3.42, pitch: 0.55 }, parts, cut: HALF } });
  };

  /* ---------- One wheel on ice ---------- */
  // load: what presses each rear wheel on the ground, in N. grip: the share of it that a tire can push with. full: what each wheel
  // would get at full throttle if it could hold it. The left wheel is on ice.
  const ICE = { load: 3500, grip: { ice: 0.1, road: 0.8 }, full: 2000, roll: 30, spin: 140 };
  const pushes = (gas) => {
    const asked = gas * ICE.full, most = ICE.load * ICE.grip.ice, push = Math.min(asked, most); // an open differential gives both wheels the same
    return { push, most, road: ICE.load * ICE.grip.road, slips: clamp((asked - most) / (ICE.full - most)) };
  };
  // With the limited-slip differential, the plates can pass on up to lock from the faster wheel to the slower one: the push of the springs
  // and a share of the whole push. So the wheel on the road may get that much more than the one on the ice, and no wheel spins before
  // the whole push is most = 2 x the grip of the ice + lock.
  const limited = (gas) => {
    const asked = gas * 2 * ICE.full, ice = ICE.load * ICE.grip.ice, road = ICE.load * ICE.grip.road, most = (2 * ice + LSD.springs) / (1 - LSD.share);
    const total = Math.min(asked, most), left = Math.min(total / 2, ice);
    return { left, right: total - left, total, most, ice, road, lock: LSD.springs + LSD.share * total, press: total / most, slips: spare(asked - most) };
  };
  // What the engine pushes more than the tires can use only spins the wheel on the ice, as fast as with an open differential
  const spare = (push) => clamp(push / (2 * ICE.full - 2 * ICE.load * ICE.grip.ice));
  // The geared one holds the side gears together until one wheel gets bias times the push of the other. ground: "ice", or "air" for a wheel
  // that is lifted off the ground. It has no grip at all, and three times nothing is nothing.
  const geared = (gas, ground) => {
    const asked = gas * 2 * ICE.full, ice = ground === "air" ? 0 : ICE.load * ICE.grip.ice, road = ICE.load * ICE.grip.road, most = ice * (1 + GEARED.bias);
    const total = Math.min(asked, most), left = Math.min(total / 2, ice);
    return { left, right: total - left, total, most, ice, road, slips: spare(asked - most) };
  };
  // The oil passes on nothing until the wheel on the ice spins. Then it spins just fast enough that the spare push and that of the oil add up.
  const oilPush = (rpm) => VISCOUS.at100 * Math.sqrt(rpm / 100); // rpm: between the two wheels
  const viscous = (gas) => {
    const asked = gas * 2 * ICE.full, ice = ICE.load * ICE.grip.ice, road = ICE.load * ICE.grip.road, over = Math.max(0, asked - 2 * ice);
    const a = 2 * ICE.full - 2 * ice, b = oilPush(ICE.spin * RPM), slips = ((Math.sqrt(b * b + 4 * a * over) - b) / 2 / a) ** 2, left = Math.min(asked / 2, ice), oil = oilPush(slips * ICE.spin * RPM);
    return { left, right: left + oil, total: 2 * left + oil, ice, road, oil, slips };
  };
  const SUMS = { clutch: limited, geared, viscous };
  const onIce = (kind) => () => { // no steps: only the throttle slider changes it
    const { parts, add, pose: turn } = build(true, false, kind), sums = SUMS[kind] ?? pushes, state = { aC: 0, aL: 0, wC: ICE.roll, wL: ICE.roll, gas: 0.1, way: 0, press: 0, ground: "ice" };
    const DEEP = -11.07, LONG = 13, grounds = [["Ice", "#cfe6ef", "#9cc6d8", 1], ["Road", "#5d6d74", "#e8eef0", -1]].map(([name, color, mark, s]) => {
      const [a, b] = [s * (WHEEL - 5), s * (WHEEL + 5)].sort((p, q) => p - q);
      const slab = add(name, color, block(a, b, DEEP - 1.3, DEEP, -LONG, LONG));
      const at = s * (WHEEL + 4.1), bar = block(at - 0.35, at + 0.35, DEEP - 0.5, DEEP + GAP, -1, 1);
      return { slab, marks: range(3, () => add(name, mark, bar)) }; // stripes that show how fast the ground goes by
    });
    const pose = (S) => {
      turn(S);
      const STEP = 2 * LONG / 3;
      grounds.forEach(({ slab, marks }, n) => { const gone = !n && S.ground === "air"; slab.hide = gone; marks.forEach((p, i) => { // each stripe is 4 cm long, and grows in and out at the ends
        const mid = LONG + 2 - ((S.way + i * STEP) % (3 * STEP) + 3 * STEP) % (3 * STEP), a = Math.max(-LONG + 0.05, mid - 2), b = Math.min(LONG - 0.05, mid + 2);
        p.hide = gone || b - a < 0.1;
        p.place = then(stretch(1, 1, Math.max(b - a, 0.1) / 2), shift(0, 0, (a + b) / 2));
      }); });
    };
    const tie = (S) => { const { slips, press } = sums(S.gas, S.ground); S.press = press; S.wL = ICE.roll + ICE.spin * slips; S.wC = (S.wL + ICE.roll) / 2; };
    const N = (v) => `${(Math.round(v / 10) * 10).toLocaleString("en-US")} N`;
    const speeds = (S) => ({ left: S.wL * RPM, right: ICE.roll * RPM, ring: S.wC * RPM });
    const saysLimited = (S) => { const now = sums(S.gas, S.ground), open = S.ground === "air" ? 0 : pushes(S.gas).push; return { ...speeds(S), pushL: N(now.left), pushR: N(now.right), total: N(now.total), openTotal: N(2 * open), gripL: now.ice ? now.left / now.ice : 0, gripR: now.right / now.road }; };
    const saysOpen = (S) => { const { push, most, road } = pushes(S.gas); return { ...speeds(S), each: N(push), total: N(2 * push), gripL: push / most, gripR: push / road }; };
    const rig = { state, pose, angles: ["C", "L"], tie, says: kind ? saysLimited : saysOpen, advance: (S, dt) => { S.way += ICE.roll * RAD * 11 * dt; }, model: { look: { yaw: 3.42, pitch: 0.42 }, parts, cut: HALF } };
    return Gearboxes.framed(rig);
  };

  /* ---------- The limited-slip differential, from close by ---------- */
  const lsd = () => {
    const { parts, pose } = build(false, false, "clutch"), state = { aC: 0, aL: 0, wC: 0, wL: 0, gas: 0, press: 0 };
    const tie = (S) => { S.press = S.gas; S.wC = S.wL = 20; };
    return Gearboxes.framed({ state, pose, angles: ["C", "L"], tie, says: () => ({}), model: { look: { yaw: 3.5, pitch: 0.75 }, parts, cut: HALF } });
  };

  // The geared and the viscous one from close by. more: how much faster the left wheel turns than the right one, from 0 to 1
  const close = (kind, look) => () => {
    const { parts, pose } = build(false, false, kind), state = { aC: 0, aL: 0, wC: 20, wL: 20, more: 0 };
    return Gearboxes.framed({
      state, pose, angles: ["C", "L"], tie: (S) => { S.wL = S.wC * (1 + S.more); }, model: { look, parts, cut: HALF },
      says: (S) => ({ left: S.wL * RPM, right: turnsOf(S.wC, S.wL).right * RPM, ring: S.wC * RPM }),
    });
  };

  return { open, wheels, ice: onIce(), iceLimited: onIce("clutch"), iceGeared: onIce("geared"), iceViscous: onIce("viscous"), lsd, geared: close("geared", { yaw: 3.5, pitch: 0.75 }), viscous: close("viscous", { yaw: 2.8, pitch: 0.75 }),
    GEARED, CELL, planetTurns, VISCOUS, oilPush, sums: SUMS, LSD, LSD, packAt, limited, SUM, sumOf, sharing, CRUISE, bevel, turnsOf, pushes, TEETH, FINAL, TIGHT, ICE, SIDE, R };
})();
