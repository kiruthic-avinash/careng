// Shapes for the 3D engine on engine.html and the crankshaft on crankshaft.html: a 16-valve inline-4, in centimetres.
// x runs across the engine (intake side +), y up, z along the crankshaft (front +).
const CRANK = {
  rows: [14.4, 4.8, -4.8, -14.4],    // cylinders 1 to 4
  mains: [19.2, 9.6, 0, -9.6, -19.2], // crank and camshaft bearings
  up: [1, -1, -1, 1],                // which crank pins are at the top
  throwOf: 4.3, end: 20.3,
  color: "#7f949c",
};

// On its own, because crankshaft.html shows it too
const buildCrankshaft = () => {
  const { arc, extrude, rod, move, join } = Solid, { rows, mains, up, throwOf, end } = CRANK;
  const web = (s) => {
    const p = [...arc(0, throwOf, 3, 0, 180, 16), ...arc(0, 0, 7.2, 212, 328, 20)];
    return s > 0 ? p : p.map(([u, v]) => [-u, -v]);
  };
  return join(
    mains.map((z) => rod("z", 2.7, z - 1.3, z + 1.3, 32)),
    rows.map((z, i) => join(
      move(rod("z", 2.28, z - 1.6, z + 1.6, 32), 0, up[i] * throwOf, 0),
      [-1, 1].map((s) => extrude("z", web(up[i]), z + s * 2.45 - 1.05, z + s * 2.45 + 1.05)),
    )),
    rod("z", 1.7, end, 30),
    rod("z", 4.2, -22.6, -end, 40),
  );
};

// On its own, because flywheel.html shows it too: [part, colour, shape]
const buildFlywheel = () => {
  const { circle, teeth, hexagon, extrude, band, lathe, move, join } = Solid;
  return [
    ["flywheel", "#96a6ab", lathe("z", [[0, -23], [4, -23], [4.4, -22.7], [13.6, -22.7], [13.6, -25.4], [12.4, -25.4], [12.2, -25], [7.4, -25], [7.2, -25.4], [5, -25.4], [4.6, -24.6], [0, -24.6]], 64)],
    ["flywheel", "#34474f", join(circle(3, 6).map(([x, y]) => move(extrude("z", hexagon(0.55), -25.2, -24.6), x, y, 0)))],
    ["ring-gear", CRANK.color, band("z", teeth(72, 14, 14.5), circle(13.62, 288), -24.8, -23)],
  ];
};

