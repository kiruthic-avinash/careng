// Shapes for the 3D car on index.html, in centimetres at true size.
// x runs across the car (the driver's side, left, is +), y up from the road, z along it (front is +).
// The outside is one smooth surface, and each panel is an outline laid onto it. The engine comes from js/engine-model.js.
const buildCar = () => {
  const { arc, circle, rounded, rect, teeth, hexagon, extrude, band, lathe, rod, pipe, box, curve, tube, skin, patch, move, lean, tip, spin, mirror, join } = Solid;
  const C = {
    paint: "#f2ae1c", light: "#d3dcde", mid: "#b4c2c6", grey: "#96a6ab", steel: "#7f949c", plastic: "#6b838d", dark: "#4b616b", black: "#34474f", ink: "#1c2a30",
    glass: "#7fb0bd", red: "#d22c2c", iron: "#9c6248", copper: "#d08a4e", blue: "#4f97bd", navy: "#2f6f94", amber: "#f07a1a", cream: "#f6f4ea",
    pink: "#ef7d9d", seat: "#8a6f5c", seatDark: "#6f5747", green: "#5f9b7c",
  };
  const pieces = [];
  // travel: how far the piece moves when taken apart. more: hinge (see below) or clear: true for glass
  const add = (id, color, shape, travel, more = {}) => pieces.push({ id, color, shape, travel, ...more });
  // The same piece on both sides. The shape given is the left one.
  const pair = (id, color, shape, [x, y, z], more = {}) => {
    add(id, color, shape, [x, y, z], more);
    const { hinge } = more;
    add(id, color, mirror(shape), [-x, y, z], hinge ? { ...more, hinge: { ...hinge, pivot: [-hinge.pivot[0], hinge.pivot[1], hinge.pivot[2]], angle: hinge.axis[0] ? hinge.angle : -hinge.angle } } : more);
  };

  /* ---------- The car's outer surface ---------- */
  const table = (points) => { // smooth line through [position, value], positions from high to low
    const line = curve(points.map(([p, v]) => [p, v, 0]), 8);
    return (p) => {
      if (p >= line[0][0]) return line[0][1];
      let lo = 0, hi = line.length - 1;
      if (p <= line[hi][0]) return line[hi][1];
      while (hi - lo > 1) { const m = (lo + hi) >> 1; if (line[m][0] >= p) lo = m; else hi = m; }
      const t = (line[lo][0] - p) / (line[lo][0] - line[hi][0] || 1);
      return line[lo][1] + (line[hi][1] - line[lo][1]) * t;
    };
  };
  // Seen from above: half the outline, from the middle of the nose around the left side to the middle of the tail
  const PLAN = curve([[0, 0, 231], [20, 0, 230.4], [42, 0, 227], [58, 0, 220], [70, 0, 208], [77.5, 0, 192], [82, 0, 170], [85.5, 0, 135], [87, 0, 90], [87.5, 0, 30], [87.5, 0, -40], [87, 0, -100],
    [85.5, 0, -150], [83, 0, -190], [78, 0, -214], [68, 0, -229], [50, 0, -236], [25, 0, -238.6], [0, 0, -239]], 14).map(([x, , z]) => [x, z]);
  const LENGTH = [0];
  PLAN.slice(1).forEach((p, i) => LENGTH.push(LENGTH[i] + Math.hypot(p[0] - PLAN[i][0], p[1] - PLAN[i][1])));
  const END = LENGTH.at(-1);
  const OUT = PLAN.map((_, i) => { // direction pointing out of the car at each point
    if (i === 0) return [0, 1];
    if (i === PLAN.length - 1) return [0, -1];
    const a = PLAN[i - 1], b = PLAN[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l];
  });
  const seek = (test) => { let lo = 0, hi = PLAN.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (test(m)) lo = m; else hi = m; } return lo; };
  const between = (i, t) => LENGTH[i] + (LENGTH[i + 1] - LENGTH[i]) * t;
  // Distance along the outline: for a z on the left side, or for an x on the nose or the tail
  const Z = (z) => { const i = seek((m) => PLAN[m][1] >= z); return between(i, (PLAN[i][1] - z) / (PLAN[i][1] - PLAN[i + 1][1])); };
  const F = (x) => { const i = seek((m) => PLAN[m][1] > 150 && PLAN[m][0] <= x); return between(i, (x - PLAN[i][0]) / (PLAN[i + 1][0] - PLAN[i][0])); };
  const B = (x) => { const i = seek((m) => PLAN[m][1] > -150 || PLAN[m][0] >= x); return between(i, (PLAN[i][0] - x) / (PLAN[i][0] - PLAN[i + 1][0])); };
  const edgeAt = (u) => {
    const i = seek((m) => LENGTH[m] <= u), t = (u - LENGTH[i]) / (LENGTH[i + 1] - LENGTH[i]);
    const mix = (list) => [0, 1].map((k) => list[i][k] + (list[i + 1][k] - list[i][k]) * t);
    return { p: mix(PLAN), n: mix(OUT) };
  };
  // Height of the hood, belt line and trunk lid along the middle. It falls away towards the sides.
  const MIDDLE = table([[232, 65], [222, 69.5], [205, 75], [180, 80.5], [140, 87], [96, 92.5], [40, 96], [-60, 100], [-165, 104], [-205, 104], [-232, 102], [-240, 100]]);
  const top = (x, z) => MIDDLE(z) - 6 * (x / 80) ** 2;
  const WIDEST = table([[232, 46], [205, 47], [160, 56], [110, 60], [-150, 60], [-205, 64], [-239, 64]]); // height where the side sticks out most
  const TUCK = 4;
  const shoulder = (u) => { const { p, n } = edgeAt(u); return top(p[0] - n[0] * TUCK, p[1] - n[1] * TUCK); };
  // The side, nose and tail: u along the outline, y up. u may run past the middle onto the right side.
  const side = (u, y, out = 0) => {
    if (u < 0) { const [x, h, z] = side(-u, y, out); return [-x, h, z]; }
    if (u > END) { const [x, h, z] = side(2 * END - u, y, out); return [-x, h, z]; }
    const { p, n } = edgeAt(u), wide = WIDEST(p[1]), high = shoulder(u);
    const d = out - (y > wide ? TUCK * ((y - wide) / (high - wide)) ** 2 : 7 * ((wide - y) / 38) ** 2);
    return [p[0] + n[0] * d, y, p[1] + n[1] * d];
  };
  const onSide = (outline, out = 0, cell = 5) => patch(outline, cell, (u, y) => side(u, y, out));
  const onTop = (outline, out = 0, cell = 6) => patch(outline, cell, (x, z) => [x, top(x, z) + out, z]);
  const steps = (from, to, n) => Array.from({ length: n + 1 }, (_, i) => from + (to - from) * i / n);
  const along = (from, to, n) => steps(from, to, n).map((u) => [u, shoulder(u)]);          // top edge of the side
  const rim = (from, to, n) => steps(from, to, n).map((u) => { const [x, , z] = side(u, shoulder(u)); return [x, z]; }); // the same edge from above
  const zy = (points) => points.map(([z, y]) => [Z(z), y]);
  const both = (half) => [...half, ...half.map(([x, z]) => [-x, z]).reverse()];

  /* ---------- Windows and roof ---------- */
  const ROOF = table([[22, 134.5], [0, 139.5], [-28, 143.5], [-55, 144.5], [-80, 142], [-97, 138]]);
  const roofAt = (x, z) => ROOF(z) - 5 * (x / 57) ** 2;
  const roofEdge = table([[22, 55], [0, 57], [-40, 58], [-97, 53]]);
  const baseEdge = table([[90, 72], [70, 77], [40, 80], [-60, 81], [-120, 77], [-162, 65]]); // where the side windows meet the belt line
  const glassSide = (z, y, out = 0) => {
    const low = top(baseEdge(z), z), high = roofAt(roofEdge(z), z), t = (y - low) / (high - low);
    return [baseEdge(z) + (roofEdge(z) - baseEdge(z)) * t + 2.4 * Math.sin(Math.PI * Math.max(0, Math.min(1, t))) + out, y, z];
  };
  const onGlass = (outline, out = 0) => patch(outline, 6, (z, y) => glassSide(z, y, out));
  const blend = (a, b, t) => a.map((v, k) => v + (b[k] - v) * t);
  const frontGlass = (a, t) => { // a runs from -1 to 1 across, t from 0 at the hood to 1 at the roof
    const z0 = 95 - 12 * a * a, z1 = 20 - 6 * a * a, p = blend([71 * a, top(71 * a, z0), z0], [55 * a, roofAt(55 * a, z1), z1], t);
    return [p[0], p[1] + 1.6 * Math.sin(Math.PI * t), p[2]];
  };
  const rearGlass = (a, t) => {
    const z0 = -167 + 8 * a * a, z1 = -97 + 5 * a * a, p = blend([64 * a, top(64 * a, z0), z0], [52 * a, roofAt(52 * a, z1), z1], t);
    return [p[0], p[1] + 2.2 * Math.sin(Math.PI * t), p[2]];
  };
  const pane = (at, a0, a1, t0, t1) => skin(steps(t0, t1, 10).map((t) => steps(a0, a1, 14).map((a) => at(a, t))));
  const ribbon = (one, two, n = 10) => skin(steps(0, 1, n).map((t) => [one(t), blend(one(t), two(t), 0.5), two(t)]));

  /* ---------- Hinges ---------- */
  // name is what opens (hood, doors or trunk), angle how far in degrees
  const HOOD = { hinge: { name: "hood", pivot: [0, 90, 97], axis: [1, 0, 0], angle: -58 } };
  const TRUNK = { hinge: { name: "trunk", pivot: [0, 103, -170], axis: [1, 0, 0], angle: 62 } };
  const FRONT_DOOR = { hinge: { name: "doors", pivot: [84, 60, 79], axis: [0, 1, 0], angle: -58 } };
  const REAR_DOOR = { hinge: { name: "doors", pivot: [84, 60, -29], axis: [0, 1, 0], angle: -58 } };

  /* ---------- Body panels ---------- */
  const AXLE = { front: 143, rear: -137, high: 33.5, arch: 38, track: 73 };
  const archOver = (z, from, to) => arc(z, AXLE.high, AXLE.arch, from, to, 18);
  const hoodSide = (z) => 60 + (202 - z) * 0.105, hoodFront = (x) => 216 - 14 * (x / 60) ** 2, hoodBack = (x) => 99 - 12 * (x / 71) ** 2;
  const hoodHalf = [...steps(0, 60, 10).map((x) => [x, hoodFront(x)]), ...steps(196, 90, 12).map((z) => [hoodSide(z), z]), ...steps(70, 0, 10).map((x) => [x, hoodBack(x)])];
  add("hood", C.paint, onTop(both(hoodHalf.slice(1, -1))), [0, 95, 30], HOOD);
  add("hood-liner", C.black, onTop(rounded([[-50, 112], [50, 112], [46, 186], [-46, 186]], 10), -2.4), [0, 78, 26], HOOD);
  add("hood-latch", C.steel, join(box(-5, 5, 64, 68, 203, 206), box(-1.5, 1.5, 68, 71, 204, 205), tube([[5, 66, 204.5], [30, 66, 203], [52, 67, 190], [58, 70, 160], [58, 76, 108]], 0.4, 6)), [0, 60, 60]);

  const strip = [...rim(Z(202), Z(79.2), 24), [77.4, 79.2], [72, 85], ...steps(90, 202, 12).map((z) => [hoodSide(z), z])];
  pair("front-fender", C.paint, join(
    onSide([...along(Z(202), Z(79), 24), ...zy([[82, 70], [83.5, 50], [82, 24]]), ...archOver(AXLE.front, 196, 24).map(([z, y]) => [Z(z), Math.max(24, y)]), ...zy([[190, 57], [202, 62]])]),
    onTop(strip),
  ), [70, 0, 45]);
  // Bumper: the painted skin, then dark openings laid just in front of it
  const mirrorU = (half) => [...half, ...half.map(([u, y]) => [-u, y]).reverse()];
  add("front-bumper", C.paint, join(
    onSide(mirrorU([...steps(0, Z(202), 24).slice(1).map((u) => [u, shoulder(u)]), ...zy([[202, 62], [190, 57]]), ...archOver(AXLE.front, 24, -14).map(([z, y]) => [Z(z), Math.max(24, y)]), ...steps(F(66), 0, 12).slice(0, -1).map((u) => [u, 24])]), 0, 4),
    onTop([...rim(-Z(202), Z(202), 60).map(([x, z]) => [x, z]), ...steps(60, -60, 20).map((x) => [x, hoodFront(x)])]),
  ), [0, 0, 95]);
  const grille = mirrorU([[F(30), 60.5], [F(37), 58], [F(34), 47], [F(28), 43.5]]);
  add("grille", C.ink, onSide(grille, 0.8, 3), [0, 0, 122]);
  add("grille", C.plastic, join([47, 51, 55].map((y) => onSide(mirrorU([[F(33 + (y - 47) / 4), y + 0.7], [F(33 + (y - 47) / 4), y]]), 1.5, 3)), move(pipe("z", 2.8, 4, 0, 1), 0, 52, 231.2)), [0, 0, 122]);
  add("grille", C.ink, onSide(mirrorU([[F(44), 37], [F(38), 27]]), 0.8, 3), [0, 0, 122]);
  const plate = (z, y, way) => join(box(-26, 26, y, y + 11, Math.min(z, z + way), Math.max(z, z + way)));
  add("plate", C.cream, plate(231.2, 31, 1), [0, 0, 135]);
  add("plate", C.cream, plate(-239.6, 72, -1), [0, 0, -150]);

  add("roof", C.paint, join(
    patch(both([...steps(0, 1, 8).map((a) => [55 * a, 20 - 6 * a * a]), ...steps(8, -90, 14).map((z) => [roofEdge(z), z]), ...steps(1, 0, 8).map((a) => [52 * a, -97 + 5 * a * a])].slice(1, -1)), 7, (x, z) => [x, roofAt(x, z), z]),
    [1, -1].map((s) => { const rail = ribbon((t) => { const z = 14 - 106 * t; return [roofEdge(z), roofAt(roofEdge(z), z), z]; }, (t) => { const z = 14 - 106 * t; return glassSide(z, roofAt(roofEdge(z), z) - 4.5); }, 24); return s > 0 ? rail : mirror(rail); }),
  ), [0, 95, 0]);
  const doorFront = (t) => glassSide(77 - 64 * t, 92.5 + 34 * t);
  pair("pillar", C.paint, ribbon((t) => frontGlass(1, t), doorFront), [55, 45, 20]);
  pair("pillar", C.ink, join(onGlass([[-26, 94], [-34.5, 94], [-33.5, 134.6], [-27, 134.6]], 0.3), extrude("z", [[79, 24], [82, 24], [82, 60], [77, 94], [57, 134], [54, 134], [73, 94], [78, 60]], -34, -27)), [40, 28, 0]);
  const windowBack = (t) => glassSide(-133 + 45 * t, top(baseEdge(-133), -133) + 1 + 33 * t);
  pair("pillar", C.paint, ribbon((t) => rearGlass(1, t), windowBack, 12), [50, 50, -32]);

  const doorBack = [[-119, 88], [-116, 76], [-107, 62], [-97, 50], [-92.5, 38], [-92, 24]];
  pair("quarter-panel", C.paint, join(
    onSide([...along(Z(-119.4), B(54), 40), [B(54), 72], ...zy([[-202, 77], [-185, 60]]), ...archOver(AXLE.rear, 162, -16).map(([z, y]) => [Z(z), Math.max(24, y)]), ...zy([...doorBack].reverse())]),
    onTop([...rim(Z(-119.4), B(54), 36), [53, -231], [60, -222], [61.5, -200], [61.5, -160.6], [65.4, -160], [baseEdge(-140), -140], [baseEdge(-120), -119.4]]),
  ), [70, 0, -45]);
  const lidTop = both([[61, -160.4], [61, -200], [59.5, -222], [53, -231], ...rim(B(53), END, 8).slice(1, -1)]), lidBack = steps(-1, 1, 14).map((a) => [64 * a * 0.95, -168 + 8 * a * a]);
  add("trunk-lid", C.paint, join(
    onTop([...lidTop.filter(([, z]) => z < -161), ...lidBack]),
    onSide([...along(B(53), 2 * END - B(53), 24), [2 * END - B(53), 67], [B(53), 67]]),
  ), [0, 80, -55], TRUNK);
  add("rear-bumper", C.paint, onSide([[B(54), 71], ...steps(B(53), 2 * END - B(53), 16).map((u) => [u, 66]), ...[[2 * END - B(54), 71]], ...zy([[-202, 76], [-185, 59], ...archOver(AXLE.rear, 162, 196).map(([z, y]) => [z, Math.max(24, y)])]).map(([u, y]) => [2 * END - u, y]),
    ...steps(2 * END - B(70), B(70), 20).map((u) => [u, 24]), ...zy([...archOver(AXLE.rear, 162, 196).map(([z, y]) => [z, Math.max(24, y)]).reverse(), [-185, 59], [-202, 76]])], 0, 4), [0, 0, -95]);
  add("rear-bumper", C.ink, onSide([[B(56), 37], [2 * END - B(56), 37], [2 * END - B(48), 27], [B(48), 27]], 0.8, 4), [0, 0, -95]);
  pair("sill", C.ink, join(onSide(zy([[104, 24], [-98, 24], [-98, 17.5], [104, 17.5]]), -0.5), box(66, 78, 16, 23, -98, 104, 1)), [48, -22, 0]);
  add("fuel-door", C.paint, onSide(rounded(zy([[-160, 86], [-175, 86], [-175, 72], [-160, 72]]), 3), 0.7), [92, 6, -50]);

  // Structure underneath
  const tunnel = [[-72, 22], [-72, 25], [-11, 25], [-8, 36], [8, 36], [11, 25], [72, 25], [72, 22], [13, 22], [10, 33], [-10, 33], [-13, 22]];
  add("floor", C.grey, join(extrude("z", tunnel, -100, 96), box(-60, 60, 25, 40, -104, -100), [-46, 40].flatMap((x) => [box(x, x + 6, 19, 22, -96, 92)])), [0, -40, 0]);
  add("firewall", C.grey, join(box(-70, 70, 25, 86, 96, 97.5), box(-70, 70, 60, 61.5, 97.5, 100), box(-70, 70, 86, 87.5, 84, 97.5)), [0, 20, 14]);
  add("cowl", C.ink, onTop([...steps(-1, 1, 14).map((a) => [71 * a, hoodBack(71 * a) - 0.6]), ...steps(1, -1, 14).map((a) => [71 * a, 95.2 - 12 * a * a])], -0.4), [0, 60, 12]);
  pair("front-rail", C.steel, join(box(41, 49, 38, 48, 97, 212, 1), box(39, 51, 36, 50, 212, 214)), [24, -8, 24]);
  add("crash-beam", C.steel, extrude("y", both([[60, 209], [40, 217], [0, 220]]).concat(both([[60, 205], [40, 213], [0, 216]]).reverse()), 40, 50), [0, 0, 72]);
  add("crash-beam", C.steel, join(extrude("y", both([[62, -218], [40, -226], [0, -229]]).concat(both([[62, -214], [40, -222], [0, -225]]).reverse()), 42, 52), box(-46, -40, 42, 52, -222, -205), box(40, 46, 42, 52, -222, -205)), [0, 0, -72]);
  const well = AXLE.rear - 57;
  add("trunk-floor", C.grey, join(
    extrude("y", rounded([[-68, -224], [68, -224], [68, -200], [50, -178], [50, -106], [-50, -106], [-50, -178], [-68, -200]], 3), 44, 46, [circle(29, 40, 0, well)]),
    move(pipe("y", 29, 30, 26, 45, 40), 0, 0, well), move(rod("y", 30, 25, 26, 40), 0, 0, well),
  ), [0, -18, -24]);
  const liner = (z) => skin([58, 66, 74, 86].map((x) => arc(z, AXLE.high, AXLE.arch - 0.4, -12, 192, 26).map(([w, y]) => [Math.min(x, side(Z(w), y)[0] - 0.4), y, w])));
  for (const z of [AXLE.front, AXLE.rear]) pair("wheel-liner", C.black, liner(z), [26, 34, z > 0 ? 26 : -26]);

  /* ---------- Doors and windows ---------- */
  const belt = (from, to) => ribbon((t) => { const z = from + (to - from) * t; return side(Z(z), shoulder(Z(z))); }, (t) => { const z = from + (to - from) * t, x = baseEdge(z); return [x, top(x, z), z]; }, 16);
  const DOOR = [78, 0, 0], BACK = [78, 0, -26];
  pair("front-door", C.paint, join(onSide([...along(Z(78.4), Z(-28), 24), ...zy([[-28, 24], [81.4, 24], [83, 50], [81.4, 70]])]), belt(78.4, -28)), DOOR, FRONT_DOOR);
  pair("rear-door", C.paint, join(onSide([...along(Z(-29), Z(-118.6), 22), ...zy([[-118.4, 88], [-115.4, 76], [-106.4, 62], [-96.4, 50], [-91.9, 38], [-91.4, 24], [-29, 24]])]), belt(-29, -118.6)), BACK, REAR_DOOR);
  const handle = (z) => { const [x, y] = side(Z(z), 79); return join(box(x + 0.6, x + 2.6, y, y + 2.6, z - 9, z + 9, 0.8), box(x - 1, x + 1, y + 0.4, y + 2.2, z - 8, z - 5), box(x - 1, x + 1, y + 0.4, y + 2.2, z + 5, z + 8)); };
  pair("door-handle", C.ink, handle(-15), [96, 0, 0], FRONT_DOOR);
  pair("door-handle", C.ink, handle(-104), [96, 0, -26], REAR_DOOR);
  const card = (from, to, slope) => patch([[from, 30], [from, 88], [to, 90], [to + slope, slope ? 58 : 30], [to + slope, 30]], 8, (z, y) => { const [x] = side(Z(z), y); return [x - 9, y, z]; });
  const rest = (from, to) => { const x = side(Z((from + to) / 2), 64)[0]; return join(box(x - 15, x - 8, 62, 66, to, from, 1.5), box(x - 12, x - 8, 34, 44, to, from, 1)); };
  pair("door-card", C.seatDark, join(card(72, -25, 0), rest(48, -12)), [44, 0, 0], FRONT_DOOR);
  pair("door-card", C.seatDark, join(card(-32, -112, 22), rest(-42, -86)), [44, 0, -26], REAR_DOOR);
  const inner = (z, y) => side(Z(z), y)[0];
  pair("impact-bar", C.steel, tube([[inner(76, 48) - 4, 48, 76], [inner(24, 44) - 3.6, 44, 24], [inner(-25, 40) - 4, 40, -25]], 1.7, 12), [62, 0, 0], FRONT_DOOR);
  pair("impact-bar", C.steel, tube([[inner(-32, 48) - 4, 48, -32], [inner(-60, 45) - 3.6, 45, -60], [inner(-90, 42) - 4, 42, -90]], 1.7, 12), [62, 0, -26], REAR_DOOR);
  const lift = (z) => { const x = inner(z, 60) - 6.4; return join(box(x - 0.5, x + 0.5, 42, 86, z - 1.5, z + 1.5), box(x - 0.8, x + 0.8, 70, 73, z - 11, z + 11), move(rod("x", 4, -1.6, 1.4, 20), x, 52, z - 7), box(x - 1, x + 1, 50, 54, z - 7, z), box(x - 1.4, x + 1.2, 49, 55, z - 19, z - 10, 1)); };
  pair("window-lift", C.navy, lift(28), [53, 0, 0], FRONT_DOOR);
  pair("window-lift", C.navy, lift(-64), [53, 0, -26], REAR_DOOR);
  const latch = (z, y) => { const x = inner(z, y) - 5; return join(box(x - 2.5, x + 2, y, y + 9, z, z + 6, 0.6), box(x - 1, x + 1.4, y + 3, y + 6, z - 1.6, z)); };
  pair("door-latch", C.copper, latch(-26, 62), [62, 10, 0], FRONT_DOOR);
  pair("door-latch", C.copper, latch(-108, 70), [62, 10, -26], REAR_DOOR);
  const hinges = (z) => [40, 70].map((y) => { const x = inner(z, y) - 4; return join(move(rod("y", 1, y, y + 6, 12), x, 0, z), box(x - 2.5, x + 0.4, y + 0.6, y + 5.4, z - 4.5, z)); });
  pair("door-hinge", C.steel, join(hinges(80)), [54, 0, 14]);
  pair("door-hinge", C.steel, join(hinges(-28)), [54, 0, -12]);

  const CLEAR = { clear: true };
  add("windshield", C.glass, pane(frontGlass, -1, 1, 0, 1), [0, 66, 58], CLEAR);
  add("rear-glass", C.glass, pane(rearGlass, -1, 1, 0, 1), [0, 66, -58], CLEAR);
  add("rear-glass", C.copper, join(steps(0.18, 0.8, 8).map((t) => tube(steps(-0.85, 0.85, 12).map((a) => { const p = rearGlass(a, t); return [p[0], p[1] - 0.9, p[2] + 0.5]; }), 0.14, 4))), [0, 66, -58]);
  const topOfGlass = (z) => roofAt(roofEdge(z), z) - 4.5, lowOfGlass = (z) => top(baseEdge(z), z);
  const paneSide = (from, to) => skin(steps(from, to, 14).map((z) => { const cap = z > 13 ? Math.min(topOfGlass(z), 92.5 + 34 * (77 - z) / 64) : topOfGlass(z), low = lowOfGlass(z); return steps(0, 1, 7).map((t) => glassSide(z, low + (Math.max(cap, low) - low) * t)); }));
  const backCap = (z) => Math.min(topOfGlass(z), top(baseEdge(-133), -133) + 1 + 33 * (z + 133) / 45);
  const paneBack = (from, to) => skin(steps(from, to, 14).map((z) => { const low = lowOfGlass(z), cap = Math.max(low, backCap(z)); return steps(0, 1, 7).map((t) => glassSide(z, low + (cap - low) * t)); }));
  pair("front-window", C.glass, paneSide(77, -27), [62, 34, 0], { ...CLEAR, ...FRONT_DOOR });
  pair("rear-window", C.glass, paneBack(-34, -113), [62, 34, -26], { ...CLEAR, ...REAR_DOOR });
  pair("quarter-glass", C.glass, paneBack(-114.5, -132), [62, 34, -46], CLEAR);
  const [mx, my] = glassSide(66, 97);
  pair("side-mirror", C.paint, move(join(tube(curve([[0, 1, 0], [5, 3, -1], [9, 6, -2]]), 1.6, 10), move(extrude("x", rounded([[-5, -6.5], [4.5, -5], [5.5, 4], [-5, 7]], 3), 0, 19), 7, 9, -2)), mx - 1, my, 66), [88, 24, 16], FRONT_DOOR);
  pair("side-mirror", C.light, move(extrude("z", rounded([[8.5, 4], [24.5, 4.4], [24.5, 13.6], [8.5, 14.2]], 2), -7.4, -7), mx - 1, my, 66), [88, 24, 16], FRONT_DOOR);
  const wiper = (a0, a1) => {
    const on = (a, t) => { const p = frontGlass(a, t); return [p[0], p[1] + 1.2, p[2] + 0.8]; };
    return join(tube([on(a0, -0.05), on((a0 + a1) / 2, 0.1), on((a0 * 0.4 + a1 * 0.6), 0.13)], 0.7, 8), tube(steps(0, 1, 6).map((k) => on(a0 + (a1 - a0) * (0.1 + k * 1.05), 0.055 + 0.12 * k)), 0.5, 6));
  };
  add("wiper", C.ink, join(wiper(0.72, -0.02), wiper(-0.1, -0.84)), [0, 74, 66]);
  add("wiper-motor", C.steel, join(move(join(rod("z", 4, 0, 10, 24), box(-5, 5, -4, 6, 9, 12, 1)), 22, 78, 87), tube([[-8, 85.5, 92], [22, 85.5, 95], [50, 85, 88]], 0.8, 8)), [0, 50, 22]);

  /* ---------- Engine bay ---------- */
  // The engine sits sideways: its belt end points to the driver's side, its exhaust side forwards
  const CRANKSHAFT = [10, 35.5, 153];
  const seat = (shape) => { const s = spin(shape, 90); return move(s, ...CRANKSHAFT); };
  const OUTSIDE = new Set(["block", "head", "cam-cover", "breather", "timing-cover", "fuel-rail", "crank-pulley", "belt-tensioner", "drain-plug", "oil-sensor", "knock-sensor", "vvt-solenoid", "cam-sensor", "oxygen-sensor", "temp-sensor"]);
  const ENGINE = [0, 74, 60];
  for (const { id, color, shape, travel } of buildEngine()) {
    if (!OUTSIDE.has(id) && !CAR_ENGINE_PARTS.includes(id)) continue;
    const own = !OUTSIDE.has(id), k = own ? 0.75 : 0;
    add(own ? id : "engine", color, seat(shape), [ENGINE[0] + travel[2] * k, ENGINE[1] + travel[1] * k, ENGINE[2] - travel[0] * k]);
  }
  const GEARS = [-46, 62, 50], [, cy, cz] = CRANKSHAFT, DIFF = [-26, 33.5, 143];
  add("transmission", C.light, join(
    move(lathe("x", [[0, -15.5], [17, -15.5], [17, -18], [14.5, -26], [12, -30], [12, -50], [10, -53], [0, -53]], 36), 0, cy, cz),
    move(lathe("x", [[0, -17], [11.5, -17], [12.5, -20], [12.5, -31], [9, -35], [0, -35]], 32), 0, DIFF[1], DIFF[2] - 6),
    steps(-32, -48, 4).map((x) => move(pipe("x", 11.8, 12.8, x - 0.5, x + 0.5, 32), 0, cy, cz)),
    box(-46, -34, cy + 10, cy + 15, cz - 6, cz + 6, 1.5),
  ), GEARS);
  add("engine-mount", C.black, join(
    move(join(rod("y", 4, 50, 55, 20), box(-6, 6, 48.5, 50, -5, 5), box(-9, 3, 55, 57, -3, 3)), 45, 0, 153),
    move(join(rod("y", 4, 50, 55, 20), box(-6, 6, 48.5, 50, -5, 5), box(-3, 6, 55, 57, -3, 3)), -47, 0, 153),
    move(join(rod("x", 3.4, -3, 3, 20), box(-2, 2, -1.5, 1.5, 0, 14)), -8, 24, 116),
  ), [0, 26, 44]);

  const fins = (x0, x1, y0, y1, z0, z1, n) => join(steps(y0, y1, n).map((y) => box(x0, x1, y, y + 0.5, z0, z1)));
  add("radiator", C.light, join(fins(-33, 33, 29, 63, 199.5, 203.5, 20), steps(-33, 32, 22).map((x) => box(x, x + 0.5, 29, 63.5, 200.5, 202.5))), [0, 34, 92]);
  add("radiator", C.black, join(box(-39, -33, 28, 65, 198.5, 204.5, 1), box(33, 39, 28, 65, 198.5, 204.5, 1), move(rod("y", 2, 65, 67, 18), -36, 0, 201.5)), [0, 34, 92]);
  add("condenser", C.grey, join(fins(-32, 32, 32, 62, 206, 207.4, 16), box(-34, -32, 31, 63, 205.6, 207.8), box(32, 34, 31, 63, 205.6, 207.8)), [0, 34, 108]);
  const fan = (x) => move(join(pipe("z", 14.6, 15.6, 193.5, 198, 36), rod("z", 3.6, 193, 197, 20), Array.from({ length: 7 }, (_, i) => lean(tip(box(3, 14, -1.9, 1.9, -0.25, 0.25), 25), i * 360 / 7)).map((b) => move(b, 0, 0, 195.6)), [0, 120, 240].map((a) => lean(box(0, 15, -0.6, 0.6, 193, 193.8), a + 30))), x, 46, 0);
  add("cooling-fan", C.ink, join(fan(-16.5), fan(16.5)), [0, 34, 76]);
  const hose = (id, color, points, r, travel) => add(id, color, tube(curve(points), r, 14), travel);
  hose("radiator-hose", C.ink, [[-15, 65, 160.5], [-22, 66.5, 163], [-30, 66, 178], [-36, 61, 191], [-36, 59.5, 199]], 2.1, [-14, 60, 72]);
  hose("radiator-hose", C.ink, [[36, 33, 199], [37, 32, 190], [42, 38, 176], [44, 48, 164], [40, 53, 158]], 2.1, [32, 8, 72]);
  add("intercooler", C.light, join(fins(-30, 30, 27, 40, 210, 214, 9), steps(-29.5, 29, 24).map((x) => box(x, x + 0.5, 27, 40.4, 211, 213))), [0, 12, 124]);
  add("intercooler", C.grey, join(box(-35, -30, 26, 41, 209.5, 214.5, 1.2), box(30, 35, 26, 41, 209.5, 214.5, 1.2)), [0, 12, 124]);
  hose("charge-pipe", C.steel, [[15.5, 51, 166.5], [15, 56, 176], [0, 57, 188], [-24, 50, 191], [-41, 40, 197], [-41, 34, 208], [-34, 33.5, 212]], 2.5, [-22, 34, 90]);
  hose("charge-pipe", C.steel, [[34, 33.5, 212], [43, 34, 208], [51, 42, 196], [52, 48, 178], [50.5, 54, 150], [48.5, 64, 136], [42, 68.5, 133.5], [33.5, 68.5, 133.5]], 2.5, [40, 34, 80]);
  add("air-filter", C.black, join(box(41, 64, 60, 67, 170, 191, 2.5), box(48, 56, 61, 66, 191, 203, 1)), [44, 70, 62]);
  add("air-filter", C.dark, join(box(40.4, 64.6, 67.4, 73, 169.4, 191.6, 2.5), steps(174, 187, 4).map((z) => box(45, 60, 73, 73.7, z - 0.8, z + 0.8))), [44, 80, 62]);
  add("air-filter", C.amber, box(42, 63, 66.4, 68, 171, 190, 1.5), [44, 75, 62]);
  hose("intake-hose", C.ink, [[41, 63.5, 180], [35, 63.5, 180.5], [28, 58, 176.5], [23, 49, 171], [18.6, 46.1, 169]], 2.9, [26, 66, 70]);
  add("battery", C.navy, box(-46, -22, 52, 68, 105, 122, 0.8), [-34, 92, 16]);
  add("battery", C.ink, join(box(-46.4, -21.6, 68, 71, 104.6, 122.4, 0.8), box(-48, -20, 49.5, 52, 103.5, 123.5, 1)), [-34, 92, 16]);
  add("battery", C.red, move(rod("y", 1.4, 71, 73, 16), -42, 0, 118), [-34, 92, 16]);
  add("battery", C.light, move(rod("y", 1.4, 71, 73, 16), -26, 0, 118), [-34, 92, 16]);
  add("fuse-box", C.black, join(box(-66, -50, 68, 76, 105, 126, 1), box(-66.5, -49.5, 76, 80, 104.5, 126.5, 1.4)), [-58, 84, 14]);
  add("fuse-box", C.amber, join(steps(109, 123, 4).map((z) => box(-63, -53, 80, 80.6, z - 1, z + 1))), [-58, 84, 14]);
  add("ecu", C.light, join(box(-14, 10, 66, 80, 98.4, 101.4, 0.6), steps(-11, 6, 5).map((x) => box(x, x + 1, 67, 79, 101.4, 102.4)), box(-10, 6, 62, 66, 98.8, 101)), [-6, 84, 6]);
  add("coolant-tank", C.cream, join(box(50, 65, 72, 81, 105, 124, 3), move(rod("y", 2.6, 81, 82, 20), 58, 0, 115)), [54, 84, 12]);
  add("coolant-tank", C.pink, box(49.7, 65.3, 66.5, 75, 104.7, 124.3, 3), [54, 84, 12]);
  add("coolant-tank", C.ink, move(rod("y", 3, 82, 84.4, 20), 58, 0, 115), [54, 84, 12]);
  add("washer-tank", C.cream, box(-67, -54, 54, 66, 180, 200, 3), [-56, 66, 50]);
  add("washer-tank", C.blue, join(box(-67.3, -53.7, 45, 58, 179.7, 200.3, 3), move(rod("y", 3, 66, 69, 20), -60, 0, 187)), [-56, 66, 50]);
  const PEDAL = [35, 72];
  add("brake-booster", C.ink, move(lathe("z", [[0, 98], [11, 98], [12, 99.5], [12, 104], [10.6, 107], [4, 109.5], [0, 109.5]], 40), ...PEDAL, 0), [22, 84, 6]);
  add("master-cylinder", C.light, join(move(rod("z", 2.4, 109.5, 124, 20), ...PEDAL, 0), box(33, 37, 74, 76, 112, 122)), [22, 84, 28]);
  add("master-cylinder", C.cream, box(30, 40, 76, 81.5, 110.5, 123.5, 1.6), [22, 84, 28]);
  add("master-cylinder", C.amber, move(rod("y", 2.4, 81.5, 83.2, 20), 35, 0, 119), [22, 84, 28]);
  add("abs", C.light, join(box(-49, -38, 52, 60, 172, 182, 0.6), move(rod("x", 3, -38, -31, 20), 0, 56, 177), steps(-47, -40, 3).map((x) => move(rod("y", 0.7, 60, 62.4, 10), x, 0, 175))), [-36, 66, 60]);
  add("abs", C.ink, box(-54, -49, 51, 61, 171, 183, 0.6), [-36, 66, 60]);
  pair("strut-tower", C.grey, join(move(lathe("y", [[4, 80], [8, 80], [11.5, 77], [12.6, 68]], 32), 56, 0, 141), move(pipe("y", 3, 8, 79.6, 80.6, 28), 56, 0, 141), box(44, 46, 46, 72, 122, 162, 0.8), box(46, 58, 68, 69.5, 124, 160)), [40, 48, 0]);

  /* ---------- Wheels and brakes ---------- */
  const at = (shape, z) => move(shape, AXLE.track, AXLE.high, z);
  const tireShape = lathe("x", [[23.6, -9], [27, -10.4], [31, -10.6], [33, -9.4], [33.5, -7], [33.5, -3.4], [32.8, -3.2], [32.8, -2.4], [33.5, -2.2], [33.5, 2.2], [32.8, 2.4], [32.8, 3.2], [33.5, 3.4], [33.5, 7], [33, 9.4], [31, 10.6], [27, 10.4], [23.6, 9]], 56);
  const spoke = extrude("x", [[-3.6, 5], [-2.6, 22], [2.6, 22], [3.6, 5]], 5, 7.6);
  const wheelShape = join(
    lathe("x", [[21, -9], [23.6, -9.6], [23.6, -8.6], [21.4, -7], [21.4, 6], [23.6, 8.6], [23.6, 9.6], [22, 9], [20.6, 7.6], [20.6, -7]], 48, true),
    Array.from({ length: 5 }, (_, i) => tip(spoke, i * 72)), lathe("x", [[0, 3.6], [7.4, 3.6], [7.4, 7.4], [3.4, 8.4], [0, 8.4]], 30),
  );
  const nuts = join(Array.from({ length: 5 }, (_, i) => tip(move(join(extrude("x", hexagon(0.95), 7.4, 9.2), rod("x", 0.6, 9.2, 9.8, 10)), 0, 5.4, 0), i * 72 + 36)));
  for (const z of [AXLE.front, AXLE.rear]) {
    const w = z > 0 ? 14 : -14, front = z > 0, r = front ? 14.5 : 13.5;
    pair("tire", C.ink, at(tireShape, z), [118, 0, w]);
    pair("wheel", C.light, at(wheelShape, z), [150, 0, w]);
    pair("lug-nut", C.steel, at(nuts, z), [172, 0, w]);
    pair("tire-valve", C.copper, at(tip(move(rod("x", 0.45, 7.4, 10.6, 10), 0, 20, 0), 20), z), [168, 0, w]);
    pair("brake-disc", C.mid, at(join(pipe("x", 7.6, r, -1.6, -0.6, 44), pipe("x", 7.6, r, 0.2, 1.2, 44), pipe("x", 7.6, 9, -0.6, 0.2, 30), lathe("x", [[3, 3.4], [7.4, 3.4], [7.6, 3], [7.6, -0.6]], 30)), z), [92, 0, w]);
    const clamp = (r0, r1, x0, x1, a0, a1) => band("x", arc(0, 0, r1, a0, a1, 10), arc(0, 0, r0, a0, a1, 10), x0, x1, false), way = front ? 180 : 0;
    pair("caliper", C.red, at(join(clamp(9, r + 1, -5.4, -3, way - 26, way + 26), clamp(9, r + 1, 2.4, 3.4, way - 26, way + 26), clamp(r + 0.4, r + 1.8, -5.4, 3.4, way - 26, way + 26), move(rod("x", 2.4, -7.4, -5.4, 18), 0, 0, (front ? -1 : 1) * (r - 2.6))), z), [92, 26, front ? -8 : 8]);
    pair("brake-pad", C.copper, at(join(clamp(9.4, r - 0.2, -2.9, -1.7, way - 20, way + 20), clamp(9.4, r - 0.2, 1.3, 2.3, way - 20, way + 20)), z), [92, 48, front ? -8 : 8]);
    pair("hub", C.steel, at(join(rod("x", 6.8, 2, 3.4, 30), rod("x", 3.4, -8, 3.6, 24), pipe("x", 3.4, 5, -6.6, -3, 24)), z), [70, 0, w]);
    pair("speed-sensor", C.blue, at(join(move(rod("x", 0.8, -10, -5.4, 12), 0, 4.6, 3.4), tube(curve([[-10, 4.6, 3.4], [-13, 6, 4], [-15, 12, 4], [-15.5, 19, 2]]), 0.4, 8)), z), [62, 24, w]);
  }
  add("spare-wheel", C.ink, move(lathe("y", [[20, 28], [26, 27.4], [28, 30], [28, 36], [26, 38.6], [20, 38]], 44), 0, 0, well), [0, 26, -36]);
  add("spare-wheel", C.amber, move(join(lathe("y", [[20, 28], [20.6, 32], [16, 35], [5, 35], [4, 34], [0, 34]], 36), pipe("y", 19.4, 20.2, 28, 38, 44)), 0, 0, well), [0, 26, -36]);

  /* ---------- Suspension and steering ---------- */
  const coil = (r, y0, y1, turns) => Array.from({ length: turns * 14 + 1 }, (_, i) => { const a = i / 14 * 2 * Math.PI; return [r * Math.cos(a), y0 + (y1 - y0) * i / (turns * 14), r * Math.sin(a)]; });
  const FRONT = AXLE.front, REAR = AXLE.rear, H = AXLE.high;
  const leg = (shape) => move(lean(shape, 3), 59, 0, FRONT - 2); // leans in towards the top
  pair("strut", C.ink, leg(join(rod("y", 2.8, 34, 56, 24), rod("y", 1.2, 56, 76, 14), lathe("y", [[0, 52], [7.2, 53.6], [7.6, 55], [0, 54]], 30))), [46, 22, 0]);
  pair("strut", C.light, leg(join(rod("y", 7.6, 74.4, 76.4, 28), rod("y", 0.9, 76.4, 80, 12))), [46, 40, 0]);
  pair("spring", C.blue, leg(tube(coil(6, 55, 74.4, 5), 0.75, 8)), [46, 64, 0]);
  pair("knuckle", C.mid, join(box(62, 67, 22, 46, FRONT - 4, FRONT + 4, 1.4), box(56, 64, 40, 45, FRONT - 3, FRONT + 3, 1), box(60, 65, 28, 32, FRONT - 15, FRONT - 3, 1)), [58, 0, 0]);
  pair("control-arm", C.steel, join(extrude("y", rounded([[29, FRONT - 20], [34, FRONT - 21], [66, FRONT - 3], [67, FRONT + 3], [62, FRONT + 4], [36, FRONT + 9], [29, FRONT + 8]], 2.5), 18.6, 21, [circle(4, 18, 41, FRONT - 5)]), move(pipe("z", 1, 2.6, -3, 3, 18), 30, 19.8, FRONT - 19), move(pipe("z", 1, 2.6, -3, 3, 18), 30, 19.8, FRONT + 7)), [48, -26, 0]);
  pair("ball-joint", C.copper, move(join(rod("y", 2.4, 18, 21.6, 18), rod("y", 1, 21.6, 26, 12)), 64.4, 0, FRONT), [58, -14, 0]);
  add("subframe", C.dark, join(box(-34, 34, 19, 24, FRONT - 27, FRONT - 16, 1.5), box(-34, 34, 17, 21, 190, 197, 1.5), [-1, 1].map((s) => tube([[s * 31, 20, FRONT - 18], [s * 37, 19.5, FRONT + 14], [s * 36, 19, 192]], 2.6, 10))), [0, -48, 10]);
  add("anti-roll-bar", C.green, join(tube(curve([[-54, 30, FRONT + 5], [-46, 25, FRONT - 6], [-38, 25.6, FRONT - 24], [0, 26, FRONT - 28], [38, 25.6, FRONT - 24], [46, 25, FRONT - 6], [54, 30, FRONT + 5]]), 1.1, 10), [-1, 1].map((s) => tube([[s * 54, 30, FRONT + 5], [s * 55.4, 46, FRONT + 3]], 0.7, 8))), [0, -26, -22]);
  const RACK = [31, FRONT - 21];
  add("steering-rack", C.light, join(move(rod("x", 2.3, -30, 30, 20), 0, ...RACK), move(rod("x", 3.6, -20, -6, 24), 0, RACK[0] - 1, RACK[1] - 4), move(tip(rod("y", 2.4, -3, 6, 18), -30), 27, ...RACK)), [0, -8, -44]);
  pair("tie-rod", C.steel, join(tube([[30, RACK[0], RACK[1]], [46, 30.6, RACK[1] + 2], [61, 30, FRONT - 13]], 0.95, 10), move(lathe("x", [[2.4, 30], [2.9, 32], [2.2, 33.5], [2.8, 35], [1.8, 36.5], [2.2, 38], [1.2, 40]], 18), 0, ...RACK), move(rod("y", 1.7, -1.6, 2, 14), 62, 30, FRONT - 13)), [36, -8, -34]);
  const WHEEL = [36, 84, 44];
  add("steering-column", C.steel, join(tube([[27, RACK[0] + 6, RACK[1] - 3], [32, 48, 100]], 1.2, 12), tube([[32, 48, 100], [36, 71, 72], [WHEEL[0], WHEEL[1] - 1.4, WHEEL[2] + 3]], 1.6, 12), move(rod("x", 2.2, -2, 2, 14), 32, 48, 100)), [0, 0, -20]);
  const pivot = REAR + 38;
  add("rear-axle", C.dark, join(
    [-1, 1].map((s) => join(tube([[s * 54, 31, pivot], [s * 56, 28, pivot - 20], [s * 62, 31, REAR]], 3, 12), move(pipe("x", 1.2, 3.6, -3.4, 3.4, 20), s * 54, 31, pivot), box(s * 50 - 7, s * 50 + 7, 25, 27.6, REAR - 12, REAR + 4, 2), box(s * 64 - 3, s * 64 + 3, 28, 39, REAR - 5, REAR + 5, 1))),
    extrude("x", [[pivot - 15, 25], [pivot - 13, 25], [pivot - 13, 34], [pivot - 24, 34], [pivot - 24, 32], [pivot - 15, 32]], -55, 55),
  ), [0, -40, -20]);
  pair("spring", C.blue, move(tube(coil(5.6, 28.4, 46, 5), 0.75, 8), 50, 0, REAR - 4), [30, 14, -10]);
  pair("rear-damper", C.ink, move(tip(join(rod("y", 2.5, 27, 48, 22), rod("y", 1, 48, 68, 12), rod("y", 2.4, 67, 69, 18)), -4), 60, 2, REAR - 11), [50, 14, -26]);

  /* ---------- Drive, fuel, exhaust ---------- */
  const boot = (x0, x1) => { const n = 9; return lathe("x", steps(0, 1, n).map((t, i) => [2 + 2.7 * t + (i % 2 ? 0.7 : 0), x0 + (x1 - x0) * t]), 24); };
  const shaft = (inner, sign) => {
    const run = (shape) => move(shape, 0, H, FRONT - 0.5), s = sign;
    add("driveshaft", C.steel, run(rod("x", 1.4, Math.min(s * inner, s * 62), Math.max(s * inner, s * 62), 18)), [s * 26, -22, 16]);
    add("cv-joint", C.ink, run(join(boot(s * (inner + 13), s * (inner + 4)), boot(s * 46, s * 55))), [s * 44, -22, 16]);
    add("cv-joint", C.steel, run(join(rod("x", 4.4, Math.min(s * inner, s * (inner + 4)), Math.max(s * inner, s * (inner + 4)), 24), rod("x", 4.7, Math.min(s * 55, s * 61), Math.max(s * 55, s * 61), 24))), [s * 44, -22, 16]);
  };
  shaft(18, 1); shaft(33, -1);
  add("shift-cable", C.navy, join(tube(curve([[-40, 51.5, cz], [-36, 58, 138], [-24, 50, 112], [-8, 42, 97], [-3, 40, 70], [-2, 43, 36]]), 0.7, 8), tube(curve([[-36, 51.5, cz + 3], [-31, 60, 138], [-20, 51, 112], [-4, 42, 97], [0, 40, 70], [2, 43, 36]]), 0.7, 8)), [-10, 40, -12]);

  const PIPE = 19;
  add("front-pipe", C.iron, join(tube(curve([[-0.8, 36.5, 169], [-0.8, 27, 170], [-1, 17.6, 164], [-1, 15.8, 150], [-1, 16.4, 126]]), 2.3, 16), move(lathe("z", steps(0, 1, 12).map((t, i) => [2.5 + (i % 2 ? 0.8 : 0), 126 - 12 * t]), 22), -1, 16.4, 0), tube([[-1, 16.4, 114], [-1, PIPE, 100]], 2.3, 16)), [0, -58, 20]);
  add("catalytic-converter", C.mid, move(lathe("z", [[2.3, 100], [6.4, 93], [6.4, 66], [2.3, 59]], 32), -1, PIPE + 3, 0), [0, -58, 8]);
  add("resonator", C.mid, move(lathe("z", [[2.3, 24], [5.6, 20], [5.6, -14], [2.3, -18]], 28), -1, PIPE + 2, 0), [0, -58, 0]);
  add("exhaust-pipe", C.iron, join(tube([[-1, PIPE + 3, 59], [-1, PIPE + 2, 24]], 2.3, 16), tube(curve([[-1, PIPE + 2, -18], [-1, PIPE + 2, -52], [-14, 19, -72], [-37, 19, -92], [-40, 19, -120], [-42, 20, -150], [-50, 27, -176], [-52, 30, -184]]), 2.3, 16)), [0, -58, -8]);
  const can = rounded([[-10, -6], [10, -6], [10, 6], [-10, 6]], 5);
  add("muffler", C.mid, move(extrude("z", can, -216, -184), -52, 32, 0), [-14, -58, -34]);
  add("tailpipe", C.light, move(join(tube([[0, 0, -216], [0, -1.6, -226], [0, -2.4, -240]], 2.4, 16), pipe("z", 2.6, 3.4, -243, -232, 26)), -56, 29, 0), [-14, -58, -62]);
  add("heat-shield", C.light, join(skin(steps(100, 52, 8).map((z) => arc(-1, PIPE + 3, 8, 0, 180, 14).map(([x, y]) => [x, y, z]))), skin(steps(26, -20, 6).map((z) => arc(-1, PIPE + 2, 7.4, 0, 180, 14).map(([x, y]) => [x, y, z])))), [0, -34, 4]);
  add("fuel-tank", C.black, join(extrude("y", rounded([[-30, -66], [48, -66], [48, -96], [-30, -96]], 5), 24, 38), box(-24, 42, 38, 39.4, -92, -70, 4)), [16, -30, -24]);
  add("fuel-pump", C.blue, move(join(rod("y", 5.6, 39.4, 41, 28), rod("y", 3.4, 25, 39.4, 22), rod("y", 0.7, 41, 43.4, 10)), 10, 0, -81), [16, -4, -24]);
  add("filler-neck", C.steel, join(tube(curve([[46, 33, -84], [55, 38, -98], [66, 58, -116], [74, 74, -150], [81, 79, -167]]), 2, 14), move(rod("x", 3, 81, 83, 20), 0, 79, -167.4)), [46, 0, -34]);
  add("fuel-line", C.amber, join(tube(curve([[14, 42.4, -80], [18, 40.6, -64], [22, 21, -58], [24, 20.6, 0], [24, 20.6, 84], [27, 26, 101], [27, 60, 101], [24, 67, 124], [27.4, 66.8, 140]]), 0.6, 8), tube(curve([[8, 42.4, -78], [15, 40.6, -62], [19, 21, -56], [21, 20.6, 0], [21, 20.6, 84], [24, 25, 101], [23, 58, 102.4]]), 0.45, 8)), [16, -48, 0]);

  /* ---------- Cabin ---------- */
  const block = (outline, x0, x1, r = 3) => extrude("x", rounded(outline, r, 5), x0, x1);
  const DASH = [0, 44, 26];
  add("dashboard", C.black, join(
    block([[92, 84], [78, 91], [58, 90], [54, 84], [58, 74], [66, 68], [92, 68]], -70, 70, 4),
    block([[62, 96], [74, 95], [74, 89], [59, 89]], 22, 50, 3),
    move(rod("x", 2.4, -68, 68, 18), 0, 66, 80),
  ), DASH);
  add("instruments", C.cream, move(tip(join(rod("z", 4.4, -0.6, 0, 26), move(rod("z", 4.4, -0.6, 0, 26), 11, 0, 0), box(4, 7, -3, 3, -0.4, 0)), 14), 30.6, 91.4, 58.6), [0, 58, 6]);
  add("instruments", C.ink, move(tip(join(box(-6, 17, -5.4, 5.4, 0, 1.6, 1), [0, 11].map((x) => move(lean(box(-0.35, 0.35, -0.5, 3.6, -1, -0.6), x ? -40 : 50), x, 0, 0))), 14), 30.6, 91.4, 58.6), [0, 58, 6]);
  add("touchscreen", C.ink, move(tip(box(-13, 13, -7.5, 7.5, -0.6, 1, 0.5), 12), 0, 91, 54.4), [0, 58, 0]);
  add("touchscreen", C.blue, move(tip(box(-12, 12, -6.5, 6.5, -0.9, -0.6), 12), 0, 91, 54.4), [0, 58, 0]);
  const vent = (x) => move(tip(join(extrude("z", rounded([[-6, -2.8], [6, -2.8], [6, 2.8], [-6, 2.8]], 1), 0, 0.8, [rect(-5.2, 5.2, -2, 2, 0.6)]), [-1.2, 0, 1.2].map((y) => box(-5.2, 5.2, y - 0.2, y + 0.2, 0, 0.8))), -20), x, 78.6, 54.8);
  add("air-vent", C.light, join([-60, -9, 9, 60].map(vent)), [0, 44, 2]);
  add("heater", C.plastic, join(box(-20, 14, 44, 66, 66, 90, 3), move(rod("x", 9, -34, -20, 28), 0, 55, 78), box(-6, 0, 66, 72, 70, 80, 1)), [0, 24, 40]);
  add("glovebox", C.dark, join(block([[56, 73], [60, 60], [78, 60], [78, 73]], -58, -24, 2.5), box(-45, -37, 69, 70.4, 54.4, 57, 0.3)), [-12, 30, 2]);
  add("airbag", C.cream, box(-54, -28, 86, 90.2, 70, 82, 2), [-12, 66, 26]);
  add("console", C.black, join(box(-10, 10, 36, 47, 18, 60, 2), box(-9, 9, 36, 56, -26, 10, 3), box(-10, 10, 47, 62, 52, 62, 2)), [0, 10, 0]);
  add("console", C.plastic, join([24.5].map((z) => join(move(pipe("y", 3.4, 4.2, 47, 47.8, 24), -4.6, 0, z), move(pipe("y", 3.4, 4.2, 47, 47.8, 24), 4.6, 0, z)))), [0, 10, 0]);
  add("gear-lever", C.light, tube([[0, 45, 38], [0, 58, 35]], 0.8, 12), [0, 34, 0]);
  add("gear-lever", C.ink, join(move(lathe("y", [[0, 56.6], [2, 57], [2.7, 60], [2, 62.6], [0, 63]], 22), 0, 0, 35), move(lathe("y", [[5, 47], [3.6, 49], [2, 52.4], [1, 53.4]], 20), 0, 0, 37)), [0, 34, 0]);
  add("handbrake", C.light, join(tube([[0, 55, -10], [0, 60, 4]], 1, 12), tube([[0, 60, 4], [0, 63.4, 14]], 1.7, 12)), [0, 34, -12]);
  const pedal = (x, w, h, y) => join(tube([[x, 66, 84], [x, y + 8, 78], [x, y, 75]], 0.8, 8), move(tip(box(-w, w, -h, h, -0.6, 0.6, 0.3), -30), x, y, 74.4));
  add("pedals", C.light, join(pedal(45, 2.8, 2.6, 42), pedal(35, 3.6, 2.6, 42), pedal(24, 2.2, 5, 41)), [0, 6, 16]);

  const ring = move(tip(join(lathe("z", arc(17.4, 0, 1.5, 0, 360, 12).slice(0, -1), 48, true)), 24), ...WHEEL);
  add("steering-wheel", C.ink, join(ring, move(tip(join(box(-17, 17, -1.6, 1.6, -0.6, 0.9), box(-2, 2, -17, 0, -0.6, 0.9), rod("z", 3, 0, 5, 20)), 24), ...WHEEL)), [0, 40, -14]);
  add("airbag", C.cream, move(tip(extrude("z", rounded([[-7, -5.6], [7, -5.6], [6, 5], [-6, 5]], 2.4), -3, 0), 24), ...WHEEL), [0, 40, -34]);
  add("inside-mirror", C.ink, join(move(extrude("z", rounded([[-12, -3.2], [12, -3.2], [12, 3.2], [-12, 3.2]], 2.4), 0, 2.4), 0, 124.6, 18), tube([[0, 126, 20], [0, 131, 24]], 0.9, 10)), [0, 62, 18]);
  add("inside-mirror", C.light, move(extrude("z", rounded([[-11, -2.5], [11, -2.5], [11, 2.5], [-11, 2.5]], 2), -0.3, 0), 0, 124.6, 18), [0, 62, 18]);
  pair("sun-visor", C.seat, move(tip(box(-19, 19, -0.7, 0.7, -8, 8, 2), 10), 29, 129.6, 6), [6, 62, 0]);
  const SEAT = [30, 30, -4], SX = 36;
  pair("front-seat", C.seat, join(
    block([[26, 45], [28, 53], [18, 56], [-20, 51], [-26, 50], [-26, 42], [16, 42]], SX - 18, SX + 18, 4),
    block([[-18, 50], [-30, 48], [-42, 80], [-46, 103], [-38, 106], [-32, 84]], SX - 18, SX + 18, 4),
  ), SEAT);
  pair("front-seat", C.seatDark, join(
    [-1, 1].flatMap((s) => [block([[25, 46], [26, 55], [16, 58.6], [-18, 54], [-18, 45]], SX + s * 18.6 - 3, SX + s * 18.6 + 3, 4), block([[-15, 52], [-32, 50], [-43, 80], [-44, 98], [-36, 98], [-28, 82]], SX + s * 18.4 - 2.8, SX + s * 18.4 + 2.8, 4)]),
    [-1, 1].map((s) => box(SX + s * 14 - 1.4, SX + s * 14 + 1.4, 27, 42, -20, 20)), [-1, 1].map((s) => box(SX + s * 14 - 1.8, SX + s * 14 + 1.8, 26, 28, -28, 28)),
  ), SEAT);
  const headrest = (x, y, z) => join(move(block([[4, -1], [5, 5], [2, 13], [-4, 13], [-5, 5], [-4, -1]], -12.5, 12.5, 3.6), x, y + 2, z), [-1, 1].map((s) => move(rod("y", 0.6, -4, 4, 8), x + s * 6, y, z)));
  pair("headrest", C.seat, headrest(SX, 106.4, -42.5), [30, 56, -4]);
  pair("headrest", C.seat, headrest(38, 104, -124), [18, 56, -30]);
  add("rear-seat", C.seat, join(
    [-1, 0, 1].map((k) => block([[-68, 40], [-66, 50], [-74, 54], [-112, 48], [-112, 40]], k * 41 - 20.2, k * 41 + 20.2, 4)),
    [-1, 0, 1].map((k) => block([[-104, 48], [-112, 46], [-122, 78], [-128, 100], [-120, 104], [-115, 80]], k * 39 - 19.2, k * 39 + 19.2, 4)),
  ), [0, 30, -30]);
  const strap = (path, w) => skin(curve(path).map(([x, y, z]) => [[x, y, z - w], [x, y, z + w]]));
  pair("seat-belt", C.ink, join(strap([[74, 42, -30], [71, 92, -30.4], [66.4, 110, -30.6]], 2.2), skin(curve([[66.4, 110, -30.6], [54, 105, -30], [42, 84, -21], [26, 62, -9], [17, 56, -8]]).map(([x, y, z]) => [[x - 1.6, y - 1.6, z], [x + 1.6, y + 1.6, z]])), box(68, 74, 38, 46, -36, -26, 1)), [38, 34, 0]);
  pair("seat-belt", C.red, box(14.6, 18, 50, 57, -10, -6, 0.5), [38, 34, 0]);
  pair("seat-belt", C.ink, join(skin(curve([[60, 105, -131], [56, 100, -119], [44, 80, -111], [28, 60, -100], [22, 53, -98]]).map(([x, y, z]) => [[x - 1.6, y - 1.6, z], [x + 1.6, y + 1.6, z]])), box(56, 64, 101, 106, -138, -130, 1)), [26, 34, -30]);
  add("carpet", C.seatDark, extrude("z", [[-68, 25.4], [-68, 27], [-12.6, 27], [-9.6, 37.6], [9.6, 37.6], [12.6, 27], [68, 27], [68, 25.4], [11.4, 25.4], [8.4, 36.4], [-8.4, 36.4], [-11.4, 25.4]], -66, 90), [0, -16, 0]);
  add("parcel-shelf", C.black, extrude("y", rounded([[-66, -128], [66, -128], [62, -160], [-62, -160]], 3), 97, 98.6), [0, 48, -44]);
  const speaker = (z) => { const x = inner(z, 42) - 9.8; return move(join(lathe("x", [[0, -1.6], [2, -1.6], [6.6, 0.6], [7.6, 0], [7.6, 1.4], [4, 5]], 28)), x, 41, z); };
  pair("speaker", C.black, speaker(58), [30, 0, 0], FRONT_DOOR);
  pair("speaker", C.black, speaker(-46), [30, 0, -26], REAR_DOOR);

  /* ---------- Lights and electrics ---------- */
  const LAMP = [34, 14, 118];
  const lamp = [[F(41), 57.5], [F(52), 56.5], ...zy([[212, 57.5], [198, 63], [180, 71.5], [184, 73], [200, 70.4]]), [F(58), 66.6], [F(42), 64.6]];
  pair("headlight", C.ink, onSide(lamp, 0.7, 3), LAMP);
  pair("headlight", C.cream, join(onSide([[F(44), 59], [F(52), 58.2], ...zy([[212, 59.4], [199, 64.6], [193, 67.6], [203, 68]]), [F(57), 64.8], [F(44), 63.2]], 1.4, 3)), LAMP);
  pair("turn-signal", C.amber, onSide(zy([[192, 66.6], [181.6, 71.4], [184.6, 72.2], [193.6, 69.6]]), 1.5, 3), [56, 14, 108]);
  const fog = (() => { const [x, y, z] = side(F(56), 33, 0.6), { n } = edgeAt(F(56)); return move(spin(join(rod("z", 4, -3, 0.6, 26), pipe("z", 4, 5, -1, 1.2, 26)), Math.atan2(n[0], n[1]) * 180 / Math.PI), x, y, z); })();
  pair("fog-light", C.cream, fog, [34, -8, 118]);
  const tail = [[B(55), 92], ...zy([[-226, 93.5], [-206, 93]]), ...zy([[-203, 87], [-206, 81.4], [-222, 79]]), [B(55), 77]];
  pair("taillight", C.red, onSide(tail, 0.8, 3), [34, 0, -118]);
  pair("taillight", C.cream, onSide([[B(56), 86], ...zy([[-228, 86.6], [-212, 87]]), ...zy([[-212, 84.6], [-228, 83.6]]), [B(56), 82.6]], 1.5, 3), [34, 0, -118]);
  add("third-brake-light", C.red, (() => { const [, y, z] = rearGlass(0, 0.93); return join(box(-12, 12, y - 3, y - 1.4, z + 0.4, z + 4, 0.5)); })(), [0, 74, -40]);
  add("dome-light", C.cream, box(-8, 8, 138.4, 140.4, -30, -18, 1.6), [0, 76, 0]);
  add("horn", C.red, join(move(join(lathe("z", [[0, 208.6], [3, 208.6], [5, 210], [5, 211.4], [2, 212.4], [0, 212.4]], 28)), -44, 58, 0), move(rod("z", 1.4, 205, 208.6, 12), -44, 58, 0)), [-24, 26, 96]);
  const button = (u, y) => { const [x, h, z] = side(u, y, 0.2), n = edgeAt(u <= END ? u : 2 * END - u).n, s = u > END ? -1 : 1; return move(spin(rod("z", 1.5, 0, 0.8, 16), Math.atan2(n[0] * s, n[1]) * 180 / Math.PI), x, h, z); };
  add("parking-sensor", C.ink, join([B(62), B(24), 2 * END - B(24), 2 * END - B(62)].map((u) => button(u, 48))), [0, 0, -118]);
  add("rear-camera", C.ink, join(box(-3, 3, 85.6, 88.4, -241.4, -237, 0.6), move(rod("z", 0.9, -242, -241.4, 14), 0, 87, 0)), [0, 30, -110]);
  add("antenna", C.ink, extrude("x", rounded([[-88, 139.6], [-74, 141.6], [-84, 146.4], [-87, 146.4]], 1), -1.1, 1.1), [0, 116, -6]);
  const loom = (path, r = 0.7) => tube(curve(path), r, 8);
  add("wiring", C.copper, join(
    loom([[-58, 69, 116], [-48, 50, 99], [-20, 58, 93], [20, 58, 92], [52, 52, 92], [60, 29, 80], [62, 28.6, 0], [60, 29, -88], [56, 47.6, -112], [58, 60, -170], [60, 78, -214]], 0.9),
    loom([[-58, 69, 116], [-46, 60, 140], [-49, 50, 176], [-56, 58, 206]]), loom([[-49, 50, 176], [-30, 60, 209], [0, 66, 211], [36, 60, 209], [56, 58, 206]]),
    loom([[-58, 74, 112], [-30, 75, 103], [-6, 64, 101]]), loom([[-20, 58, 93], [-10, 74, 88], [4, 82, 74]]), loom([[60, 29, -30], [30, 28.4, -34], [-60, 28.6, -34]]), loom([[60, 78, -214], [30, 62, -222], [-30, 62, -222], [-60, 78, -214]]),
    [30, -40].map((z) => loom([[61, 28.8, z], [70, 40, z + 26 * (z > 0 ? 1 : 0.4)], [74, 56, z + 40 * (z > 0 ? 1 : 0.3)]])),
  ), [0, -30, 0]);
  add("crash-sensor", C.amber, join(box(-4, 4, 38, 41, 62, 72, 0.6), box(-6, 6, 37.6, 38.4, 63, 71, 0.4)), [0, 18, 10]);
  return pieces;
};
