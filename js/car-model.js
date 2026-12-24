// Shapes for the 3D car on index.html, in centimetres at true size.
// x runs across the car (the driver's side, left, is +), y up from the road, z along it (front is +).
// The outside is one smooth surface, and each panel is an outline laid onto it. The engine comes from js/engine-model.js.
const buildCar = () => {
  const { arc, circle, rounded, rect, inset, teeth, hexagon, extrude, band, lathe, rod, pipe, box, curve, tube, skin, patch, move, lean, tip, spin, mirror, join } = Solid;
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
  const shoulder = (u) => { const { p, n } = edgeAt(u < 0 ? -u : u > END ? 2 * END - u : u); return top(p[0] - n[0] * TUCK, p[1] - n[1] * TUCK); };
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
  // Seams. Neighbouring panels share one smooth line, and each stops the same small distance short of it.
  const GAP = 0.17;
  const seam = (points, n = 6) => curve(points.map(([u, v]) => [u, v, 0]), n).map(([u, v]) => [u, v]);
  const shift = (line, d) => line.map((p, i) => { // to the left of the way the line runs
    const a = line[Math.max(0, i - 1)], b = line[Math.min(line.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    return [p[0] - (b[1] - a[1]) / l * d, p[1] + (b[0] - a[0]) / l * d];
  });
  const back = (line) => [...line].reverse();
  const band2 = (line, w) => [...shift(line, w), ...back(shift(line, -w))];
  const sunk = (u, y) => { // how deep the seal sits: deeper where the body bends, so it never pokes through a panel
    const v = u < 0 ? -u : u > END ? 2 * END - u : u, a = edgeAt(Math.max(0, v - 3)), b = edgeAt(Math.min(END, v + 3)), wide = WIDEST(edgeAt(v).p[1]);
    const turn = Math.hypot(a.n[0] - b.n[0], a.n[1] - b.n[1]) / 6, up = Math.max(0, (y - wide) / (shoulder(u) - wide));
    return -0.3 - 3.4 * turn - 0.7 * up * up;
  };
  const onSeam = (line, w = 1.3) => patch(band2(line, w).map(([u, y]) => [u, Math.min(y, shoulder(u) - 0.6)]), 3, (u, y) => side(u, y, sunk(u, y))); // dark seal behind a seam, so no gap can be seen through
  const onSeamTop = (line, w = 1.3) => { // narrows towards its last point, so it stays inside a slanting edge
    const end = line.at(-1), slim = (d) => shift(line, d).map((p, i) => { const k = Math.min(1, 0.2 + Math.hypot(line[i][0] - end[0], line[i][1] - end[1]) / 4); return p.map((v, j) => line[i][j] + (v - line[i][j]) * k); });
    return onTop([...slim(w), ...back(slim(-w))], -0.3, 4);
  };
  const outward = (from, u) => { const [to] = rim(u, u + 1, 1); return steps(0, 0.985, 5).map((k) => [from[0] + (to[0] - from[0]) * k, from[1] + (to[1] - from[1]) * k]); }; // a seam across the top, out to the edge
  const lip = (line, deep = 2.2) => skin([line.map(([u, y]) => side(u, y)), line.map(([u, y]) => side(u, y, -deep))]); // folded edge of a panel
  const lipTop = (line, deep = 2) => skin([line.map(([x, z]) => [x, top(x, z), z]), line.map(([x, z]) => [x, top(x, z) - deep, z])]);
  const bend = (a, c, b, n = 8) => steps(0, 1, n).map((k) => [0, 1].map((i) => (1 - k) ** 2 * a[i] + 2 * k * (1 - k) * c[i] + k * k * b[i]));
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
    const z0 = 95 - 12 * a * a, z1 = 20 - 6 * a * a, w = roofEdge(14), p = blend([71 * a, top(71 * a, z0), z0], [w * a, roofAt(w * a, z1), z1], t);
    return [p[0], p[1] + 1.6 * Math.sin(Math.PI * t), p[2]];
  };
  const rearGlass = (a, t) => {
    const z0 = -167 + 8 * a * a, z1 = -97 + 5 * a * a, w = roofEdge(-92), p = blend([64 * a, top(64 * a, z0), z0], [w * a, roofAt(w * a, z1), z1], t);
    return [p[0], p[1] + 2.2 * Math.sin(Math.PI * t), p[2]];
  };
  const pane = (at, a0, a1, t0, t1) => skin(steps(t0, t1, 10).map((t) => steps(a0, a1, 14).map((a) => at(a, t))));
  // A roof post: a strip between two lines, with the same slight crown everywhere, so that posts and roof edge meet cleanly
  const ribbon = (one, two, n = 10, crown = 0) => skin(steps(0, 1, n).map((t) => {
    const a = one(t), b = two(t);
    return steps(0, 1, 6).map((k) => { const p = blend(a, b, k), up = 4 * k * (1 - k) * crown; return [p[0] + up, p[1] + up * 0.5, p[2]]; });
  }));
  const FRAME = 4.8; // height of the roof edge and of the front posts
  const post = (t) => frontGlass(1, t), underPost = (t) => { const [, y, z] = post(t); return glassSide(z, y - FRAME); };
  const REAR_POST = { from: [-133, top(baseEdge(-133), -133) + 0.5], to: [-92, roofAt(roofEdge(-92), -92) - FRAME] };
  const underRear = (t) => glassSide(...blend(REAR_POST.from, REAR_POST.to, t));

  /* ---------- Hinges ---------- */
  // name is what opens (hood, doors or trunk), angle how far in degrees
  const HOOD = { hinge: { name: "hood", pivot: [0, 90, 97], axis: [1, 0, 0], angle: -58 } };
  const TRUNK = { hinge: { name: "trunk", pivot: [0, 103, -170], axis: [1, 0, 0], angle: 62 } };
  const FRONT_DOOR = { hinge: { name: "doors", pivot: [84, 60, 79], axis: [0, 1, 0], angle: -58 } };
  const REAR_DOOR = { hinge: { name: "doors", pivot: [84, 60, -29], axis: [0, 1, 0], angle: -58 } };

  /* ---------- Body panels ---------- */
  const AXLE = { front: 143, rear: -137, high: 33.5, arch: 38, track: 73 };
  const archOver = (z, from, to) => arc(z, AXLE.high, AXLE.arch, from, to, Math.ceil(Math.abs(to - from) / 5)).map(([w, y]) => [Z(w), Math.max(24, y)]);
  const at24 = (from, to) => steps(from, to, Math.ceil(Math.abs(to - from) / 5)).map((u) => [u, 24]);
  const down = (points) => seam(points.map(([z, y]) => [Z(z), y ?? shoulder(Z(z))]));
  // From the top edge down, front to rear. Shifting by + moves towards the rear.
  const A_SEAM = down([[78.6], [80.6, 74], [82.2, 60], [82.6, 46], [82.1, 34], [81.2, 24]]);
  const B_SEAM = down([[-28.6], [-28.2, 72], [-28.2, 48], [-28.8, 24]]);
  const C_SEAM = down([[-118.8], [-117.2, 80], [-111.6, 67], [-102.6, 55], [-96.2, 44], [-93.6, 34], [-93.2, 24]]);
  const AHEAD = 32, BEHIND = 150; // where on the wheel arches the bumpers begin, in degrees
  const arcEnd = (z, a) => [z + AXLE.arch * Math.cos(a * Math.PI / 180), AXLE.high + AXLE.arch * Math.sin(a * Math.PI / 180)];
  const NOSE_SEAM = down([arcEnd(AXLE.front, AHEAD), [184, 55], [192.5, 58.4], [199, 63.4], [202, 69.5], [202.5]]); // + is the bumper's side
  const TAIL_U = B(53.4);
  const TAIL_SEAM = seam([...zy([arcEnd(AXLE.rear, BEHIND), [-180, 55], [-192, 61.4], [-203, 68], [-213, 72.4]]), [B(70.5), 74.6], [B(62), 75], [TAIL_U, 75]]); // + is the quarter panel's side
  const hoodSide = (z) => 60 + (202 - z) * 0.105, hoodFront = (x) => 216 - 14 * (x / 60) ** 2, hoodBack = (x) => 99 - 12 * (x / 71) ** 2;
  const hoodHalf = [...steps(0, 50, 12).map((x) => [x, hoodFront(x)]), ...bend([52, hoodFront(52)], [59.6, 202.6], [hoodSide(193), 193]), ...steps(190, 98, 24).map((z) => [hoodSide(z), z]),
    ...bend([hoodSide(96), 96], [71.8, 87.2], [64, hoodBack(64)]), ...steps(60, 0, 12).map((x) => [x, hoodBack(x)])];
  const HOOD_SEAM = both(hoodHalf.slice(1, -1)), hoodIn = inset(HOOD_SEAM, GAP), hoodRim = shift(hoodHalf, GAP);
  add("hood", C.paint, join(onTop(hoodIn), lipTop([...hoodIn, hoodIn[0]])), [0, 95, 30], HOOD);
  add("hood-liner", C.black, onTop(rounded([[-50, 112], [50, 112], [46, 186], [-46, 186]], 10), -2.4), [0, 78, 26], HOOD);
  add("hood-latch", C.steel, join(box(-5, 5, 64, 68, 203, 206), box(-1.5, 1.5, 68, 71, 204, 205), tube([[5, 66, 204.5], [30, 66, 203], [52, 67, 190], [58, 70, 160], [58, 76, 108]], 0.4, 6)), [0, 60, 60]);

  // On top, the seam between fender and bumper runs straight out from the corner of the hood
  const NOSE_Z = 202.5, hoodCorner = (z) => {
    const i = hoodRim.findIndex((p) => p[1] < z), [a, b] = [hoodRim[i - 1], hoodRim[i]], t = (z - a[1]) / (b[1] - a[1]);
    return [a[0] + (b[0] - a[0]) * t, z];
  };
  const cornerAt = hoodRim.findIndex((p) => p[1] < NOSE_Z - GAP), rearAt = hoodRim.findIndex((p, i) => i > cornerAt + 20 && p[0] < 66.4);
  const besideHood = [...back(hoodRim.slice(cornerAt, rearAt)), hoodCorner(NOSE_Z - GAP)];
  const uA = Z(78.6), uNose = Z(202.5);
  const nose = back(shift(NOSE_SEAM, -GAP)), doorEdge = shift(A_SEAM, -GAP);
  pair("front-fender", C.paint, join(
    onSide([...along(uNose + GAP, uA - GAP, 30), ...doorEdge.slice(1), ...archOver(AXLE.front, 196, AHEAD).slice(0, -1), ...back(nose).slice(0, -1)]),
    onTop([...rim(uNose + GAP, uA - GAP, 30), [75, 78.9], [69.5, 83], [66, 86.6], ...besideHood]),
    lip(doorEdge), lip(nose), lipTop(besideHood),
  ), [70, 0, 45]);
  pair("front-fender", C.ink, join(onSeam(NOSE_SEAM), onSeamTop(outward(hoodCorner(NOSE_Z), uNose)), onSeamTop(hoodHalf.slice(cornerAt - 2, rearAt + 1))), [70, 0, 45]);
  // Bumper: the painted skin, then dark openings laid just in front of it
  const mirrorU = (half) => [...half, ...half.map(([u, y]) => [-u, y]).reverse()];
  const bumperEdge = back(shift(NOSE_SEAM, GAP)), aheadHalf = [...hoodRim.slice(1).filter(([, z]) => z > NOSE_Z + GAP), hoodCorner(NOSE_Z + GAP)], aheadOfHood = [...back(aheadHalf), hoodRim[0], ...aheadHalf.map(([x, z]) => [-x, z])];
  add("front-bumper", C.paint, join(
    onSide(mirrorU([...steps(0, uNose - GAP, 26).slice(1).map((u) => [u, shoulder(u)]), ...bumperEdge.slice(1), ...archOver(AXLE.front, AHEAD, -14).slice(1), ...at24(Z(179.6), 0).slice(1, -1)]), 0, 4),
    onTop([...rim(-uNose + GAP, uNose - GAP, 60), ...aheadOfHood]),
    lip(bumperEdge), lip(bumperEdge.map(([u, y]) => [-u, y])), lipTop(aheadOfHood),
  ), [0, 0, 95]);
  add("front-bumper", C.ink, onSeamTop(hoodHalf.filter(([, z]) => z > 200).reverse().concat(hoodHalf.filter(([x, z]) => z > 200 && x > 0).map(([x, z]) => [-x, z]))), [0, 0, 95]);
  const grille = mirrorU([[F(30), 60.5], [F(37), 58], [F(34), 47], [F(28), 43.5]]);
  add("grille", C.ink, onSide(grille, 0.8, 3), [0, 0, 122]);
  add("grille", C.plastic, join([47, 51, 55].map((y) => onSide(mirrorU([[F(33 + (y - 47) / 4), y + 0.7], [F(33 + (y - 47) / 4), y]]), 1.5, 3)), move(pipe("z", 2.8, 4, 0, 1), 0, 52, 231.2)), [0, 0, 122]);
  add("grille", C.ink, onSide(mirrorU([[F(44), 37], [F(38), 27]]), 0.8, 3), [0, 0, 122]);
  const plate = (z, y, way) => join(box(-26, 26, y, y + 11, Math.min(z, z + way), Math.max(z, z + way)));
  add("plate", C.cream, plate(231.2, 31, 1), [0, 0, 135]);
  add("plate", C.cream, plate(-239.6, 72, -1), [0, 0, -150], TRUNK);

  add("roof", C.paint, join(
    patch(both([...steps(0, 1, 8).map((a) => [roofEdge(14) * a, 20 - 6 * a * a]), ...steps(10, -89, 16).map((z) => [roofEdge(z), z]), ...steps(1, 0, 8).map((a) => [roofEdge(-92) * a, -97 + 5 * a * a])].slice(1, -1)), 7, (x, z) => [x, roofAt(x, z), z]),
    [1, -1].map((s) => { const rail = ribbon((t) => { const z = 14 - 106 * t; return [roofEdge(z), roofAt(roofEdge(z), z), z]; }, (t) => { const z = 14 - 106 * t; return glassSide(z, roofAt(roofEdge(z), z) - FRAME); }, 24, 0.7); return s > 0 ? rail : mirror(rail); }),
  ), [0, 95, 0]);
  pair("pillar", C.paint, ribbon(post, underPost, 16, 0.7), [55, 45, 20]);
  pair("pillar", C.ink, join(onGlass([[-26, 94], [-34, 94], [-33, 133.4], [-27, 133.4]], 0.3), onSeam(B_SEAM), extrude("z", [[75, 25], [78, 25], [82, 60], [77, 94], [57, 134], [54, 134], [73, 94], [78.6, 60]], -34, -27)), [40, 28, 0]);
  pair("pillar", C.paint, ribbon((t) => rearGlass(1, t), underRear, 16, 0.7), [50, 50, -32]);

  // Trunk lid: along its side, from the rear window to the corner of the tail. + is the quarter panel's side.
  const LID_SIDE = seam([[62.4, -160.2], [62.6, -180], [61.6, -205], [59, -221], rim(TAIL_U, END, 1)[0]]);
  const lidFront = (x) => -168.8 + 8 * (x / 64) ** 2;
  const LID_FRONT = steps(-62.4, 62.4, 20).map((x) => [x, lidFront(x)]), LID_LOW = 67;
  const quarterEdge = shift(C_SEAM, GAP), quarterLow = shift(TAIL_SEAM, GAP), besideLid = shift(LID_SIDE, GAP);
  pair("quarter-panel", C.paint, join(
    onSide([...along(Z(-118.8) + GAP, TAIL_U - GAP, 40), [TAIL_U - GAP, 88], [TAIL_U - GAP, 75 + GAP], ...back(quarterLow).slice(1), ...archOver(AXLE.rear, BEHIND, -16).slice(1), ...back(quarterEdge).slice(0, -1)]),
    onTop([...rim(Z(-118.8) + GAP, TAIL_U - GAP, 40), ...back(besideLid).slice(1), [62, -158.6], [baseEdge(-140) - 2, -140], [baseEdge(-120), -119]]),
    lip(quarterEdge), lip(quarterLow), lipTop(besideLid),
  ), [70, 0, -45]);
  pair("quarter-panel", C.ink, join(onSeam(TAIL_SEAM), onSeam(steps(shoulder(TAIL_U), 66, 8).map((y) => [TAIL_U, y])), onSeamTop(LID_SIDE), onSeamTop(LID_FRONT.filter(([x]) => x >= 0))), [70, 0, -45]);
  const lidSide = shift(LID_SIDE, -GAP), lidEdge = [...LID_FRONT.map(([x, z]) => [x * 0.997, z - GAP]), ...lidSide.slice(1)], lidLow = LID_LOW + GAP;
  const lidFace = [[TAIL_U + GAP, shoulder(TAIL_U)], [TAIL_U + GAP, 84], [TAIL_U + GAP, lidLow], ...steps(TAIL_U + 5, 2 * END - TAIL_U - 5, 20).map((u) => [u, lidLow]), [2 * END - TAIL_U - GAP, lidLow], [2 * END - TAIL_U - GAP, 84], [2 * END - TAIL_U - GAP, shoulder(TAIL_U)]];
  add("trunk-lid", C.paint, join(
    onTop([...lidEdge, ...rim(TAIL_U + GAP, 2 * END - TAIL_U - GAP, 26).slice(1, -1), ...back(lidSide.map(([x, z]) => [-x, z]))]),
    onSide([...along(TAIL_U + GAP, 2 * END - TAIL_U - GAP, 26), ...back(lidFace).slice(1, -1)]),
    lip(lidFace), lipTop([...back(lidSide.map(([x, z]) => [-x, z])), ...lidEdge]),
  ), [0, 80, -55], TRUNK);
  // Spoiler: one wing-shaped strip that curves down into the lid at both ends
  const HOOP = curve([[-53, 98.6, 0], [-51.4, 105.5, 0], [-45, 110.8, 0], [-25, 112.8, 0], [0, 113.4, 0], [25, 112.8, 0], [45, 110.8, 0], [51.4, 105.5, 0], [53, 98.6, 0]], 8);
  const WING = [[-208, 0], [-209, 0.9], [-213, 1.5], [-219, 1.4], [-226, 1.5], [-228.4, 1.9], [-228.4, 1.3], [-224, 0.1], [-217, -0.7], [-211, -0.8]];
  const wing = HOOP.map(([x, y], i) => {
    const a = HOOP[Math.max(0, i - 1)], b = HOOP[Math.min(HOOP.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    return [...WING, WING[0]].map(([z, h]) => [x - (b[1] - a[1]) / l * h, y + (b[0] - a[0]) / l * h, z]);
  });
  add("spoiler", C.paint, skin(wing), [0, 104, -72], TRUNK);

  const tailEdge = shift(TAIL_SEAM, -GAP), tailSide = [...archOver(AXLE.rear, 196, BEHIND).slice(0, -1), ...tailEdge, [TAIL_U - GAP, 74], [TAIL_U - GAP, LID_LOW - GAP]];
  const across = (line) => back(line.map(([u, y]) => [2 * END - u, y]));
  const lidGap = steps(TAIL_U, 2 * END - TAIL_U, 20).map((u) => [u, LID_LOW]);
  add("rear-bumper", C.paint, join(
    onSide([...tailSide, ...lidGap.slice(1, -1).map(([u, y]) => [u, y - GAP]), ...across(tailSide), ...back(at24(Z(-173.8), 2 * END - Z(-173.8))).slice(1, -1)], 0, 4),
    lip(tailEdge), lip(across(tailEdge)), lip(lidGap.map(([u, y]) => [u, y - GAP])),
  ), [0, 0, -95]);
  add("rear-bumper", C.ink, onSeam(lidGap), [0, 0, -95]);
  add("rear-bumper", C.ink, onSide([[B(56), 37], [2 * END - B(56), 37], [2 * END - B(48), 27], [B(48), 27]], 0.8, 4), [0, 0, -95]);
  pair("sill", C.ink, join(onSide(zy([...steps(104, -98, 30).map((z) => [z, 24]), ...steps(-98, 104, 30).map((z) => [z, 17.5])]), -0.5), box(66, 78, 16, 23, -98, 104, 1)), [48, -22, 0]);
  add("fuel-door", C.paint, onSide(rounded(zy([[-160, 86], [-175, 86], [-175, 72], [-160, 72]]), 3), 0.7), [92, 6, -50]);

  // Structure underneath
  // The tunnel is taller at the front, over the transmission. It holds the drive shaft and the exhaust.
  const tunnel = (y) => [[-72, 22], [-72, 25], [-20.4, 25], [-17.4, y - 10], [-13, y], [13, y], [17.4, y - 10], [20.4, 25], [72, 25], [72, 22], [18.4, 22], [15.4, y - 11], [11.6, y - 2], [-11.6, y - 2], [-15.4, y - 11], [-18.4, 22]];
  add("floor", C.grey, join(extrude("z", tunnel(43), -61, 30), extrude("z", tunnel(52), 30, 96), box(-13, 13, 41.6, 51, 29, 30.4),
    box(-73, 73, 41.2, 42.4, -97, -60), box(72, 73, 25, 41.2, -99.5, -60), box(-73, -72, 25, 41.2, -99.5, -60), box(-56, 56, 41.2, 42.4, -104, -97), box(-73, -21, 25, 41.2, -61, -60), box(21, 73, 25, 41.2, -61, -60), box(-60, 60, 42, 46, -106, -103.4),
    [-54, 48].map((x) => box(x, x + 6, 19, 22, -58, 92))), [0, -40, 0]);
  add("firewall", C.grey, join(extrude("z", [[-70, 25], [-18, 25], [-17, 43], [-13, 53], [13, 53], [17, 43], [18, 25], [70, 25], [70, 86], [-70, 86]], 96, 97.5), box(-70, 70, 60, 61.5, 97.5, 100), box(-70, 70, 86, 87.5, 84, 97.5)), [0, 20, 14]);
  add("cowl", C.ink, onTop([...steps(-1, 1, 14).map((a) => [71 * a, hoodBack(71 * a) + 1.6]), ...steps(1, -1, 14).map((a) => [71 * a, 94.6 - 12 * a * a])], -0.6), [0, 60, 12]);
  pair("front-rail", C.steel, join(box(41, 49, 38, 48, 97, 212, 1), box(39, 51, 36, 50, 212, 214)), [24, -8, 24]);
  add("crash-beam", C.steel, extrude("y", both([[60, 209], [40, 217], [0, 220]]).concat(both([[60, 205], [40, 213], [0, 216]]).reverse()), 40, 50), [0, 0, 72]);
  add("crash-beam", C.steel, join(extrude("y", both([[62, -218], [40, -226], [0, -229]]).concat(both([[62, -214], [40, -222], [0, -225]]).reverse()), 42, 52), box(-46, -40, 42, 52, -222, -205), box(40, 46, 42, 52, -222, -205)), [0, 0, -72]);
  const well = AXLE.rear - 57;
  add("trunk-floor", C.grey, join(
    extrude("y", rounded([[-68, -224], [68, -224], [68, -200], [50, -178], [50, -106], [-50, -106], [-50, -178], [-68, -200]], 3), 44, 46, [circle(29, 40, 0, well)]),
    move(pipe("y", 29, 30, 26, 45, 40), 0, 0, well), move(rod("y", 30, 25, 26, 40), 0, 0, well),
  ), [0, -18, -24]);
  const liner = (z) => { // it starts right at the edge of the panel
    const edge = arc(z, AXLE.high, AXLE.arch, -14, 194, 42);
    const inner = z > 0 ? 49.6 : 56, low = z > 0 ? 35 : 46.6, a = Math.asin((low - AXLE.high) / AXLE.arch) * 180 / Math.PI;
    return join(extrude("x", arc(z, AXLE.high, AXLE.arch, a, 180 - a, 30), inner - 0.4, inner), skin([...[inner, 66, 74].map((x) => edge.map(([w, y]) => [Math.min(x, side(Z(w), y)[0] - 1), y, w])), edge.map(([w, y]) => side(Z(w), y, -0.12))]));
  };
  for (const z of [AXLE.front, AXLE.rear]) pair("wheel-liner", C.black, liner(z), [26, 34, z > 0 ? 26 : -26]);

  /* ---------- Doors and windows ---------- */
  const belt = (from, to) => ribbon((t) => { const z = from + (to - from) * t; return side(Z(z), shoulder(Z(z))); }, (t) => { const z = from + (to - from) * t, x = baseEdge(z); return [x, top(x, z), z]; }, 16);
  const DOOR = [78, 0, 0], BACK = [78, 0, -26];
  const doorPanel = (front, rear) => { // between two seams
    const a = shift(front, GAP), b = shift(rear, -GAP);
    const low = back(at24(a.at(-1)[0], b.at(-1)[0])).map(([u]) => [u, 24.3]);
    return join(onSide([...along(a[0][0], b[0][0], 26), ...b.slice(1, -1), ...low, ...back(a.slice(1, -1))]), lip([...a.slice(0, -1), ...back(low), ...back(b.slice(0, -1))], 3));
  };
  pair("front-door", C.paint, join(doorPanel(A_SEAM, B_SEAM), belt(78.4, -28.4)), DOOR, FRONT_DOOR);
  pair("rear-door", C.paint, join(doorPanel(B_SEAM, C_SEAM), belt(-28.8, -118.6)), BACK, REAR_DOOR);
  pair("door-seal", C.ink, join(onSeam(A_SEAM), onSeam(C_SEAM), onSeamTop(outward([75.4, 78.6], A_SEAM[0][0])), onSeamTop(outward([baseEdge(-118.8), -118.8], C_SEAM[0][0])), onSeamTop(outward([80.4, -28.6], B_SEAM[0][0])), onSide([...at24(Z(82), Z(-93.6)).map(([u]) => [u, 26.4]), ...at24(Z(-93.6), Z(82)).map(([u]) => [u, 22.6])], -0.8)), [36, 8, 0]);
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
  const topOfGlass = (z) => roofAt(roofEdge(z), z) - FRAME + 0.05, lowOfGlass = (z) => top(baseEdge(z), z);
  const paneSide = (from, to) => skin([...steps(from, 14, 10), ...steps(14, to, 6).slice(1)].map((z) => { const cap = z > 14 ? post((83 - z) / 69)[1] - FRAME + 0.05 : topOfGlass(z), low = lowOfGlass(z); return steps(0, 1, 7).map((t) => glassSide(z, low + (Math.max(cap, low) - low) * t)); }));
  const backCap = (z) => Math.min(topOfGlass(z), REAR_POST.from[1] + (REAR_POST.to[1] - REAR_POST.from[1]) * (z + 133) / 41 - 0.1);
  const paneBack = (from, to) => skin(steps(from, to, 14).map((z) => { const low = lowOfGlass(z), cap = Math.max(low, backCap(z)); return steps(0, 1, 7).map((t) => glassSide(z, low + (cap - low) * t)); }));
  pair("front-window", C.glass, paneSide(77, -27), [62, 34, 0], { ...CLEAR, ...FRONT_DOOR });
  pair("rear-window", C.glass, paneBack(-34, -113), [62, 34, -26], { ...CLEAR, ...REAR_DOOR });
  pair("quarter-glass", C.glass, paneBack(-114.5, -132), [62, 34, -46], CLEAR);
  const [mx, my] = glassSide(59, 95);
  pair("side-mirror", C.paint, move(join(tube(curve([[0, 1, 0], [5, 3, -1], [9, 6, -2]]), 1.6, 10), move(extrude("x", rounded([[-5, -6.5], [4.5, -5], [5.5, 4], [-5, 7]], 3), 0, 19), 7, 9, -2)), mx - 1, my, 59), [88, 24, 16], FRONT_DOOR);
  pair("side-mirror", C.light, move(extrude("z", rounded([[8.5, 4], [24.5, 4.4], [24.5, 13.6], [8.5, 14.2]], 2), -7.4, -7), mx - 1, my, 59), [88, 24, 16], FRONT_DOOR);
  const wiper = (a0, a1) => {
    const on = (a, t) => { const p = frontGlass(a, t); return [p[0], p[1] + 1.2, p[2] + 0.8]; };
    return join(tube([on(a0, -0.05), on((a0 + a1) / 2, 0.1), on((a0 * 0.4 + a1 * 0.6), 0.13)], 0.7, 8), tube(steps(0, 1, 6).map((k) => on(a0 + (a1 - a0) * (0.1 + k * 1.05), 0.055 + 0.12 * k)), 0.5, 6));
  };
  add("wiper", C.ink, join(wiper(0.72, -0.02), wiper(-0.1, -0.84)), [0, 74, 66]);
  add("wiper-motor", C.steel, join(move(join(rod("z", 4, 0, 10, 24), box(-5, 5, -4, 6, 9, 12, 1)), 22, 78, 87), tube([[-8, 85.5, 92], [22, 85.5, 95], [50, 85, 88]], 0.8, 8)), [0, 50, 22]);

  /* ---------- Engine bay ---------- */
  // The engine sits lengthwise: belts at the front, transmission behind it, exhaust on the passenger's side
  const CRANKSHAFT = [0, 37, 138];
  const seat = (shape) => move(shape, ...CRANKSHAFT);
  const OUTSIDE = new Set(["block", "head", "cam-cover", "breather", "timing-cover", "fuel-rail", "crank-pulley", "belt-tensioner", "drain-plug", "oil-sensor", "knock-sensor", "vvt-solenoid", "cam-sensor", "oxygen-sensor", "temp-sensor"]);
  const ENGINE = [0, 74, 46];
  for (const { id, color, shape, travel } of buildEngine()) {
    if (!OUTSIDE.has(id) && !CAR_ENGINE_PARTS.includes(id)) continue;
    const own = !OUTSIDE.has(id), k = own ? 0.75 : 0;
    add(own ? id : "engine", color, seat(shape), ENGINE.map((v, i) => v + travel[i] * k));
  }
  const [, cy] = CRANKSHAFT;
  add("transmission", C.light, join(
    move(lathe("z", [[0, 117.4], [16.6, 117.4], [16.6, 113], [13, 101], [11.4, 97], [11.4, 72], [9.4, 66], [7, 62], [6, 46], [6, 43], [0, 43]], 40), 0, cy, 0),
    steps(76, 94, 4).map((z) => move(pipe("z", 11.2, 12, z - 0.5, z + 0.5, 36), 0, cy, 0)),
    Array.from({ length: 8 }, (_, i) => move(lean(box(-0.5, 0.5, 12, 15.4, 101.6, 113), i * 45), 0, cy, 0)),
  ), [0, -72, 16]);
  add("transmission", C.dark, box(-9, 9, 24.2, 28, 70, 95, 1.4), [0, -72, 16]);
  add("engine-mount", C.black, join(
    move(join(rod("y", 3.8, 21.6, 31, 22), rod("y", 4.6, 26, 28, 22)), 33, 0, 134), move(join(rod("y", 3.8, 21.6, 31, 22), rod("y", 4.6, 26, 28, 22)), -33, 0, 149),
    box(-4.4, 4.4, 31, 33.4, 47, 54, 0.6),
  ), [0, -34, 34]);
  add("engine-mount", C.steel, join(box(9.6, 36, 31, 34.4, 131.6, 136.4, 0.8), box(-36, -9.6, 31, 34.4, 146.8, 150.8, 0.8), box(-16.4, 16.4, 29.6, 31, 47.6, 53.4, 0.4)), [0, -34, 34]);

  const fins = (x0, x1, y0, y1, z0, z1, n) => join(steps(y0, y1, n).map((y) => box(x0, x1, y, y + 0.5, z0, z1)));
  add("radiator", C.light, join(fins(-33, 33, 29, 63, 199.5, 203.5, 20), steps(-33, 32, 22).map((x) => box(x, x + 0.5, 29, 63.5, 200.5, 202.5))), [0, 34, 92]);
  add("radiator", C.black, join(box(-39, -33, 28, 65, 198.5, 204.5, 1), box(33, 39, 28, 65, 198.5, 204.5, 1), move(rod("y", 2, 65, 67, 18), -36, 0, 201.5)), [0, 34, 92]);
  add("condenser", C.grey, join(fins(-32, 32, 32, 62, 206, 207.4, 16), box(-34, -32, 31, 63, 205.6, 207.8), box(32, 34, 31, 63, 205.6, 207.8)), [0, 34, 108]);
  const fan = (x) => move(join(pipe("z", 14.6, 15.6, 193.5, 198, 36), rod("z", 3.6, 193, 197, 20), Array.from({ length: 7 }, (_, i) => lean(tip(box(3, 14, -1.9, 1.9, -0.25, 0.25), 25), i * 360 / 7)).map((b) => move(b, 0, 0, 195.6)), [0, 120, 240].map((a) => lean(box(0, 15, -0.6, 0.6, 193, 193.8), a + 30))), x, 46, 0);
  add("cooling-fan", C.ink, join(fan(-16.5), fan(16.5)), [0, 34, 76]);
  const hose = (id, color, points, r, travel) => add(id, color, tube(curve(points), r, 14), travel);
  hose("radiator-hose", C.ink, [[-7, 66.4, 113.6], [-14, 67.4, 112.6], [-20, 70, 116], [-24, 72, 128], [-26, 72.4, 150], [-29, 71.4, 175], [-33, 67, 189], [-36, 61.6, 194], [-36, 59.5, 199]], 2.1, [-14, 60, 72]);
  hose("radiator-hose", C.ink, [[-5, 54.5, 167.6], [-3, 53, 176], [8, 45, 184], [24, 36, 188], [35, 32.6, 192], [36, 32.5, 199]], 2.1, [32, 8, 72]);
  add("intercooler", C.light, join(fins(-30, 30, 27, 40, 210, 214, 9), steps(-29.5, 29, 24).map((x) => box(x, x + 0.5, 27, 40.4, 211, 213))), [0, 12, 124]);
  add("intercooler", C.grey, join(box(-35, -30, 26, 41, 209.5, 214.5, 1.2), box(30, 35, 26, 41, 209.5, 214.5, 1.2)), [0, 12, 124]);
  hose("charge-pipe", C.steel, [[-13.5, 52, 143.5], [-17, 55, 144.5], [-25, 56, 148], [-32, 50, 158], [-36, 37, 172], [-36.4, 27, 186], [-35, 25, 200], [-32.5, 27.5, 212]], 2.4, [-30, 30, 86]);
  hose("charge-pipe", C.steel, [[32.5, 27.5, 212], [35, 25, 200], [36.4, 27, 186], [36, 36, 175], [34, 50, 175], [28, 64, 176], [21.5, 70, 171], [19.8, 70.4, 161.5]], 2.4, [40, 34, 80]);
  add("air-filter", C.black, join(box(-64, -41, 60, 67, 170, 191, 2.5), box(-56, -48, 61, 66, 191, 203, 1)), [-44, 70, 62]);
  add("air-filter", C.dark, join(box(-64.6, -40.4, 67.4, 73, 169.4, 191.6, 2.5), steps(174, 187, 4).map((z) => box(-60, -45, 73, 73.7, z - 0.8, z + 0.8))), [-44, 80, 62]);
  add("air-filter", C.amber, box(-63, -42, 66.4, 68, 171, 190, 1.5), [-44, 75, 62]);
  hose("intake-hose", C.ink, [[-41, 63.5, 180], [-34, 63, 179], [-27, 58, 173], [-20, 50.6, 162], [-16.4, 47.8, 153], [-16, 47.6, 146.6]], 2.8, [-26, 66, 70]);
  add("battery", C.navy, box(-50, -26, 52, 68, 105, 122, 0.8), [-34, 92, 16]);
  add("battery", C.ink, join(box(-50.4, -25.6, 68, 71, 104.6, 122.4, 0.8), box(-52, -24, 49.5, 52, 103.5, 123.5, 1)), [-34, 92, 16]);
  add("battery", C.red, move(rod("y", 1.4, 71, 73, 16), -46, 0, 118), [-34, 92, 16]);
  add("battery", C.light, move(rod("y", 1.4, 71, 73, 16), -30, 0, 118), [-34, 92, 16]);
  add("fuse-box", C.black, join(box(-66, -50, 68, 76, 105, 126, 1), box(-66.5, -49.5, 76, 80, 104.5, 126.5, 1.4)), [-58, 84, 14]);
  add("fuse-box", C.amber, join(steps(109, 123, 4).map((z) => box(-63, -53, 80, 80.6, z - 1, z + 1))), [-58, 84, 14]);
  add("ecu", C.light, join(box(-14, 10, 66, 80, 98.4, 101.4, 0.6), steps(-11, 6, 5).map((x) => box(x, x + 1, 67, 79, 101.4, 102.4)), box(-10, 6, 62, 66, 98.8, 101)), [-6, 84, 6]);
  add("coolant-tank", C.cream, join(box(50, 65, 72, 81, 104, 122.6, 3), move(rod("y", 2.6, 81, 82, 20), 58, 0, 115)), [54, 84, 12]);
  add("coolant-tank", C.pink, box(49.7, 65.3, 67.2, 75, 103.7, 122.9, 3), [54, 84, 12]);
  add("coolant-tank", C.ink, move(rod("y", 3, 82, 84.4, 20), 58, 0, 115), [54, 84, 12]);
  add("washer-tank", C.cream, box(54, 67, 54, 66, 180, 200, 3), [56, 66, 50]);
  add("washer-tank", C.blue, join(box(53.7, 67.3, 45, 58, 179.7, 200.3, 3), move(rod("y", 3, 66, 69, 20), 60, 0, 187)), [56, 66, 50]);
  const PEDAL = [35, 72];
  add("brake-booster", C.ink, move(lathe("z", [[0, 98], [11, 98], [12, 99.5], [12, 104], [10.6, 107], [4, 109.5], [0, 109.5]], 40), ...PEDAL, 0), [22, 84, 6]);
  add("master-cylinder", C.light, join(move(rod("z", 2.4, 109.5, 124, 20), ...PEDAL, 0), box(33, 37, 74, 76, 112, 122)), [22, 84, 28]);
  add("master-cylinder", C.cream, box(30, 40, 76, 81.5, 110.5, 123.5, 1.6), [22, 84, 28]);
  add("master-cylinder", C.amber, move(rod("y", 2.4, 81.5, 83.2, 20), 35, 0, 119), [22, 84, 28]);
  add("abs", C.light, join(box(41, 50, 52, 60, 177, 187, 0.6), move(rod("x", 3, 35.4, 41, 20), 0, 56, 182), steps(42.6, 48.4, 3).map((x) => move(rod("y", 0.7, 60, 62.4, 10), x, 0, 180))), [36, 66, 60]);
  add("abs", C.ink, box(50, 53.2, 51, 61, 176, 188, 0.6), [36, 66, 60]);
  pair("strut-tower", C.grey, join(move(lathe("y", [[4, 80], [8, 80], [11.5, 77], [12.4, 72.6]], 32), 56, 0, 141), move(pipe("y", 3, 8, 79.6, 80.6, 28), 56, 0, 141), box(44, 46, 46, 72, 122, 162, 0.8), box(46, 62, 71.8, 73, 126, 157)), [40, 48, 0]);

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
  pair("knuckle", C.mid, join(box(62, 67, 22, 46, FRONT - 4, FRONT + 4, 1.4), box(56, 64, 40, 45, FRONT - 3, FRONT + 3, 1), box(60, 65, 28, 32, FRONT + 3, FRONT + 15, 1)), [58, 0, 0]);
  pair("control-arm", C.steel, join(extrude("y", rounded([[29, FRONT - 20], [34, FRONT - 21], [66, FRONT - 3], [67, FRONT + 3], [62, FRONT + 4], [36, FRONT + 9], [29, FRONT + 8]], 2.5), 18.6, 21, [circle(4, 18, 41, FRONT - 5)]), move(pipe("z", 1, 2.6, -3, 3, 18), 30, 19.8, FRONT - 19), move(pipe("z", 1, 2.6, -3, 3, 18), 30, 19.8, FRONT + 7)), [48, -26, 0]);
  pair("ball-joint", C.copper, move(join(rod("y", 2.4, 18, 21.6, 18), rod("y", 1, 21.6, 26, 12)), 64.4, 0, FRONT), [58, -14, 0]);
  add("subframe", C.dark, join(box(-34, 34, 16.4, 20.4, 118, 128, 1.5), box(-34, 34, 17, 21, 190, 197, 1.5), [-1, 1].map((s) => tube([[s * 31, 18.6, 123], [s * 35, 19, 143], [s * 36.4, 19, 157], [s * 36, 19, 192]], 2.6, 10))), [0, -48, 10]);
  add("anti-roll-bar", C.green, join(tube(curve([[-54, 30, FRONT - 6], [-47, 24.4, FRONT + 8], [-41, 22.4, FRONT + 34], [-32, 22.4, FRONT + 41], [0, 22.4, FRONT + 42], [32, 22.4, FRONT + 41], [41, 22.4, FRONT + 34], [47, 24.4, FRONT + 8], [54, 30, FRONT - 6]]), 1.1, 10), [-1, 1].map((s) => tube([[s * 54, 30, FRONT - 6], [s * 55.4, 46, FRONT - 4]], 0.7, 8))), [0, -26, 40]);
  const RACK = [27, FRONT + 30];
  add("steering-rack", C.light, join(move(rod("x", 2.2, -30, 30, 20), 0, ...RACK), move(rod("x", 3.4, -20, -6, 24), 0, RACK[0] - 1, RACK[1] + 4), tube([[27.4, 25.4, 174.6], [28.8, 30, 168]], 2.3, 16)), [0, -10, 58]);
  pair("tie-rod", C.steel, join(tube([[30, ...RACK], [46, 27.6, RACK[1] - 2], [61, 30, FRONT + 13]], 0.95, 10), move(lathe("x", [[2.4, 30], [2.9, 32], [2.2, 33.5], [2.8, 35], [1.8, 36.5], [2.2, 38], [1.2, 40]], 18), 0, ...RACK), move(rod("y", 1.7, -1.6, 2, 14), 62, 30, FRONT + 13)), [36, -10, 50]);
  const WHEEL = [36, 84, 44];
  add("steering-column", C.steel, join(tube([[28.8, 30, 168], [32, 48, 100]], 1.2, 12), tube([[32, 48, 100], [36, 71, 72], [WHEEL[0], WHEEL[1] - 1.4, WHEEL[2] + 3]], 1.6, 12), move(rod("x", 2.2, -2, 2, 14), 32, 48, 100)), [0, 0, -20]);
  add("rear-subframe", C.dark, join(
    [-113, -158].map((z) => tube(curve([[-34, 30, z], [-20, 26, z], [0, 25.6, z], [20, 26, z], [34, 30, z]]), 2.6, 12)),
    [-1, 1].map((s) => join(tube(curve([[s * 34, 30, -113], [s * 30, 28.4, REAR], [s * 34, 30, -158]]), 2.4, 12), [-113, -158].map((z) => move(join(rod("y", 2.6, 30, 40, 18), rod("y", 3.8, 34, 38, 20)), s * 34, 0, z)))),
    box(-9, 9, 25, 28, -159, -147, 0.8),
  ), [0, -34, -20]);
  pair("rear-arm", C.steel, join(
    extrude("y", rounded([[31, -121], [36, -121], [65, -131], [66, -142], [60, -148], [56, -159], [44, -160], [31, -155]], 2.4), 23.4, 25.8, [circle(4.4, 18, 42, -138)]),
    [-123, -152].map((z) => move(pipe("z", 1, 2.6, -3, 3, 18), 32, 25, z)),
    tube([[31, 39.6, -128], [48, 41.4, -129.4], [63, 43, -132]], 1.2, 12),
  ), [44, -40, -20]);
  pair("hub-carrier", C.mid, join(box(62, 67, 23.4, 46, REAR - 4, REAR + 4, 1.4), box(59, 65, 40, 45, REAR + 2, REAR + 8, 1), box(60, 65, 24, 30, REAR - 12, REAR - 3, 1)), [58, -8, -14]);
  pair("spring", C.blue, move(tube(coil(5.4, 26.6, 43.4, 5), 0.75, 8), 50, 0, -152), [30, 14, -10]);
  pair("rear-damper", C.ink, move(tip(join(rod("y", 2.4, 27, 48, 22), rod("y", 1, 48, 68, 12), rod("y", 2.4, 67, 69, 18)), -4), 59, 0, REAR - 9), [50, 14, -26]);

  /* ---------- Drive, fuel, exhaust ---------- */
  const boot = (x0, x1) => { const n = 9; return lathe("x", steps(0, 1, n).map((t, i) => [2 + 2.7 * t + (i % 2 ? 0.7 : 0), x0 + (x1 - x0) * t]), 24); };
  // Rear axle: the differential between two axle shafts
  for (const s of [1, -1]) {
    const run = (shape) => move(s > 0 ? shape : mirror(shape), 0, H, REAR), inner = 10;
    add("axle-shaft", C.steel, run(rod("x", 1.4, inner, 62, 18)), [s * 26, -52, -20]);
    add("cv-joint", C.ink, run(join(boot(inner + 13, inner + 4), boot(46, 55))), [s * 44, -52, -20]);
    add("cv-joint", C.steel, run(join(rod("x", 4.4, inner, inner + 4, 24), rod("x", 4.7, 55, 61, 24))), [s * 44, -52, -20]);
  }
  const DIFF = [0, -58, -20];
  add("differential", C.light, move(join(
    lathe("x", [[0, -10], [4, -10], [4.6, -7.4], [8.4, -5], [9.4, -1.6], [9.4, 1.6], [8.4, 5], [4.6, 7.4], [4, 10], [0, 10]], 36),
    lathe("z", [[8, 3], [7, 8], [4.8, 13], [3.8, 19], [0, 19]], 30),
  ), 0, H, REAR), DIFF);
  add("differential", C.dark, move(join(lathe("z", [[0, -11.6], [6, -11], [9, -8.6], [9.4, -5], [9.4, -3.4], [0, -3.4]], 36), arc(0, 0, 8.4, 0, 315, 7).map(([x, y]) => move(rod("z", 0.7, -9.8, -8, 8), x, y, 0))), 0, H, REAR), DIFF);
  // The drive shaft comes in two halves, sloping down a little to the rear
  const PROP = (z) => 37 - (40 - z) * 0.0225, SHAFT = [0, -66, 0];
  const run = (from, to, r) => tube([[0, PROP(from), from], [0, PROP(to), to]], r, 24);
  add("drive-shaft", C.steel, join(run(34, -30, 3.2), run(-40, -110, 3.2), run(-30, -33, 1.6)), SHAFT);
  add("center-bearing", C.ink, join(move(pipe("z", 3.3, 5.4, -24, -19, 28), 0, PROP(-21.5), 0), box(-10, 10, 39.6, 41, -25, -18, 0.5)), [0, -50, 0]);
  const joint = (z) => move(join(box(-3, 3, -1.1, 1.1, 1.4, 5.4, 0.5), box(-1.1, 1.1, -3, 3, -5.4, -1.4, 0.5), rod("x", 0.9, -3.4, 3.4, 14), rod("y", 0.9, -3.4, 3.4, 14),
    [-1, 1].map((s) => join(box(s * 2.6 - 0.5, s * 2.6 + 0.5, -1.3, 1.3, -1, 4), box(-1.3, 1.3, s * 2.6 - 0.5, s * 2.6 + 0.5, -4, 1))), rod("z", 3.4, 4.6, 5.6, 22), rod("z", 3.4, -5.6, -4.6, 22)), 0, PROP(z), z);
  add("u-joint", C.copper, join([37.6, -35.4, -113.6].map(joint)), [0, -78, 0]);
  add("shift-linkage", C.navy, join(tube([[1.4, 44.6, 66], [1.4, 47, 58], [1.4, 47, 38]], 0.7, 10), box(-1.6, 2.4, 45.8, 48.2, 36, 40, 0.4), box(-1, 3, 43, 46, 64, 68, 0.4)), [0, 26, 0]);

  const PIPE = -11; // the exhaust runs beside the drive shaft
  const pleats = move(lathe("z", steps(0, 1, 12).map((t, i) => [2.4 + (i % 2 ? 0.8 : 0), 114 - 11 * t]), 22), -15, 22.4, 0);
  add("front-pipe", C.iron, join(tube(curve([[-16, 38.6, 127.2], [-16.4, 31, 126.4], [-16.6, 25.6, 122], [-15, 22.6, 114]]), 2.2, 16), pleats, tube(curve([[-15, 22.4, 103], [-13.4, 22.2, 97], [PIPE, 22, 88]]), 2.2, 16)), [0, -84, 20]);
  add("catalytic-converter", C.mid, move(lathe("z", [[2.3, 88], [5.8, 82], [5.8, 60], [2.3, 54]], 32), PIPE, 22, 0), [0, -84, 8]);
  add("resonator", C.mid, move(lathe("z", [[2.3, 24], [5.3, 20], [5.3, -14], [2.3, -18]], 28), PIPE, 21, 0), [0, -84, 0]);
  add("exhaust-pipe", C.iron, join(tube([[PIPE, 22, 54], [PIPE, 21, 24]], 2.2, 16), tube(curve([[PIPE, 21, -18], [PIPE, 19.6, -40], [-12, 19.2, -66], [-14, 19.2, -100], [-20, 19.2, -126], [-30, 19.2, -149], [-40, 20.6, -163], [-46, 26, -175], [-49, 31, -185]]), 2.2, 16)), [0, -84, -8]);
  const can = rounded([[-10, -6], [10, -6], [10, 6], [-10, 6]], 5);
  add("muffler", C.mid, move(extrude("z", can, -216, -184), -50, 32, 0), [-14, -84, -34]);
  add("tailpipe", C.light, move(join(tube([[0, 0, -216], [0, -1.6, -226], [0, -2.4, -240]], 2.4, 16), pipe("z", 2.6, 3.4, -243, -232, 26)), -47, 32.6, 0), [-14, -84, -62]);
  add("heat-shield", C.light, join(skin(steps(88, 52, 8).map((z) => arc(PIPE, 22, 6.9, 0, 180, 14).map(([x, y]) => [x, y, z]))), skin(steps(26, -20, 6).map((z) => arc(PIPE, 21, 6.5, 0, 180, 14).map(([x, y]) => [x, y, z])))), [0, -56, 4]);
  // The tank straddles the drive shaft: a half on each side, joined over the top
  add("fuel-tank", C.black, join([-1, 1].map((s) => join(extrude("y", rounded([[s * 10.6, -65], [s * 48, -65], [s * 48, -98], [s * 10.6, -98]], 4), 24.4, 37), box(Math.min(s * 14, s * 44), Math.max(s * 14, s * 44), 37, 38.4, -94, -69, 3))), box(-15, 15, 38.2, 40.6, -92, -71, 1)), [16, -30, -24]);
  add("fuel-pump", C.blue, move(join(rod("y", 5.6, 38.4, 39.8, 28), rod("y", 3.4, 25, 38.4, 22), rod("y", 0.7, 39.8, 41, 10)), 30, 0, -81), [16, -4, -24]);
  add("filler-neck", C.steel, join(tube(curve([[46, 33, -84], [54, 44, -94], [62, 65, -106], [69, 76, -128], [76, 79.6, -150], [81, 79, -167]]), 2, 14), move(rod("x", 3, 81, 83, 20), 0, 79, -167.4)), [46, 0, -34]);
  add("fuel-line", C.amber, join(tube(curve([[32, 40.4, -80], [27, 39.8, -65], [25.6, 30, -62.8], [25.4, 21, -58], [25, 20.6, 0], [25, 20.6, 84], [26, 26, 101], [25, 60, 101.4], [18, 68, 107], [12.7, 68, 120]]), 0.6, 8), tube(curve([[28, 40.4, -78], [24, 39.6, -65], [23, 30, -62.8], [22.8, 21, -58], [22.4, 20.6, 0], [22.4, 20.6, 84], [23.4, 26, 101], [22.6, 57, 101.6]]), 0.45, 8)), [16, -48, 0]);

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
  add("heater", C.plastic, join(box(-20, 14, 53, 67, 66, 90, 3), move(rod("x", 7.4, -34, -20, 28), 0, 59.6, 78), box(-6, 0, 66, 72, 70, 80, 1)), [0, 24, 40]);
  add("glovebox", C.dark, join(block([[56, 73], [60, 60], [78, 60], [78, 73]], -58, -24, 2.5), box(-45, -37, 69, 70.4, 54.4, 57, 0.3)), [-12, 30, 2]);
  add("airbag", C.cream, box(-54, -28, 86, 90.2, 70, 82, 2), [-12, 66, 26]);
  add("console", C.black, join(box(-10, 10, 52.8, 56, 14, 60, 1.4), box(-9, 9, 44.4, 58, -26, 18, 3), box(-10, 10, 54, 67, 53, 63, 2)), [0, 10, 0]);
  add("console", C.plastic, join([24.5].map((z) => join(move(pipe("y", 3.4, 4.2, 56, 56.8, 24), -4.6, 0, z), move(pipe("y", 3.4, 4.2, 56, 56.8, 24), 4.6, 0, z)))), [0, 10, 0]);
  add("gear-lever", C.light, tube([[0, 47, 38], [0, 66, 35]], 0.8, 12), [0, 34, 0]);
  add("gear-lever", C.ink, join(move(lathe("y", [[0, 64.6], [2, 65], [2.7, 68], [2, 70.6], [0, 71]], 22), 0, 0, 35), move(lathe("y", [[5, 56], [3.6, 58], [2, 61.4], [1, 62.4]], 20), 0, 0, 37)), [0, 34, 0]);
  add("handbrake", C.light, join(tube([[0, 57, -14], [0, 62, 0]], 1, 12), tube([[0, 62, 0], [0, 65.4, 10]], 1.7, 12)), [0, 34, -12]);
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
    [-1, 0, 1].map((k) => block([[-66, 43], [-65, 51], [-74, 55], [-112, 50], [-112, 46.8], [-101, 43]], k * 37.8 - 18.7, k * 37.8 + 18.7, 4)),
    [-1, 0, 1].map((k) => block([[-104, 48.4], [-112, 47.2], [-122, 78], [-128, 100], [-120, 104], [-115, 80]], k * 36.6 - 18, k * 36.6 + 18, 4)),
  ), [0, 30, -30]);
  const strap = (path, w) => skin(curve(path).map(([x, y, z]) => [[x, y, z - w], [x, y, z + w]]));
  pair("seat-belt", C.ink, join(strap([[74, 42, -30], [71, 92, -30.4], [66.4, 110, -30.6]], 2.2), skin(curve([[66.4, 110, -30.6], [54, 105, -30], [42, 84, -21], [26, 62, -9], [17, 56, -8]]).map(([x, y, z]) => [[x - 1.6, y - 1.6, z], [x + 1.6, y + 1.6, z]])), box(68, 74, 38, 46, -36, -26, 1)), [38, 34, 0]);
  pair("seat-belt", C.red, box(14.6, 18, 50, 57, -10, -6, 0.5), [38, 34, 0]);
  pair("seat-belt", C.ink, join(skin(curve([[60, 105, -131], [56, 100, -119], [44, 80, -111], [28, 60, -100], [22, 53, -98]]).map(([x, y, z]) => [[x - 1.6, y - 1.6, z], [x + 1.6, y + 1.6, z]])), box(56, 64, 101, 106, -138, -130, 1)), [26, 34, -30]);
  const mat = (y) => [[-68, 25.4], [-68, 27], [-21.4, 27], [-18.4, y - 9.6], [-13.6, y + 1.2], [13.6, y + 1.2], [18.4, y - 9.6], [21.4, 27], [68, 27], [68, 25.4], [20.8, 25.4], [17.8, y - 9.8], [13.2, y + 0.3], [-13.2, y + 0.3], [-17.8, y - 9.8], [-20.8, 25.4]];
  add("carpet", C.seatDark, join(extrude("z", mat(43), -58, 30), extrude("z", mat(52), 30, 90)), [0, -16, 0]);
  add("parcel-shelf", C.black, extrude("y", rounded([[-66, -128], [66, -128], [61, -158.6], [32, -165.4], [-32, -165.4], [-61, -158.6]], 3), 97, 98.6), [0, 48, -44]);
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
  add("rear-camera", C.ink, join(box(-3, 3, 85.6, 88.4, -241.4, -237, 0.6), move(rod("z", 0.9, -242, -241.4, 14), 0, 87, 0)), [0, 30, -110], TRUNK);
  add("antenna", C.ink, extrude("x", rounded([[-88, 139.6], [-74, 141.6], [-84, 146.4], [-87, 146.4]], 1), -1.1, 1.1), [0, 116, -6]);
  const loom = (path, r = 0.7) => tube(curve(path), r, 8);
  add("wiring", C.copper, join(
    loom([[-58, 69, 116], [-48, 50, 99], [-20, 58, 93], [20, 58, 92], [52, 52, 92], [60, 29, 80], [62, 28.6, 0], [60, 29, -88], [54, 48, -99], [53, 74, -132], [54, 75, -165], [60, 78, -214]], 0.9),
    loom([[-58, 69, 116], [-46, 60, 140], [-49, 50, 176], [-56, 58, 206]]), loom([[-49, 50, 176], [-30, 60, 209], [0, 66, 211], [36, 60, 209], [56, 58, 206]]),
    loom([[-58, 74, 112], [-30, 75, 103], [-6, 64, 101]]), loom([[-20, 58, 93], [-10, 74, 88], [4, 82, 74]]), loom([[60, 29, -30], [34, 28.4, -33], [22, 29.4, -34], [16.6, 40, -34], [11, 45, -34], [-11, 45, -34], [-16.6, 40, -34], [-22, 29.4, -34], [-34, 28.4, -34], [-60, 28.6, -34]]), loom([[60, 78, -214], [30, 62, -222], [-30, 62, -222], [-60, 78, -214]]),
    [30, -40].map((z) => loom([[61, 28.8, z], [70, 40, z + 26 * (z > 0 ? 1 : 0.4)], [74, 56, z + 40 * (z > 0 ? 1 : 0.3)]])),
  ), [0, -30, 0]);
  add("crash-sensor", C.amber, join(box(-4, 4, 52.6, 55.4, 66, 76, 0.6), box(-6, 6, 52.2, 53, 67, 75, 0.4)), [0, 18, 10]);
  return pieces;
};
