// The 3D clutches on transmission.html: a dry clutch from the pedal to the plates, a clutch disc squeezed between flywheel
// and pressure plate, and a wet multi-plate clutch. Every model returns { model, state, pose, ... } like those in
// js/gearboxes.js. Nothing here is drawn spinning, so that the small movements that matter can be seen. The speeds are
// only worked out for the numbers beside the model. What each part does is written in js/clutch-parts.js.
const Clutches = (() => {
  const { COLOR: C, clamp, span, ease, mix, range, polar, quad, splined, sector, coil, turned, gear, meshed, spinZ, shift, stretch, swing, then, finish, arc, circle, extrude, band, rod, pipe, move, join, block, tube } = GearKit;
  const { part, toward, spreadOut, framed, HALF, RPM } = Gearboxes;

  // Parts that press on each other are drawn a hair apart, about 0.03 cm. Two faces in exactly the same place show through each other.

  /* ---------- Pedal to plates ---------- */
  // How far each thing has moved when the pedal is at p, 0 up and 1 on the floor. Lengths in centimetres.
  const PEDAL = { angle: 28, pull: 6.2, bearing: 1.45, play: 0.2, pivot: 8.8, tip: 3.4, edge: 11, fork: 7, low: 10 };
  const linked = (p) => {
    const piston = PEDAL.pull * Math.sin(PEDAL.angle * p * GearKit.RAD), slave = PEDAL.bearing * PEDAL.low / PEDAL.fork * piston / (PEDAL.pull * Math.sin(PEDAL.angle * GearKit.RAD));
    const bearing = slave * PEDAL.fork / PEDAL.low, fingers = Math.max(0, bearing - PEDAL.play), lift = fingers * (PEDAL.edge - PEDAL.pivot) / (PEDAL.pivot - PEDAL.tip);
    return { piston, slave, bearing, fingers, lift, grip: 1 - ease(span(lift, 0.04, 0.3)) };
  };
  const dry = () => {
    const parts = [], add = (...of) => { parts.push({ whole: true, ...part(...of) }); return parts.at(-1); }, cut = (...of) => { const p = add(...of); p.whole = false; return p; };
    const crank = add("Crankshaft", C.shaft, join(rod("z", 2.6, 6, 13), rod("z", 4, 5.4, 6.4)));
    const flywheel = cut("Flywheel", C.shaft, join(turned([[1.6, 3], [14, 3], [14, 5.6], [1.6, 5.6]], 72), band("z", splined(110, 14, 14.5), circle(13.8, 440), 3.8, 5)));
    const disc = cut("Clutch disc", C.lining, join(turned([[7.6, 2.05], [11.4, 2.05], [11.4, 2.35], [7.6, 2.35]], 64), turned([[7.6, 2.65], [11.4, 2.65], [11.4, 2.95], [7.6, 2.95]], 64)));
    const core = cut("Splined hub", C.light, join(turned([[1.45, 0.9], [2.5, 0.9], [2.5, 2.2], [7.4, 2.39], [10.6, 2.39], [10.6, 2.61], [7.4, 2.61], [2.5, 2.8], [2.5, 3.4], [1.45, 3.4]], 64)));
    const springs = cut("Damper spring", C.spring, join(range(6, (i) => { const [x, y] = polar(5, i * 60 + 30); return move(finish(coilAt(i * 60 + 30)), x, y, 2.5); })));
    const plate = cut("Pressure plate", C.fixed, turned([[7.4, 0.75], [9.9, 0.75], [10.3, 0.35], [11.6, 0.35], [11.6, 2.02], [7.4, 2.02]], 64));
    const cover = cut("Clutch cover", C.dark, turned([[13.8, 2.96], [12.3, 2.96], [12.3, -0.9], [9.5, -1.6], [8, -1.6], [8, -1.9], [9.6, -1.9], [12.6, -1.2], [12.6, 2.7], [13.8, 2.7]], 72));
    const ringPivot = cut("Pivot ring", C.ring, turned([[8.6, -0.62], [9, -0.62], [9, -1.56], [8.6, -1.56]], 64));
    const finger = extrude("z", [...arc(0, 0, 11.1, -9.2, 9.2, 5), ...arc(0, 0, 8, 9.2, 9.2, 1), ...arc(0, 0, PEDAL.tip, 6, -6, 2), ...arc(0, 0, 8, -9.2, -9.2, 1)], -0.14, 0.14);
    const fingers = range(18, (i) => { const p = cut("Diaphragm spring", C.spring, finger); p.at = i * 20; return p; });
    const input = add("Gearbox input shaft", C.light, join(rod("z", 1.4, -15, 3.8), band("z", splined(20, 1.4, 1.62), circle(1.35, 80), 0.6, 3.6)));
    const guide = add("Guide tube", C.shaft, pipe("z", 1.55, 1.9, -14, -3));
    const bearing = add("Release bearing", C.loose, join(turned([[2, -4.9], [3.3, -4.9], [3.3, -4.2], [4, -4.2], [4, -2.75], [2.7, -2.75], [2.7, -3.2], [2, -3.2]], 40)));
    const fork = add("Release fork", C.power, join(
      extrude("z", [...arc(0, 0, 4.6, 200, -20, 22), ...arc(0, 0, 3.45, -20, 200, 22)].map(([x, y]) => [x, y]), -5.2, -4.7),
      extrude("z", [[-1.3, -4], [1.3, -4], [0.8, -17.6], [-0.8, -17.6]], -5.2, -4.7), extrude("z", [[-4.55, -1.6], [-3.4, -1.2], [-0.6, -4.2], [-1.3, -4.6]], -5.2, -4.7), extrude("z", [[4.55, -1.6], [1.3, -4.6], [0.6, -4.2], [3.4, -1.2]], -5.2, -4.7)));
    add("Fork pivot", C.dark, move(join(rod("z", 0.7, -4.7, -3), move(rod("z", 1.1, -3, -2.4), 0, 0, 0)), 0, -PEDAL.fork, 0));
    /* Hydraulics */
    const slaveBody = part("Slave cylinder", C.light, move(pipe("z", 1.25, 1.6, -2.2, 4.4, 32), 0, -PEDAL.fork - PEDAL.low, 0), { alpha: 0.3 });
    const slave = add("Slave piston", C.collar, move(join(rod("z", 1.2, 0.6, 1.8), rod("z", 0.45, -4.7, 0.6)), 0, -PEDAL.fork - PEDAL.low, 0));
    const slaveFluid = add("Brake fluid", C.oil, move(rod("z", 1.18, 0, 1), 0, -PEDAL.fork - PEDAL.low, 0));
    const masterBody = part("Master cylinder", C.light, move(join(pipe("z", 1.1, 1.45, -24.5, -15, 32), rod("z", 1.45, -15, -14.6, 32)), 0, 8, 0), { alpha: 0.3 });
    const master = add("Master piston", C.collar, move(join(rod("z", 1.05, -23.4, -22.2), rod("z", 0.4, -30, -23.4)), 0, 8, 0));
    const masterFluid = add("Brake fluid", C.oil, move(rod("z", 1.03, 0, 1), 0, 8, 0));
    const route = Solid.curve([[0, 8, -14.6], [0, 8, -11], [3.5, 6, -10.2], [7, 0, -10], [7, -10, -9], [5, -16, 2], [2.4, -17, 7], [0, -17, 7], [0, -17, 4.4]], 8);
    const line = part("Fluid pipe", C.light, tube(route, 0.42, 10), { alpha: 0.3 });
    const lineFluid = add("Brake fluid", C.oil, tube([[0, 8, -14.7], ...route, [0, -17, 4.3]], 0.24, 8));
    add("Reservoir", C.light, join(move(rod("y", 1.5, 10.4, 13.4), 0, 0, -17.5), move(rod("y", 0.5, 9.3, 10.4), 0, 0, -17.5))).alpha = 0.35;
    parts.push(slaveBody, masterBody, line);
    const pedal = add("Clutch pedal", C.dark, join(block(-0.45, 0.45, -19.5, 0.9, -0.6, 0.6), block(-2.2, 2.2, -21.5, -18.2, -0.4, 0.9, 0.5), pipe("x", 0.01, 0.8, -1.2, 1.2, 20)));
    pedal.color = "#dce6e8";
    // Coils of a damper spring, lying along the disc
    function coilAt(deg) {
      const c = Math.cos(deg * GearKit.RAD), s = Math.sin(deg * GearKit.RAD), path = range(73, (i) => { const a = i * 30 * GearKit.RAD, along = -1.5 + i / 24, u = 0.62 * Math.cos(a), w = 0.62 * Math.sin(a); return [u * c - along * s, u * s + along * c, w]; });
      const { fill } = tube(path, 0.13, 6), tris = [];
      for (let i = 0; i < fill.length; i += 18) tris.push([0, 6, 12].map((k) => [fill[i + k], fill[i + k + 1], fill[i + k + 2]]));
      return tris;
    }
    const state = { p: 0, wE: 60, wD: 60, focus: 0 };
    const pose = (S) => {
      const L = linked(S.p), on = S.p > 0.02, tone = (n) => (S.focus === n ? C.red : null), drive = L.grip > 0.04, power = drive ? C.power : null;
      crank.tone = flywheel.tone = power;
      disc.place = core.place = springs.place = shift(0, 0, -0.45 * Math.min(1, L.lift / 0.5));
      core.tone = input.tone = power;
      disc.tone = S.focus === 5 ? C.red : null;
      plate.place = shift(0, 0, -L.lift);
      plate.tone = tone(4) ?? power;
      const flat = 20.4, tilt = flat - Math.asin(clamp(L.fingers / (PEDAL.pivot - PEDAL.tip), 0, 1)) / GearKit.RAD;
      fingers.forEach((p) => { p.place = then(swing([0, 1, 0], -tilt, [PEDAL.pivot, 0, 0]), shift(0, 0, -0.42), spinZ(p.at)); p.tone = tone(4); });
      bearing.place = shift(0, 0, L.bearing);
      bearing.tone = tone(3);
      fork.place = swing([1, 0, 0], Math.atan(L.bearing / PEDAL.fork) / GearKit.RAD, [0, -PEDAL.fork, -4.95]);
      fork.tone = tone(3) ?? C.held;
      slave.place = shift(0, 0, -L.slave);
      slave.tone = tone(2);
      slaveFluid.place = then(stretch(1, 1, 2.6 + L.slave), shift(0, 0, 1.8 - L.slave));
      master.place = shift(0, 0, L.piston);
      master.tone = tone(1);
      masterFluid.place = then(stretch(1, 1, 7.16 - L.piston), shift(0, 0, -22.2 + L.piston));
      [slaveFluid, masterFluid, lineFluid].forEach((p) => { p.tone = S.focus === 2 ? C.red : on ? C.power : null; });
      pedal.place = then(swing([1, 0, 0], -PEDAL.angle * S.p), shift(0, 14.2, -30));
      pedal.tone = tone(1);
    };
    // The disc is dragged along as far as the clutch grips. With the pedal down, it and the car slow down.
    const run = (S, dt) => {
      const { grip } = linked(S.p), goal = grip > 0.02 ? 62 : 38;
      S.wE = toward(S.wE, goal, 25 * dt);
      const gap = S.wE - S.wD;
      if (grip > 0.985 && Math.abs(gap) < 3) S.wD = S.wE;
      else if (grip > 0.02) { const by = Math.sign(gap) * Math.min(Math.abs(gap), 85 * grip * dt); S.wD += by; S.wE -= by * 0.25; }
      else S.wD = toward(S.wD, 0, 14 * dt);
    };
    const loop = [
      { title: "Pedal up: the clutch grips", time: 2.2, to: () => ({ p: 0, focus: 0 }), text: "The diaphragm spring presses the pressure plate towards the engine with a force of several thousand newtons. The disc is trapped between plate and flywheel, so all of them turn as one." },
      { title: "The pedal pushes a piston", time: 1.6, set: { focus: 1 }, to: () => ({ p: 0.16 }), text: "The pedal is a long lever. Its rod pushes the piston of the master cylinder forward." },
      { title: "Fluid carries the push", time: 1.6, set: { focus: 2 }, to: () => ({ p: 0.3 }), text: "Fluid can't be squeezed smaller. What leaves the master cylinder has to move the piston of the slave cylinder at the other end of the pipe." },
      { title: "Fork and bearing", time: 1.7, set: { focus: 3 }, to: () => ({ p: 0.45 }), text: "The slave piston pushes the bottom of the fork. The fork swings on its pivot, and its top slides the release bearing towards the engine. The bearing lets the fork, which stands still, press on a spring that spins with the engine." },
      { title: "The fingers lift the plate", time: 1.8, set: { focus: 4 }, to: () => ({ p: 0.66 }), text: "The bearing pushes in the tips of the spring's fingers. They tilt over the pivot ring like a seesaw, so their outer ends move the other way and let the pressure plate come back." },
      { title: "The disc is free", time: 2.6, set: { focus: 5 }, to: () => ({ p: 1 }), text: "There is a small gap on both sides of the disc now, less than a millimetre in a real car. The engine spins on. The disc and the gearbox behind it slow down by themselves." },
      { title: "Letting it come back", time: 1.6, set: { focus: 0 }, to: () => ({ p: 0.6 }), text: "The driver lifts the foot. Everything runs backwards: fluid, fork, bearing, fingers, plate." },
      { title: "The bite point", time: 3.2, set: { focus: 5 }, to: () => ({ p: [0.45, 0, 0.5] }), text: "The plate just touches the disc. They slip on each other, and the rubbing pulls the disc up to speed. This is where the car starts to move, and where the clutch gets hot." },
      { title: "Locked again", time: 2, set: { focus: 0 }, to: () => ({ p: 0 }), text: "Both turn at the same speed. The slipping stops, and with it the wear. The full force of the engine goes through." },
    ];
    const says = (S) => { const { grip, lift } = linked(S.p); return { engine: S.wE * RPM, disc: S.wD * RPM, clamp: 5200 * (1 - span(lift, 0, 0.3)), grip: grip > 0.985 ? (Math.abs(S.wE - S.wD) < 0.5 ? "Locked" : "Slipping") : grip > 0.02 ? (Math.abs(S.wE - S.wD) < 0.5 ? "Turning together" : "Slipping") : "Open" }; };
    return spreadOut({ state, pose, run, loop, says, angles: [], tie: () => {},
      model: { look: { yaw: 1.18, pitch: 0.2 }, middle: [0, -2, -8], parts, cut: HALF,
        shells: [part("Bell housing", C.light, turned([[4.6, -7.4], [15.8, -1], [15.8, 6.2], [15.6, 6.2], [15.6, -0.8], [4.6, -7.1]], 48))] } }, (name) => {
      const far = { Crankshaft: 17, Flywheel: 13, "Clutch disc": 7, "Splined hub": 7, "Damper spring": 7, "Pressure plate": 2.5, "Diaphragm spring": -1, "Pivot ring": -1.5, "Clutch cover": -5 }[name];
      return far ? [0, 0, far] : undefined;
    }, [{ p: 0 }, { p: 1 }]);
  };

  /* ---------- The disc between flywheel and pressure plate ---------- */
  // The cushion springs are drawn about ten times as wavy as they are. WAVE is half the height of the wave, in cm as drawn.
  const WAVE = 0.42, SHEET = 0.1, LINING = 0.3, FACE = 2, FLAT = 0.17, TOUCH = 0.3, GAP = 0.35;
  // What holds the disc when the plate is at p, 0 clear of it and 1 pressed home. depth is how far the plate has come since the first touch, in mm.
  // The diaphragm spring behind the plate: where its fingers end, the rings it tilts on, how far back those stand, and the back of the plate it presses on
  const LEAF = { tip: 3.4, pivot: 8.8, edge: 11.1, back: -1.93, rim: 2, thick: 0.14 };
  const BITE = { force: 5200, rub: 0.3, arm: 0.095, depth: 0.8, hard: 0.05 };
  const bite = (depth, cushion) => { // the usual shape for cushion springs: soft at first, then stiffer and stiffer
    const c = clamp(depth / (cushion ? BITE.depth : BITE.hard)), force = BITE.force * (cushion ? 0.12 * c + 0.88 * c ** 2.6 : c);
    return { force, torque: 2 * BITE.rub * force * BITE.arm };
  };
  const pressed = (S) => { const cushion = S.cushion !== "no", c = span(S.p, TOUCH, 1), depth = Math.min(c * BITE.depth, cushion ? Infinity : BITE.hard); return { cushion, c, depth, ...bite(depth, cushion) }; };
  const disc = () => {
    const parts = [], add = (name, color, shape, travel, more) => { parts.push(part(name, color, shape, { travel: [0, 0, travel], whole: true, ...more })); return parts.at(-1); }, cut = { whole: false };
    const windows = range(6, (i) => sector(3.9, 5.7, i * 60, 17, 8));
    const grooved = join(range(24, (i) => extrude("z", sector(7.6, 11.4, i * 15, 6.9, 4), -LINING / 2, LINING / 2)));
    // One wave for each spring: its ends lean on the front lining and its middle on the back one
    const sheet = (at) => {
      const n = 12, row = (r, side) => range(n + 1, (k) => [...polar(r, at - 13.5 + 27 * k / n), WAVE * Math.cos(2 * Math.PI * k / n) + side * SHEET / 2]);
      const [a, b, c, d] = [row(7.2, 1), row(11.1, 1), row(11.1, -1), row(7.2, -1)], tris = [];
      for (let k = 0; k < n; k++) tris.push(...quad(a[k], b[k], b[k + 1], a[k + 1]), ...quad(b[k], c[k], c[k + 1], b[k + 1]), ...quad(c[k], d[k], d[k + 1], c[k + 1]), ...quad(d[k], a[k], a[k + 1], d[k + 1]));
      return finish([...tris, ...quad(a[0], d[0], c[0], b[0]), ...quad(a[n], b[n], c[n], d[n])]);
    };
    const flywheel = add("Flywheel", C.shaft, turned([[3, 3.7], [7.3, 3.7], [7.3, FACE], [14, FACE], [14, 4.6], [3, 4.6]], 72), 13, cut);
    const front = add("Friction lining", C.lining, grooved, 6.5); // both linings stay whole, only the flywheel and the pressure plate are cut
    const waves = add("Cushion spring", C.collar, join(range(12, (i) => sheet(i * 30))), 0);
    const flat = add("Flat plate", C.collar, extrude("z", circle(11.1, 72), -SHEET / 2, SHEET / 2, [circle(7.2, 72)]), 0);
    const back = add("Friction lining", C.lining, grooved, -6.5);
    const plate = add("Pressure plate", C.fixed, turned([[7.3, -0.95], [10.4, -0.95], [10.6, -LEAF.rim], [11.8, -LEAF.rim], [11.8, 0], [7.3, 0]], 72), -11, cut);
    const side = extrude("z", circle(7.2, 72), -0.1, 0.1, [circle(2.7, 40), ...windows]), sides = [add("Side plate", C.fixed, side, 3.6), add("Side plate", C.fixed, side, -3.6)];
    const hub = add("Splined hub", C.light, join(band("z", circle(2.5, 80), splined(20, 1.65, 1.42), -1.5, 1.5), extrude("z", circle(6.2, 72), -0.2, 0.2, [circle(2.5, 40), ...range(6, (i) => sector(3.9, 5.7, i * 60, 15, 8))])), 0);
    const spring = coil(0.72, -1.35, 1.35, 6, 0.15), springs = range(6, (i) => { const p = add("Damper spring", C.spring, spring, 0); p.at = i * 60; return p; });
    const finger = extrude("z", [...arc(0, 0, LEAF.edge, -9.2, 9.2, 5), ...arc(0, 0, 8, 9.2, 9.2, 1), ...arc(0, 0, LEAF.tip, 6, -6, 2), ...arc(0, 0, 8, -9.2, -9.2, 1)], -LEAF.thick, LEAF.thick);
    const leaf = range(18, (i) => { const p = add("Diaphragm spring", C.spring, finger, -15, cut); p.at = i * 20; return p; });
    const hoop = (z) => turned([[8.6, z - 0.2], [9, z - 0.2], [9, z + 0.2], [8.6, z + 0.2]], 64);
    add("Pivot ring", C.ring, join(hoop(LEAF.back + 0.38), hoop(LEAF.back - 0.38)), -15, cut);
    const bearing = add("Release bearing", C.loose, turned([[2, -2.15], [3.3, -2.15], [3.3, -1.45], [4, -1.45], [4, 0], [2.7, 0], [2.7, -0.45], [2, -0.45]], 40), -19, cut);
    const state = { p: 0, focus: 0 };
    const pose = (S) => {
      const { cushion, c } = pressed(S), high = cushion ? mix(1, FLAT, c) : FLAT, half = high * (WAVE + SHEET / 2), gap = mix(GAP, 0.03, span(S.p, 0, TOUCH)), middle = FACE - gap - half - LINING; // never quite 0, or the two faces would flicker
      waves.hide = !cushion;
      flat.hide = cushion;
      waves.place = then(stretch(1, 1, high), shift(0, 0, middle));
      waves.tone = c > 0 && c < 0.98 ? C.red : null;
      flat.place = hub.place = shift(0, 0, middle);
      front.place = shift(0, 0, middle + half + LINING / 2);
      back.place = shift(0, 0, middle - half - LINING / 2);
      sides.forEach((p, i) => { p.place = shift(0, 0, middle + (i ? -0.65 : 0.65)); });
      springs.forEach((p) => { p.place = then(swing([1, 0, 0], -90), shift(4.8, 0, middle), spinZ(p.at)); });
      plate.place = shift(0, 0, middle - half - LINING - gap);
      // The edge of the diaphragm spring stays on the plate, and the bearing on its fingers
      const slope = (middle - half - LINING - gap - LEAF.rim - LEAF.thick - LEAF.back) / (LEAF.edge - LEAF.pivot), reach = (r) => LEAF.back + slope * (r - LEAF.pivot);
      leaf.forEach((p) => { p.place = then(swing([0, 1, 0], -Math.asin(slope) / GearKit.RAD, [LEAF.pivot, 0, 0]), shift(0, 0, LEAF.back), spinZ(p.at)); });
      bearing.place = shift(0, 0, Math.min(reach(LEAF.tip), reach(4)) - LEAF.thick);
      flywheel.tone = plate.tone = hub.tone = c > 0 ? C.power : null;
    };
    const loop = [
      { title: "Not touching yet", time: 2, to: () => ({ p: 0 }), text: "The clutch is open. The release bearing holds the fingers of the diaphragm spring in, so its outer edge doesn't press. There is air on both sides of the disc, and the cushion springs hold its two linings apart." },
      { title: "The first touch", time: 2.4, to: () => ({ p: 0.5 }), text: "The bearing moves back. The diaphragm spring tilts on its pivot rings, and its edge pushes the plate and the disc against the flywheel. Only the tops of the waves carry the push, so the disc is held very lightly and can still slip." },
      { title: "The waves flatten", time: 3, to: () => ({ p: 0.8 }), text: "The flatter the waves get, the harder they push back. The grip grows little by little, and that gives the driver time to feel it." },
      { title: "Pressed flat", time: 2.8, to: () => ({ p: 1 }), text: "The cushion springs are flat now, and the diaphragm spring holds the disc with its full force. The linings touch all over, so they wear evenly." },
      { title: "Letting go", time: 2.4, to: () => ({ p: 0 }), text: "The bearing pushes the fingers in again, and the plate can move back. The cushion springs become wavy and push the linings off both faces, which helps the disc come free." },
    ];
    const says = (S) => { const { force, torque, depth } = pressed(S); return { clamp: force, torque, depth }; };
    return framed({ state, pose, run: () => {}, loop, says, angles: [], tie: () => {},
      model: { look: { yaw: 1.3, pitch: 0.2 }, parts, middle: [0, 0, 1], cut: HALF } }, [{ p: 0 }, { p: 1 }]);
  };

  /* ---------- Several plates ---------- */
  // Laid out as in a motorcycle: the engine drives a gear on the basket, and the gearbox shaft comes out through the middle
  // of it. The other side is free for the pressure plate and its springs.
  const PACK = { friction: 5, thick: 0.42, steel: 0.3, front: 5.35, gap: 0.14 };
  const multi = () => {
    const { friction, thick, steel, front } = PACK, count = friction * 2 - 1, step = (thick + steel) / 2;
    const parts = [], cut = (...of) => { parts.push(part(...of)); return parts.at(-1); }, add = (...of) => { const p = cut(...of); p.whole = true; return p; };
    const TEETH = [17, 50], R = [3.91, 11.5], WAY = 250, [gx, gy] = polar(R[0] + R[1], WAY);
    const primary = cut("Primary gear", C.shaft, gear(TEETH[1], R[1], 6.54, 7.6, { bore: 8 }));
    const small = add("Crankshaft gear", C.shaft, join(gear(TEETH[0], R[0], 6.4, 7.7, { bore: 1.6 }), rod("z", 1.6, 4.6, 12.5)));
    small.place = spinZ(meshed(WAY, TEETH[1], 0, TEETH[0]), gx, gy, 0);
    const basket = cut("Clutch basket", C.shaft, join(turned([[1.9, 5.9], [10.6, 5.9], [10.6, 6.5], [1.9, 6.5]], 72), range(16, (i) => extrude("z", sector(9.95, 10.6, i * 22.5, 7.4, 3), 0.2, 5.9))));
    cut("Basket bearing", C.ring, turned([[1.5, 5.9], [1.86, 5.9], [1.86, 6.5], [1.5, 6.5]], 40));
    const hub = cut("Clutch hub", C.light, join(turned([[1.5, front], [9.2, front], [9.2, 5.7], [1.5, 5.7]], 72), band("z", splined(30, 5, 5.3), circle(4.5, 120), 1, front)));
    const shaft = cut("Gearbox shaft", C.light, turned([[0.55, 1.2], [1.46, 1.2], [1.46, 13], [0.55, 13]], 40));
    const T = thick / 2 - 0.02, rough = join(turned([[6.1, -T], [9.5, -T], [9.5, T], [6.1, T]], 64), range(16, (i) => extrude("z", sector(9.4, 10.35, i * 22.5 + 11.25, 3, 2), -T, T)));
    const smooth = Solid.lean(band("z", circle(9.4, 120), splined(30, 5.45, 5.15), 0.02 - steel / 2, steel / 2 - 0.02), 6); // half a tooth on, so that its teeth sit between the hub's
    const plates = range(count, (i) => { const p = cut(i % 2 ? "Steel plate" : "Friction plate", i % 2 ? C.collar : C.lining, i % 2 ? smooth : rough); p.i = i; return p; });
    const presser = cut("Pressure plate", C.fixed, turned([[0, -2], [6.2, -2], [6.2, -0.7], [9.4, -0.7], [9.4, 0], [5.7, 0], [5.7, -1.5], [0, -1.5]], 72));
    const end = front - thick - (count - 1) * step, HEAD = -3.2, LONG = end - 2 - HEAD; // where the closed stack ends, and how long that leaves the springs
    range(6, (i) => { const [x, y] = polar(3.7, i * 60 + 15); return cut("Spring post", C.dark, move(join(rod("z", 0.32, HEAD, front + 0.1, 16), rod("z", 1.05, HEAD - 0.3, HEAD, 24)), x, y, 0)); });
    const wound = coil(0.72, 0, LONG, 5, 0.15), springs = range(6, (i) => { const p = cut("Coil spring", C.spring, wound); [p.x, p.y] = polar(3.7, i * 60 + 15); return p; });
    const push = add("Push rod", C.held, rod("z", 0.42, end - 1.46, 14.5, 20));
    const state = { k: 1, wE: 60, wH: 60, focus: 0 };
    const pose = (S) => {
      const gap = PACK.gap * (1 - S.k), lift = gap * count, on = S.k > 0.05, tone = (n) => (S.focus === n ? C.red : null), power = on ? C.power : null;
      small.tone = C.power;
      primary.tone = basket.tone = tone(1) ?? C.power; // the engine always turns these
      hub.tone = tone(4) ?? power;
      shaft.tone = tone(4) ?? power;
      plates.forEach((p) => { p.place = shift(0, 0, front - thick / 2 - p.i * step - gap * (p.i + 1)); p.tone = tone(p.i % 2 ? 3 : 2); });
      push.place = shift(0, 0, -lift);
      presser.place = shift(0, 0, end - lift);
      presser.tone = tone(5);
      push.tone = tone(5);
      springs.forEach((p) => { p.place = then(stretch(1, 1, (LONG - lift) / LONG), shift(p.x, p.y, HEAD)); p.tone = tone(6); });
    };
    const run = (S, dt) => {
      S.wE = toward(S.wE, 60, 20 * dt);
      const gap = S.wE - S.wH;
      if (S.k > 0.05) { const by = Math.sign(gap) * Math.min(Math.abs(gap), 46 * S.k * dt); S.wH += by; S.wE -= by * 0.3; } else S.wH = toward(S.wH, 0, 16 * dt);
    };
    const loop = [
      { title: "Into the basket", time: 2.6, set: { focus: 1 }, to: () => ({ k: 1 }), text: "The engine turns the gear on the back of the basket. The basket is a drum with long slots all round its wall." },
      { title: "On to the friction plates", time: 2.8, set: { focus: 2 }, to: () => ({}), text: "The tabs on their outer edge sit in the slots. So the friction plates always turn with the engine. They touch nothing in the middle." },
      { title: "Across to the steel plates", time: 3.4, set: { focus: 3 }, to: () => ({}), text: "This is the crossing. Each steel plate is squeezed between two friction plates, and both drag it round. Its teeth are on the inner edge, so it can only take the hub along." },
      { title: "Out through the hub", time: 2.6, set: { focus: 4 }, to: () => ({}), text: "The hub gathers the push of all the steel plates and turns the gearbox shaft." },
      { title: "A rod opens the stack", time: 2.6, set: { focus: 5 }, to: () => ({ k: 0 }), text: "To let go, a rod inside the hollow shaft pushes the pressure plate away and squashes the coil springs. Now nothing squeezes the plates." },
      { title: "Every plate is free", time: 3.4, set: { focus: 0 }, to: () => ({}), text: "The plates slide apart by about a tenth of a millimetre each. The friction plates turn on with the engine, and the steel plates come to rest with the gearbox." },
      { title: "The springs close it", time: 3, set: { focus: 6 }, to: () => ({ k: [0.45, 0, 0.5] }), text: "The coil springs push the stack together again. At first the plates slip, and that heat is shared by all ten rubbing faces." },
      { title: "Locked", time: 2, set: { focus: 0 }, to: () => ({ k: 1 }), text: "Basket and hub have the same speed. The plates stop slipping and act as one block." },
    ];
    const says = (S) => ({ faces: friction * 2, engine: S.wE * RPM, hub: S.wH * RPM, grip: S.k < 0.05 ? "Open" : Math.abs(S.wE - S.wH) < 0.5 ? "Locked" : "Slipping" });
    const model = { look: { yaw: 2.15, pitch: 0.32 }, parts, middle: [0, 0, 4], cut: HALF };
    return spreadOut({ state, pose, run, loop, says, angles: [], tie: () => {}, model }, (name, z, p) => {
      const far = { "Primary gear": 17, "Crankshaft gear": 17, "Clutch basket": 13, "Basket bearing": 13, "Clutch hub": 7, "Gearbox shaft": 9, "Push rod": 14, "Pressure plate": -11, "Coil spring": -14, "Spring post": -17 }[name];
      return [0, 0, far ?? 4 - p.i * 1.35];
    }, [{ k: 1 }, { k: 0 }]);
  };
  return { dry, disc, multi, linked, bite, BITE, PACK };
})();