// add(id, colour, shape, [x, y, z]) - the last value is how far that piece travels when taken apart.
const buildEngine = () => {
  const { arc, circle, rounded, rect, inset, teeth, hexagon, extrude, band, frame, lathe, rod, pipe, box, tray, curve, tube, move, lean, join, wrap, beside } = Solid;
  const C = {
    light: "#d3dcde", mid: "#b4c2c6", grey: "#96a6ab", steel: CRANK.color, dark: "#4b616b", black: "#34474f", ink: "#1c2a30",
    red: "#d22c2c", iron: "#9c6248", rust: "#b5613c", copper: "#d08a4e", blue: "#4f97bd", navy: "#2f6f94", amber: "#f07a1a", cream: "#f6f4ea",
  };
  const pieces = [];
  const add = (id, color, shape, travel) => pieces.push({ id, color, shape, travel });

  const { rows: ROWS, mains: MAINS, up: UP, throwOf: THROW, end: END } = CRANK;
  const SINCE = [0, 180, 540, 360];           // crank degrees since each cylinder fired (order 1-3-4-2)
  const ROD = 14.5;
  const both = (make) => [make(-1), make(1)];

  /* ---------- Block and oil ---------- */
  const boltHoles = (r) => MAINS.flatMap((z) => both((s) => circle(r, 12, 3.4 * s, z)));
  const coolantHoles = ROWS.flatMap((z) => both((s) => circle(0.7, 14, 6.2 * s, z)));
  const bores = (r) => ROWS.map((z) => circle(r, 40, 0, z));
  const deck = rect(-8.2, 8.2, -END, END, 1.2);
  const saddle = arc(0, 0, 2.95, 180, 0, 20);
  const wall = [[-8.6, 7], [-8.6, 0], ...saddle, [8.6, 0], [8.6, 7]];
  const endWall = [[-8.6, 7], [-8.6, -6], [-5.6, -6], [-5.6, 0], ...saddle, [5.6, 0], [5.6, -6], [8.6, -6], [8.6, 7]];
  add("block", C.grey, join(
    extrude("y", deck, 8, 22, [...bores(4.55), ...boltHoles(0.5), ...coolantHoles]),
    extrude("y", rect(-9.6, 9.6, -END, END, 0.6), 7, 8, bores(4.55)),
    both((s) => box(9.1 * s - 0.5, 9.1 * s + 0.5, -6, 7, -END, END)),
    both((s) => box(9.9 * s - 0.3, 9.9 * s + 0.3, -6, -5.2, -END, END)),
    MAINS.map((z) => extrude("z", Math.abs(z) > 19 ? endWall : wall, z - 1.1, z + 1.1)),
    ROWS.flatMap((z) => both((s) => box(8.5 * s - 0.4, 8.5 * s + 0.4, 8, 20.5, z - 0.45, z + 0.45))),
    move(rod("x", 2.7, 9.6, 10.2), 0, 2, 8), // seat for the oil filter
  ), [0, 0, 0]);
  add("liner", C.light, join(ROWS.map((z) => move(pipe("y", 4.3, 4.55, 8, 22, 40), 0, 0, z))), [0, 9, 0]);
  add("core-plug", C.copper, join([9.6, 0, -9.6].map((z) => move(lathe("x", [[0, -8.25], [1.2, -8.25], [1.3, -8.6], [1.6, -8.6], [1.6, -8.1]]), 0, 14, z))), [-9, 0, 0]);
  add("crank-seal", C.black, pipe("z", 1.72, 2.25, 25, 25.9), [0, 0, 46]);
  add("crank-seal", C.black, pipe("z", 4.22, 5.5, -21.4, -END, 40), [0, 0, -7]);
  const pan = (d) => rect(-10.2 + d, 10.2 - d, -END + d, 25.8 - d, 1.2); // sump outline, d further in
  add("sump-gasket", C.navy, band("y", pan(0), pan(1.6), -6.25, -6), [0, -72, 0]);
  add("sump", C.dark, join(
    band("y", pan(0), pan(1.6), -7, -6.25),
    tray(pan(0.7), -6.9, pan(2), -15),
    tray(pan(1.6), -6.3, pan(2.6), -14.5),
    [-12, -4, 4, 12].map((z) => box(-7, 7, -15.35, -15, z - 0.4, z + 0.4)),
  ), [0, -76, 0]);
  add("drain-plug", C.copper, move(join(rod("y", 1.4, -15.6, -15.3), extrude("y", hexagon(1.1), -16.6, -15.6), rod("y", 0.6, -15.3, -13.8)), -4, 0, -15), [0, -81, 0]);
  add("oil-pickup", C.steel, join(
    move(lathe("y", [[0, -13.9], [2.4, -13.9], [2.4, -13.3], [0.8, -12.4], [0, -12.4]]), 0, 0, 15),
    tube(curve([[0, -12.6, 15], [0, -10.9, 16.2], [1.4, -9.8, 18.5], [3, -9.3, 20.6], [3, -8, 22.6], [3, -4, 23.4]]), 0.75, 12),
  ), [0, -50, 0]);
  add("oil-pump", C.mid, join(
    extrude("z", rounded([[-4.6, -3], [-3, -4.8], [5, -4.8], [5, -1.5], [4.4, 3], [2.4, 4.7], [-2.4, 4.7], [-4.6, 2.6]], 1), 22.6, 24.2, [circle(1.75, 28)]),
    [[-3.6, 2.6], [3.6, 2.6], [-3.4, -3.4], [4, -3.8]].map(([x, y]) => move(extrude("z", hexagon(0.45), 24.2, 24.6), x, y, 0)),
  ), [0, 0, 28]);
  add("oil-pump", C.copper, band("z", teeth(8, 2.7, 3.2), circle(1.75, 32), 24.2, 24.5), [0, 0, 28]);
  add("oil-filter", C.navy, move(join(
    lathe("x", [[0, 10.2], [3.3, 10.2], [3.6, 10.5], [3.6, 17], [3.1, 17.8], [0, 17.8]], 40),
    band("x", teeth(14, 2.5, 2.8), circle(2.1, 56), 17.8, 18.3),
  ), 0, 2, 8), [15, 0, 0]);
  add("dipstick", C.steel, tube(curve([[9.6, 3, -9.6], [10.8, 7, -9.6], [11, 16, -9.6], [11, 36, -9.6]]), 0.4, 10), [12, 6, 0]);
  add("dipstick", C.amber, move(join(rod("y", 0.6, 35.8, 37), move(pipe("x", 0.9, 1.4, -0.3, 0.3, 24), 0, 38.2, 0)), 11, 0, -9.6), [12, 14, 0]);
  add("dipstick", C.light, move(rod("y", 0.18, 24, 36, 8), 11, 0, -9.6), [12, 14, 0]);

  /* ---------- Pistons and crank ---------- */
  const halfRing = (r0, r1, up) => [...arc(0, 0, r1, up ? 0 : 180, up ? 180 : 360, 20), ...arc(0, 0, r0, up ? 180 : 360, up ? 0 : 180, 20)];
  const splitRing = (turn) => [...arc(0, 0, 4.3, 4 + turn, 356 + turn, 48), ...arc(0, 0, 3.85, 356 + turn, 4 + turn, 48)];
  ROWS.forEach((z, i) => {
    const pinY = UP[i] * THROW, wrist = pinY + ROD, at = (shape, y) => move(shape, 0, y, z);
    const groove = (y) => [[4.22, y + 0.17], [3.8, y + 0.17], [3.8, y - 0.17], [4.22, y - 0.17]];
    add("piston", C.light, at(join(
      lathe("y", [[0, 2.7], [2.7, 2.7], [3, 3], [4.22, 3], ...groove(2.42), ...groove(1.75), ...groove(1), [4.22, -2.6], [3.75, -2.6], [3.75, 0.2], [0, 0.2]], 48),
      both((s) => move(pipe("z", 1.12, 1.6, -0.25, 0.25, 24), 0, 0, 4.05 * s)),
    ), wrist), [0, -29, 0]);
    add("piston", C.ink, at(join(both((s) => rod("z", 1.12, 4.2 * s - 0.05, 4.2 * s + 0.05))), wrist), [0, -29, 0]);
    [[2.42, 20, -24.2], [1.75, 200, -25.6]].forEach(([y, turn, down]) => add("compression-ring", C.steel, at(extrude("y", splitRing(turn), y - 0.13, y + 0.13), wrist), [0, down, 0]));
    add("oil-ring", C.copper, at(extrude("y", splitRing(110), 0.85, 1.15), wrist), [0, -26.7, 0]);
    add("wrist-pin", C.steel, at(pipe("z", 0.7, 1.1, -3.7, 3.7, 24), wrist), [0, -32.8, 0]);
    add("rod", C.mid, at(join(
      move(join(
        extrude("z", circle(1.85, 32), -1.1, 1.1, [circle(1.12, 24)]),
        extrude("z", [[-0.8, -1.5], [-1.4, -11.4], [1.4, -11.4], [0.8, -1.5]], -0.35, 0.35),
        both((s) => extrude("z", [[0.75 * s, -1.4], [1.05 * s, -1.4], [1.75 * s, -11.4], [1.3 * s, -11.4]], -0.85, 0.85)),
      ), 0, ROD, 0),
      extrude("z", [[-3.5, 0], ...arc(0, 0, 2.55, 180, 0, 20), [3.5, 0], [3.3, 2.2], [1.7, 3.4], [-1.7, 3.4], [-3.3, 2.2]], -1.2, 1.2),
    ), pinY), [0, -35.8, 0]);
    add("rod-bearing", C.copper, at(extrude("z", halfRing(2.3, 2.54, true), -1.1, 1.1), pinY), [0, -38, 0]);
    add("rod-bearing", C.copper, at(extrude("z", halfRing(2.3, 2.54, false), -1.1, 1.1), pinY), [0, -45, 0]);
    add("rod-cap", C.mid, at(extrude("z", [[-3.5, 0], ...arc(0, 0, 2.55, 180, 360, 20), [3.5, 0], [3.4, -1.7], [2, -3.1], [-2, -3.1], [-3.4, -1.7]], -1.2, 1.2), pinY), [0, -49, 0]);
    add("rod-cap", C.black, at(join(both((s) => move(join(extrude("y", hexagon(0.55), -2.9, -2), rod("y", 0.32, -2, 2.4, 12)), 3 * s, 0, 0))), pinY), [0, -51, 0]);
  });
  add("crankshaft", C.steel, buildCrankshaft(), [0, -41, 0]);
  MAINS.forEach((z) => {
    add("main-bearing", C.copper, extrude("z", halfRing(2.7, 2.94, true), z - 0.95, z + 0.95), [0, -36, 0]);
    add("main-bearing", C.copper, extrude("z", halfRing(2.7, 2.94, false), z - 0.95, z + 0.95), [0, -46, 0]);
    add("main-cap", C.grey, extrude("z", [[-5.5, 0], ...arc(0, 0, 2.95, 180, 360, 20), [5.5, 0], [5.2, -3.6], [3.4, -4.6], [-3.4, -4.6], [-5.2, -3.6]], z - 1.08, z + 1.08), [0, -50, 0]);
    add("main-cap", C.black, move(join(both((s) => move(join(extrude("y", hexagon(0.8), -5.3, -4.1), rod("y", 0.45, -4.1, 4, 12)), 4.2 * s, 0, 0))), 0, 0, z), [0, -52.5, 0]);
  });
  add("thrust-washer", C.copper, join(both((s) => extrude("z", halfRing(2.95, 4, true), s * 1.2 - 0.09, s * 1.2 + 0.09))), [0, -34, 0]);
  buildFlywheel().forEach(([id, color, shape]) => add(id, color, shape, [0, -41, id === "flywheel" ? -14 : -21]));
  add("crank-pulley", C.black, join(
    lathe("z", [[1.72, 26.4], [2.8, 26.4], [2.8, 27], [6.6, 27], [6.6, 27.6], [7.2, 27.6], [7.2, 28], [6.9, 28.1], [6.9, 29.9], [7.2, 30], [7.2, 30.3], [6.2, 30.3], [6.2, 29.4], [3, 29.4], [3, 30.2], [1.72, 30.2]], 56, true),
  ), [0, -41, 12]);
  add("crank-pulley", C.amber, pipe("z", 5.7, 6.2, 29.4, 29.6, 56), [0, -41, 12]);
  add("crank-pulley", C.light, extrude("z", hexagon(1.6), 30.2, 31.4), [0, -41, 16]);

  /* ---------- Balance shafts, under the crankshaft ---------- */
  // A gear on the crankshaft turns the first shaft at twice crank speed, and that one turns the second the other way.
  // The pistons are at the top and bottom of their travel here, so both weights hang straight down.
  const BAL = [3.9, -10.5], far = Math.hypot(...BAL), toward = Math.atan2(BAL[1], BAL[0]) * 180 / Math.PI;
  const gear = (n, r, hole, z, at, tooth) => { // at: the angle where a tooth points, or a gap if tooth is false
    const pitch = 360 / n;
    return lean(band("z", teeth(n, r - 0.2, r + 0.15), circle(hole, n * 4), z - 0.5, z + 0.5), at - (tooth ? 0.34 : 0.84) * pitch);
  };
  const heavy = [[-1, 0.4], ...arc(0, 0, 2.6, 180, 360, 24), [1, 0.4]];
  add("crankshaft", C.steel, gear(48, far * 2 / 3, 5.4, -11.95, toward, true), [0, -41, 0]);
  both((s) => add("balance-shaft", C.amber, move(join(
    rod("z", 0.9, s > 0 ? -12.8 : -10.6, 9.3, 28),
    both((e) => extrude("z", heavy, e * 4.4 - 3.7, e * 4.4 + 3.7)),
  ), BAL[0] * s, BAL[1], 0), [0, -53, 0]));
  add("balance-shaft", C.copper, move(gear(24, far / 3, 0.9, -11.95, toward + 180, false), BAL[0], BAL[1], 0), [0, -53, 0]);
  both((s) => add("balance-shaft", C.copper, move(gear(26, BAL[0], 0.9, -9.8, s > 0 ? 180 : 0, s > 0), BAL[0] * s, BAL[1], 0), [0, -53, 0]));
  const carrier = rounded([[-6.7, -13.5], [6.7, -13.5], [6.7, -9.2], [5.4, -8.6], [2.6, -8.3], [2.6, -4.65], [-2.6, -4.65], [-2.6, -8.3], [-5.4, -8.6], [-6.7, -9.2]], 0.3);
  add("balance-housing", C.mid, join(
    [-8.62, 0, 8.62].map((z) => extrude("z", carrier, z - (z ? 0.32 : 0.5), z + (z ? 0.32 : 0.5), [circle(0.92, 28, ...BAL), circle(0.92, 28, -BAL[0], BAL[1])])),
    box(-7.05, 7.05, -13.9, -13.45, -8.94, 8.94),
    both((s) => box(6.88 * s - 0.17, 6.88 * s + 0.17, -13.45, -10.6, -8.94, 8.94)),
  ), [0, -62, 0]);

  /* ---------- Cylinder head and valves ---------- */
  const TILT = 18, sin = Math.sin(TILT * Math.PI / 180), cos = Math.cos(TILT * Math.PI / 180);
  const FOOT = [2, 23.5], CAM = [FOOT[0] + 12.6 * sin, FOOT[1] + 12.6 * cos]; // valve face centre; camshaft centre
  const HEAD = 32; // how far the head rises when taken apart, enough for the valves to hang clear below it
  const chambers = ROWS.map((z) => circle(4.2, 40, 0, z)), plugHoles = (r) => ROWS.map((z) => circle(r, 24, 0, z));
  add("head-gasket", C.steel, extrude("y", deck, 22, 22.25, [...bores(4.45), ...boltHoles(0.5), ...coolantHoles]), [0, 12.5, 0]);
  const floorPlan = rect(-9.4, 9.4, -END, END, 0.6);
  const camSeat = (s) => arc(CAM[0] * s, CAM[1], 1.27, 180, 360, 14);
  const headTop = CAM[1];
  add("head", C.light, join(
    extrude("y", deck, 22.25, 24.1, [...chambers, ...boltHoles(0.5), ...coolantHoles]),
    extrude("y", deck, 24.1, 28.5, [...plugHoles(1), ...boltHoles(0.5)]),
    extrude("y", floorPlan, 28.5, 29.5, [...plugHoles(1), ...boltHoles(0.5)]),
    both((s) => box(8.95 * s - 0.45, 8.95 * s + 0.45, 29.5, headTop, -END, END)),
    both((e) => extrude("z", [[-8.6, headTop], [-8.6, 29.5], [8.6, 29.5], [8.6, headTop], ...[...camSeat(1)].reverse(), ...[...camSeat(-1)].reverse()], e * 20.15 - 0.15, e * 20.15 + 0.15)),
    MAINS.flatMap((z) => both((s) => extrude("z", [[CAM[0] * s - 1.6, headTop], [CAM[0] * s - 1.6, 29.5], [CAM[0] * s + 1.6, 29.5], [CAM[0] * s + 1.6, headTop], ...[...camSeat(s)].reverse()], z - 0.95, z + 0.95))),
    ROWS.map((z) => move(pipe("y", 1.15, 1.45, 29.5, 40.8, 28), 0, 0, z)),
    ROWS.flatMap((z) => both((s) => both((e) => move(lean(pipe("y", 1.56, 1.74, 6.5, 10.4, 24), -TILT * s), FOOT[0] * s, FOOT[1], z + 1.75 * e)))),
  ), [0, HEAD, 0]);
  const port = rect(-2.3, 2.3, 24.9, 27.7, 1.2);
  add("head", C.ink, join(ROWS.flatMap((z) => both((s) => move(extrude("x", port, 8.21 * s - 0.03, 8.21 * s + 0.03), 0, 0, z)))), [0, HEAD, 0]);
  add("head-bolt", C.black, join(MAINS.flatMap((z) => both((s) => move(join(
    rod("y", 0.46, 12, 29.5, 14), rod("y", 0.95, 29.5, 29.75, 20), extrude("y", hexagon(0.8), 29.75, 30.7),
  ), 3.4 * s, 0, z)))), [0, 45, 0]);

  // How far a cam lobe pushes its valve, and the lobe's outline
  const BASE = 1.6, LIFT = 0.95, REACH = 60;
  const reach = (deg) => {
    const d = Math.abs(((deg + 540) % 360) - 180);
    return BASE + (d < REACH ? LIFT * Math.cos(d / REACH * 90 * Math.PI / 180) ** 2 : 0);
  };
  const lobe = Array.from({ length: 60 }, (_, i) => {
    const r = reach(i * 6), a = i * 6 * Math.PI / 180;
    return [r * Math.cos(a), r * Math.sin(a)];
  });
  const push = (off) => Math.max(...Array.from({ length: 181 }, (_, i) => reach(i - 90 - off) * Math.cos((i - 90) * Math.PI / 180))) - BASE;
  const spin = (points, deg) => points.map(([u, v]) => {
    const a = deg * Math.PI / 180;
    return [u * Math.cos(a) - v * Math.sin(a), u * Math.sin(a) + v * Math.cos(a)];
  });

  [[1, "intake", 1.5, 470, C.blue], [-1, "exhaust", 1.3, 250, C.rust]].forEach(([s, name, R, peak, color]) => {
    const lobes = [];
    ROWS.forEach((row, i) => {
      const off = (((peak - SINCE[i]) / 2 + 540) % 360) - 180; // cam degrees until the lobe points at the valve
      const down = push(off);
      both((e) => {
        const z = row + 1.75 * e, on = (shape, drop = 0) => move(lean(move(shape, 0, -drop, 0), -TILT * s), FOOT[0] * s, FOOT[1], z);
        lobes.push(move(extrude("z", spin(lobe, 270 - TILT * s + off), z - 0.7, z + 0.7), CAM[0] * s, CAM[1], 0));
        add(`${name}-valve`, color, on(lathe("y", [[0, -0.2], [R - 0.15, -0.2], [R, 0], [R, 0.12], [R - 0.35, 0.4], [0.6, 0.9], [0.3, 1.8], [0.3, 10], [0, 10]], 28), down), [0, 17, 0]);
        add("valve-seat", C.copper, on(pipe("y", R - 0.3, R + 0.16, 0.14, 0.6, 28)), [0, 28.5, 0]);
        add("valve-guide", C.copper, on(pipe("y", 0.32, 0.62, 2.2, 6.9, 16)), [0, 42.5, 0]);
        add("stem-seal", C.black, on(pipe("y", 0.32, 0.8, 6.5, 7.5, 16)), [0, 44.5, 0]);
        const top = 9.45 - down, coil = Array.from({ length: 5 * 14 + 1 }, (_, k) => {
          const a = k * 2 * Math.PI / 14;
          return [1.05 * Math.cos(a), 6.5 + (top - 6.5) * k / 70, 1.05 * Math.sin(a)];
        });
        add("valve-spring", C.steel, on(tube(coil, 0.15, 6)), [0, 46.2, 0]);
        add("retainer", C.copper, on(lathe("y", [[0.32, 9.45], [1.25, 9.45], [1.25, 9.7], [0.8, 9.95], [0.32, 9.95]], 24, true), down), [0, 48, 0]);
        add("tappet", C.light, on(lathe("y", [[0, 11], [1.4, 11], [1.5, 10.9], [1.5, 8.9], [1.36, 8.9], [1.36, 10.05], [0, 10.05]], 28), down), [0, 50.5, 0]);
      });
    });
    add(`${name}-cam`, color, join(
      lobes,
      move(join(rod("z", 1, -END, 24.4), MAINS.map((z) => rod("z", 1.25, z - 1.05, z + 1.05, 28))), CAM[0] * s, CAM[1], 0),
    ), [0, 54, 0]);
    MAINS.forEach((z) => {
      const x = CAM[0] * s;
      add("cam-cap", C.mid, move(extrude("z", [[-2, 0], ...arc(0, 0, 1.27, 180, 0, 14), [2, 0], [1.9, 0.9], [1.1, 1.75], [-1.1, 1.75], [-1.9, 0.9]], z - 0.9, z + 0.9), x, CAM[1], 0), [0, 57.5, 0]);
      add("cam-cap", C.black, move(join(both((e) => extrude("y", hexagon(0.32), 0.9, 1.6)).map((b, k) => move(b, k ? 1.6 : -1.6, 0, z))), x, CAM[1], 0), [0, 57.5, 0]);
    });
  });

  // The cam cover is wider at the front, where it also covers the cam sprockets
  const roof = rounded([[-9.4, -END], [9.4, -END], [9.4, 18.6], [12, 20.6], [12, 25.8], [-12, 25.8], [-12, 20.6], [-9.4, 18.6]], 0.9);
  add("cam-cover-gasket", C.navy, frame("y", roof, 0.8, headTop, headTop + 0.25), [0, 60.5, 0]);
  add("cam-cover", C.red, join(
    frame("y", roof, 0.6, headTop + 0.25, 41.4),
    extrude("y", inset(roof, 0.25), 41.4, 42, [...plugHoles(1.5), circle(1.8, 28, -6, 0)]),
    both((s) => box(3.6 * s - 0.35, 3.6 * s + 0.35, 42, 42.5, -18.5, 23, 0.3)),
    both((s) => box(7.6 * s - 0.35, 7.6 * s + 0.35, 42, 42.5, s > 0 ? -8 : 4, 23, 0.3)),
  ), [0, 63, 0]);
  add("filler-cap", C.ink, move(join(rod("y", 1.7, 41.2, 42), band("y", teeth(16, 2.1, 2.35), circle(1.2, 64), 42, 43.2), rod("y", 2.1, 42.1, 43.1), box(-1.7, 1.7, 43.1, 43.9, -0.4, 0.4, 0.2)), -6, 0, 0), [0, 73, 0]);
  add("breather", C.black, move(join(rod("y", 1.1, 42, 43.2), tube(curve([[0, 43, 0], [0, 44.4, 0], [1.2, 45.2, 0], [3.4, 45.2, 0]]), 0.6, 12), move(pipe("x", 0.5, 0.8, 2.8, 3.4, 16), 0, 45.2, 0)), 6, 0, -13), [0, 71, 0]);
  ROWS.forEach((z) => {
    add("spark-plug", C.cream, move(lathe("y", [[0, 27.6], [0.62, 27.6], [0.55, 28.4], [0.45, 30.6], [0, 30.6]], 20), 0, 0, z), [0, 80, 0]);
    add("spark-plug", C.steel, move(join(rod("y", 0.62, 24, 26.2, 20), rod("y", 0.85, 26.2, 26.5, 20), extrude("y", hexagon(0.92), 26.5, 27.6), rod("y", 0.12, 23.6, 24, 8), box(-0.1, 0.62, 23.15, 23.3, -0.14, 0.14), box(0.48, 0.62, 23.3, 24, -0.14, 0.14), rod("y", 0.28, 30.6, 31.3, 14)), 0, 0, z), [0, 80, 0]);
    add("ignition-coil", C.black, move(join(rod("y", 0.95, 29.6, 38), rod("y", 1.1, 38, 42.1)), 0, 0, z), [0, 83, 0]);
    add("ignition-coil", C.ink, move(join(box(-2.1, 2.1, 42.1, 44.6, -1.5, 1.5, 0.4), box(2.1, 3.5, 42.6, 44, -0.8, 0.8, 0.2), box(-3.4, -2.1, 42.1, 42.5, -0.8, 0.8, 0.3)), 0, 0, z), [0, 83, 0]);
  });

  /* ---------- Timing, at the front ---------- */
  const loop = wrap([[0, 0, 2.4], [CAM[0], CAM[1], 4.8], [-CAM[0], CAM[1], 4.8]], 0.55);
  add("crank-sprocket", C.steel, band("z", teeth(16, 2.05, 2.5), circle(1.72, 64), 21.2, 21.8), [0, 0, 11]);
  both((s) => {
    const put = (shape) => move(shape, CAM[0] * s, CAM[1], 0);
    add("cam-sprocket", C.steel, put(band("z", teeth(32, 4.4, 4.85), circle(1.02, 128), 21.2, 21.8)), [0, 0, 11]);
    add("cam-sprocket", s > 0 ? C.blue : C.rust, put(join(
      extrude("z", rounded(teeth(5, 3.1, 3.8), 0.4), 21.9, 23.8, [circle(1.02, 24)]),
      extrude("z", hexagon(0.9), 24.4, 25),
    )), [0, 0, 11]);
  });
  const joints = loop.filter((_, i) => i % 2 === 0);
  const plate = extrude("z", [...arc(0.5, 0, 0.36, -90, 90, 5), ...arc(-0.5, 0, 0.36, 90, 270, 5)], -0.06, 0.06);
  add("timing-chain", C.black, join(joints.map(({ p, n }, i) => {
    const next = joints[(i + 1) % joints.length].p, out = i % 2 ? 0.36 : 0.48; // every other link sits outside its neighbours
    const link = lean(plate, Math.atan2(next[1] - p[1], next[0] - p[0]) * 180 / Math.PI), x = (p[0] + next[0]) / 2, y = (p[1] + next[1]) / 2;
    return [move(link, x, y, 21.5 - out), move(link, x, y, 21.5 + out), move(rod("z", 0.24, 21.05, 21.95, 8), p[0], p[1], 0)];
  })), [0, 0, 20]);
  // Rails along the straight runs: the first straight is on the intake side, the last on the exhaust side
  const run = (from, to) => {
    const line = loop.filter(({ p, n }) => p[1] > from && p[1] < to && Math.abs(n[1]) < 0.35 && Math.abs(p[0]) > 2.3);
    return [line.filter(({ p }) => p[0] > 0), line.filter(({ p }) => p[0] < 0)];
  };
  const bow = (path) => (i) => 0.5 + 0.35 * (2 * i / (path.length - 1) - 1) ** 2;
  const [right, left] = run(4.5, 28);
  add("chain-guide", C.navy, band("z", beside(right, (i) => bow(right)(i) + 0.75), beside(right, bow(right)), 20.9, 22.1, false), [0, 0, 11]);
  add("tensioner-arm", C.navy, band("z", beside(left, (i) => bow(left)(i) + 0.95 - 0.3 * Math.abs(2 * i / (left.length - 1) - 1)), beside(left, bow(left)), 20.9, 22.1, false), [0, 0, 11]);
  const mid = left[Math.floor(left.length * 0.5)], angle = Math.atan2(mid.n[1], mid.n[0]) * 180 / Math.PI;
  add("chain-tensioner", C.mid, move(lean(join(rod("x", 0.5, 1.45, 2.2, 16), rod("x", 0.95, 2.2, 3.8, 24), box(2.4, 3.6, -1.5, 1.5, -0.6, 0.6)), angle), mid.p[0], mid.p[1], 21.5), [-7, 0, 11]);
  const cover = rounded([[-9.6, -6], [9.6, -6], [9.6, 12], [12, 26], [12, headTop], [-12, headTop], [-12, 26], [-9.6, 12]], 0.9);
  add("timing-cover", C.mid, join(
    frame("z", cover, 0.6, END, 25.2),
    extrude("z", cover, 25.2, 25.8, [circle(2.26, 32)]),
    pipe("z", 2.26, 3, 25.8, 26.2),
    both((s) => extrude("z", [[3 * s, 24], [3.5 * s, 24], [3.5 * s, 34], [3 * s, 34]], 25.8, 26.2)),
    [[-8.7, -4], [8.7, -4], [8.7, 9], [11, 24], [11, 34], [-11, 34], [-11, 24]].map(([x, y]) => move(extrude("z", hexagon(0.5), 25.8, 26.3), x, y, 0)),
  ), [0, 0, 40]);
  both((s) => {
    const put = (shape) => move(shape, 6.4 * s, 30.5, 0);
    add("vvt-solenoid", C.black, put(join(rod("z", 1.15, 25.8, 28.6), box(-0.7, 0.7, 1, 2, 26.4, 28.2, 0.2))), [0, 0, 48]);
    add("vvt-solenoid", C.copper, put(rod("z", 0.6, 24.2, 25.8, 16)), [0, 0, 48]);
  });

  /* ---------- Air, fuel and exhaust ---------- */
  const ports = ROWS.map((z) => rect(z - 2.3, z + 2.3, 24.9, 27.7, 1.2));
  const face = rect(-19, 19, 24, 28.4, 1);
  add("intake-gasket", C.amber, extrude("x", face, 8.24, 8.44, ports), [7, HEAD, 0]);
  add("intake-manifold", C.dark, join(
    extrude("x", face, 8.44, 9.3),
    ROWS.map((z) => tube(curve([[9.2, 26.3, z], [11.8, 26.1, z], [15, 27, z], [17.6, 29.2, z], [18.8, 31.6, z]]), 1.7, 18)),
    move(lathe("z", [[0, -18.6], [2.2, -18.6], [3.2, -17.8], [3.4, -16.8], [3.4, 16.8], [3.2, 17.8], [2.9, 18.4], [0, 18.4]], 36), 19.5, 33, 0),
    ROWS.map((z) => move(pipe("z", 3.4, 3.65, z - 0.5, z + 0.5, 36), 19.5, 33, 0)),
  ), [21, HEAD, 0]);
  const throttle = (shape) => move(shape, 19.5, 33, 0);
  add("throttle-body", C.light, throttle(join(
    extrude("z", rounded([[-3.6, -3.6], [3.6, -3.6], [3.6, 3.6], [-3.6, 3.6]], 0.9), 18.4, 19.1, [circle(2.5, 32)]),
    pipe("z", 2.5, 3, 19.1, 23.4, 36),
    move(rod("x", 0.3, -3.4, 3.4, 12), 0, 0, 21.4),
  )), [21, HEAD, 12]);
  add("throttle-body", C.copper, throttle(move(extrude("z", circle(2.45, 32), -0.08, 0.08), 0, 0, 21.4)), [21, HEAD, 12]);
  add("throttle-body", C.ink, throttle(box(3, 5.4, -2, 2.4, 19.4, 23, 0.5)), [21, HEAD, 12]);
  add("fuel-rail", C.light, join(
    move(rod("z", 0.75, -17.5, 17.5), 12.95, 31.3, 0),
    ROWS.map((z) => move(lean(rod("y", 0.85, -1.2, 0), -37), 12.95, 31.3, z)),
    move(join(rod("z", 0.5, 17.5, 19, 16), extrude("z", hexagon(0.9), 17.5, 18.2)), 12.95, 31.3, 0),
  ), [15, HEAD + 10, 0]);
  ROWS.forEach((z) => {
    const put = (shape) => move(lean(shape, -37), 10.3, 27.8, z);
    add("injector", C.navy, put(join(rod("y", 0.62, 1, 2.6, 18), box(-1.6, -0.5, 1.4, 2.4, -0.45, 0.45, 0.1))), [13, HEAD + 5, 0]);
    add("injector", C.steel, put(join(rod("y", 0.36, -0.6, 1, 16), rod("y", 0.45, 2.6, 3.4, 16))), [13, HEAD + 5, 0]);
  });
  add("exhaust-gasket", C.steel, extrude("x", face, -8.44, -8.24, ports), [-7, HEAD, 0]);
  add("exhaust-manifold", C.iron, join(
    ROWS.map((z) => extrude("x", rect(z - 3.1, z + 3.1, 24, 28.4, 1), -9.3, -8.44)),
    ROWS.map((z) => tube(curve([[-9.2, 26.3, z], [-12, 26.2, z * 0.97], [-14.6, 24.4, z * 0.74], [-15.8, 21, z * 0.34], [-16, 18.4, z * 0.1]]), (t) => 1.7 - 0.25 * t, 16)),
    move(lathe("y", [[0, 16.6], [2.9, 16.6], [2.9, 17.3], [2.2, 17.6], [2.4, 19.6], [0, 20.4]], 28), -16, 0, 0),
  ), [-17, HEAD, 0]);
  const scroll = (z, r0, r1, turn) => tube(Array.from({ length: 41 }, (_, i) => {
    const a = (turn + i * 8.4) * Math.PI / 180, r = 2.9 + (r0 + (r1 - r0) * i / 40) * 0.75;
    return [-16 + r * Math.cos(a), 10.6 + r * Math.sin(a), z];
  }), (t) => r0 + (r1 - r0) * t, 14);
  const TURBO = [-26, 10, 0], hub = (shape) => move(shape, -16, 10.6, 0);
  add("turbo", C.iron, join(
    scroll(-3.4, 0.7, 1.75, 120),
    hub(rod("z", 3.1, -4.6, -2, 36)),
    move(lathe("y", [[0, 16.6], [2.9, 16.6], [2.9, 15.9], [1.9, 15.6], [1.7, 13], [0, 13]], 28), -16, 0, -0.6),
    tube(curve([[-16, 10.6, -4.4], [-16, 10.6, -7], [-16, 8.8, -9.6], [-16, 5.4, -10.6], [-16, 1, -10.8]]), 2.2, 20),
  ), TURBO);
  add("turbo", C.dark, hub(join(rod("z", 2, -2, 2.2, 28), rod("y", 0.6, 1.8, 3, 14), rod("y", 0.8, -3.2, -1.8, 14))), TURBO);
  add("turbo", C.light, join(
    scroll(3.8, 0.7, 1.7, 40),
    hub(rod("z", 3.1, 2.2, 4.8, 36)),
    hub(pipe("z", 2.05, 2.5, 4.8, 8.6, 32)),
    tube([[-11.99, 11.75, 3.8], [-12.4, 13.4, 3.8], [-13.2, 15.6, 3.8]], 1.7, 14),
  ), TURBO);
  add("turbo", C.copper, hub(join(band("z", teeth(9, 0.7, 1.95), circle(0.3, 36), 5, 6.6), rod("z", 0.5, 5, 7.4, 14))), TURBO);
  add("oxygen-sensor", C.copper, move(join(extrude("x", hexagon(0.9), -19.4, -18.2), rod("x", 0.55, -21.4, -19.4, 16)), 0, 5, -10.6), [-34, 10, 0]);
  add("oxygen-sensor", C.ink, tube(curve([[-21.2, 5, -10.6], [-23, 5, -10.6], [-24.4, 6.4, -10.6], [-24.6, 9, -10.6]]), 0.35, 10), [-34, 10, 0]);

  /* ---------- Belt, cooling and electrics ---------- */
  const PULLEYS = { crank: [0, 0, 6.9], tensioner: [11.4, -1, 2.6], alternator: [17, 12, 2.7], pump: [-7, 17, 4.2], aircon: [-16, 0, 4.6] };
  const belt = wrap(Object.values(PULLEYS), 1.2);
  add("drive-belt", C.ink, band("z", beside(belt, 0.45), beside(belt, 0.02), 28.15, 29.85), [0, 0, 62]);
  const pulley = (name, from = 27.8) => {
    const [x, y, r] = PULLEYS[name];
    return move(lathe("z", [[0, from], [r + 0.3, from], [r + 0.3, 28.1], [r, 28.15], [r, 29.85], [r + 0.3, 29.9], [r + 0.3, 30.2], [r - 0.6, 30.2], [r - 0.6, 29.5], [1.2, 29.5], [1.2, 30.4], [0, 30.4]], 40), x, y, 0);
  };
  add("belt-tensioner", C.steel, pulley("tensioner"), [9, 0, 50]);
  add("belt-tensioner", C.black, join(move(rod("z", 1.6, 25.9, 27.8), 11.4, -1, 0), extrude("z", rounded([[7.6, -3.4], [9.4, -4], [12.8, -1.2], [11.6, 0.8], [8.4, -1]], 0.6), 25.9, 27.2)), [9, 0, 50]);
  const alternator = (shape) => move(shape, 17, 12, 0), ALT = [16, 0, 14];
  add("alternator", C.light, join(
    alternator(lathe("z", [[0, 16], [3.6, 16], [5, 17.2], [5, 19.6], [4.7, 19.8], [4.7, 22.8], [5, 23], [5, 25.6], [3.8, 27], [0, 27]], 40)),
    box(9.6, 13.4, 9, 10.6, 18.4, 20.2), box(9.6, 13.4, 14.4, 16, 18.4, 20.2),
  ), ALT);
  add("alternator", C.ink, alternator(join(Array.from({ length: 14 }, (_, i) => {
    const a = i * 360 / 14, [u, v] = arc(0, 0, 3.7, a, a + 1, 1)[0];
    return move(lean(box(-0.75, 0.75, -0.25, 0.25, 26.2, 26.75), a), u * 0.98, v * 0.98, 0);
  }))), ALT);
  add("alternator", C.steel, join(pulley("alternator"), alternator(rod("z", 0.8, 27, 27.8, 16))), ALT);
  const aircon = (shape) => move(shape, -16, 0, 0), AIR = [-16, 0, 14];
  add("aircon", C.mid, join(
    aircon(lathe("z", [[0, 13], [3.4, 13], [4.2, 13.8], [4.2, 17], [4.45, 17.2], [4.45, 18.2], [4.2, 18.4], [4.2, 25.8], [3.2, 27], [0, 27]], 40)),
    aircon(box(-1.6, 2.6, 3.4, 5.6, 14.6, 19, 0.4)),
    both((s) => aircon(move(rod("y", 0.75, 5.6, 6.3, 16), 0.5 + s * 1.05, 0, 16.8))),
    box(-12.4, -9.6, -2, -0.4, 15, 19), box(-12.4, -9.6, 1.6, 3.2, 15, 19),
  ), AIR);
  add("aircon", C.black, join(pulley("aircon", 27.2), aircon(rod("z", 2.6, 29.5, 30.8, 32))), AIR);
  const pump = (shape) => move(shape, -7, 17, 0), WATER = [0, 0, 51];
  add("water-pump", C.mid, pump(join(
    lathe("z", [[0, 25.8], [3.9, 25.8], [3.9, 26.5], [2.4, 26.9], [1.6, 27.8], [0, 27.8]], 36),
    [30, 100, 170, 240, 310].map((a) => { const [u, v] = arc(0, 0, 3.7, a, a + 1, 1)[0]; return move(join(rod("z", 0.75, 25.8, 26.7, 18), extrude("z", hexagon(0.45), 26.7, 27.1)), u, v, 0); }),
  )), WATER);
  add("water-pump", C.copper, pump(join(rod("z", 0.8, 23.4, 25.8, 16), Array.from({ length: 6 }, (_, i) => lean(box(0.6, 2.4, -0.12, 0.12, 23.6, 25), i * 60)))), WATER);
  add("water-pump", C.steel, pulley("pump"), WATER);
  add("thermostat", C.mid, join(
    extrude("z", rounded([[-3.4, 24.8], [3.4, 24.8], [3.4, 28.2], [1.6, 29.2], [-1.6, 29.2], [-3.4, 28.2]], 0.6), -21.1, -END - 0.02),
    tube(curve([[0, 27, -20.6], [0, 27.2, -22.6], [-1.4, 28.2, -24.6], [-4, 29, -25.4], [-7.4, 29.4, -25.4]]), 1.7, 18),
    move(pipe("x", 1.5, 1.95, -7.6, -7, 24), 0, 29.4, -25.4),
  ), [0, HEAD, -8]);
  add("temp-sensor", C.copper, move(join(extrude("y", hexagon(0.75), 28.4, 29.4), rod("y", 0.5, 29.4, 30.2, 16)), 0, 0, -22.2), [0, HEAD + 6, -8]);
  add("temp-sensor", C.navy, move(box(-0.7, 0.7, 30.2, 31.4, -0.5, 0.5, 0.2), 0, 0, -22.2), [0, HEAD + 6, -8]);
  const starter = (shape) => move(shape, 14.6, 5.9, 0), START = [14, 0, 0];
  add("starter", C.black, starter(join(lathe("z", [[0, -8.4], [2.4, -8.4], [3, -9], [3, -18.6], [0, -18.6]], 32), move(join(rod("z", 1.5, -18.6, -11, 24), rod("z", 0.35, -11, -10, 10)), 0, 4.3, 0))), START);
  add("starter", C.light, starter(join(lathe("z", [[0, -18.6], [3.1, -18.6], [3.1, -20], [1.9, -22], [0, -22]], 32), extrude("z", rounded([[-1.7, 2], [1.7, 2], [1.7, 6], [-1.7, 6]], 0.6), -19.4, -18.6))), START);
  add("starter", C.steel, starter(join(band("z", teeth(10, 1, 1.45), circle(0.4, 40), -24.8, -23), rod("z", 0.5, -25.2, -22, 14))), START);
  add("crank-sensor", C.ink, move(lean(join(rod("y", 0.6, 14.7, 16.6, 16), box(-0.9, 0.9, 16.6, 18.4, -0.7, 0.7, 0.2), box(-2.4, -0.9, 16.8, 17.2, -0.6, 0.6, 0.2)), 31), 0, 0, -23.9), [-6, 9, -9]);
  add("cam-sensor", C.ink, move(join(rod("z", 0.75, -22, -20.2, 18), box(-0.8, 0.8, -0.9, 0.9, -23.6, -22, 0.2), box(0.8, 2, -0.3, 0.3, -21.2, -20.7, 0.1)), -CAM[0], 38.6, 0), [0, 63, -8]);
  add("knock-sensor", C.ink, move(join(pipe("x", 0.6, 1.4, 8.22, 9.6, 24), box(9.7 - 1.1, 9.7 - 0.3, 1.2, 3, -0.6, 0.6, 0.2)), 0, 15, 0), [10, 0, 0]);
  add("knock-sensor", C.copper, move(join(rod("x", 0.6, 8.3, 9.7, 14), extrude("x", hexagon(0.85), 9.6, 10.3)), 0, 15, 0), [10, 0, 0]);
  add("oil-sensor", C.copper, move(extrude("x", hexagon(0.9), 9.6, 10.6), 0, 4.5, 0.6), [9, 0, 0]);
  add("oil-sensor", C.ink, move(join(rod("x", 0.8, 10.6, 12.2, 18), rod("x", 0.25, 12.2, 13, 10)), 0, 4.5, 0.6), [9, 0, 0]);
  return pieces;
};
