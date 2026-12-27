// The clutches on transmission.html: a dry clutch from the pedal to the plates, a clutch disc that comes apart, and a
// multi-plate clutch, wet or dry. Every model returns { model, state, pose, ... } like those in js/gearboxes.js.
const Clutches = (() => {
  const { COLOR: C, clamp, span, ease, mix, range, polar, hoop, splined, around, sector, coil, turned, spinZ, shift, stretch, swing, then, arc, circle, extrude, band, rod, pipe, move, join, block, tube } = GearKit;
  const { part, toward, spreadOut, RPM } = Gearboxes;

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
    const core = cut("Disc hub", C.light, join(turned([[1.45, 0.9], [2.5, 0.9], [2.5, 2.2], [10.6, 2.36], [10.6, 2.64], [2.5, 2.8], [2.5, 3.4], [1.45, 3.4]], 64)));
    const springs = add("Damper springs", C.spring, join(range(6, (i) => { const [x, y] = polar(5, i * 60 + 30); return move(GearKit.finish(coilAt(i * 60 + 30)), x, y, 2.5); })));
    const plate = cut("Pressure plate", C.fixed, turned([[7.4, 0.75], [9.9, 0.75], [10.3, 0.35], [11.6, 0.35], [11.6, 2.05], [7.4, 2.05]], 64));
    const cover = cut("Clutch cover", C.dark, turned([[13.8, 3], [12.3, 3], [12.3, -0.9], [9.5, -1.6], [8, -1.6], [8, -1.9], [9.6, -1.9], [12.6, -1.2], [12.6, 2.7], [13.8, 2.7]], 72));
    const ringPivot = cut("Pivot ring", C.ring, turned([[8.6, -0.62], [9, -0.62], [9, -1.6], [8.6, -1.6]], 64));
    const finger = extrude("z", [...arc(0, 0, 11.1, -9.2, 9.2, 5), ...arc(0, 0, 8, 9.2, 9.2, 1), ...arc(0, 0, PEDAL.tip, 6, -6, 2), ...arc(0, 0, 8, -9.2, -9.2, 1)], -0.14, 0.14);
    const fingers = range(18, (i) => { const p = cut("Spring finger", C.spring, finger); p.at = i * 20; return p; });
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
    const lineFluid = add("Brake fluid", C.oil, tube(route, 0.24, 8));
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
    const state = { p: 0, wE: 60, wD: 60, aE: 0, aD: 0, focus: 0 };
    const pose = (S) => {
      const L = linked(S.p), on = S.p > 0.02, tone = (n) => (S.focus === n ? C.red : null), drive = L.grip > 0.04, power = drive ? C.power : null;
      crank.place = flywheel.place = cover.place = ringPivot.place = spinZ(S.aE);
      crank.tone = flywheel.tone = power;
      disc.place = core.place = springs.place = spinZ(S.aD, 0, 0, -0.45 * Math.min(1, L.lift / 0.5));
      core.tone = input.tone = power;
      disc.tone = S.focus === 5 ? C.red : null;
      input.place = spinZ(S.aD);
      plate.place = spinZ(S.aE, 0, 0, -L.lift);
      plate.tone = tone(4) ?? power;
      const flat = 20.4, tilt = flat - Math.asin(clamp(L.fingers / (PEDAL.pivot - PEDAL.tip), 0, 1)) / GearKit.RAD;
      fingers.forEach((p) => { p.place = then(swing([0, 1, 0], -tilt, [PEDAL.pivot, 0, 0]), shift(0, 0, -0.42), spinZ(p.at + S.aE)); p.tone = tone(4); });
      bearing.place = shift(0, 0, L.bearing);
      bearing.tone = tone(3);
      fork.place = swing([1, 0, 0], Math.atan(L.bearing / PEDAL.fork) / GearKit.RAD, [0, -PEDAL.fork, -4.95]);
      fork.tone = tone(3) ?? C.held;
      slave.place = shift(0, 0, -L.slave);
      slave.tone = tone(2);
      slaveFluid.place = then(stretch(1, 1, 2.6 + L.slave), shift(0, 0, 1.8 - L.slave));
      master.place = shift(0, 0, L.piston);
      master.tone = tone(1);
      masterFluid.place = then(stretch(1, 1, 7.2 - L.piston), shift(0, 0, -22.2 + L.piston));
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
      { title: "Pedal up: the clutch grips", time: 2.2, to: () => ({ p: 0, focus: 0 }), text: "The spring fingers press the pressure plate towards the engine with a force of several thousand newtons. The disc is trapped between plate and flywheel, so all of them turn as one." },
      { title: "The pedal pushes a piston", time: 1.6, set: { focus: 1 }, to: () => ({ p: 0.16 }), text: "The pedal is a long lever. Its rod pushes the piston of the master cylinder forward." },
      { title: "Fluid carries the push", time: 1.6, set: { focus: 2 }, to: () => ({ p: 0.3 }), text: "Fluid can't be squeezed smaller. What leaves the master cylinder has to move the piston of the slave cylinder at the other end of the pipe." },
      { title: "Fork and bearing", time: 1.7, set: { focus: 3 }, to: () => ({ p: 0.45 }), text: "The slave piston pushes the bottom of the fork. The fork swings on its pivot, and its top slides the release bearing towards the engine. The bearing lets the still fork press on the spinning fingers." },
      { title: "The fingers lift the plate", time: 1.8, set: { focus: 4 }, to: () => ({ p: 0.66 }), text: "The bearing pushes the tips of the fingers in. They tilt over the pivot ring like a seesaw, so their outer ends move the other way and let the pressure plate come back." },
      { title: "The disc is free", time: 2.6, set: { focus: 5 }, to: () => ({ p: 1 }), text: "There is a small gap on both sides of the disc now, less than a millimetre in a real car. The engine spins on. The disc and the gearbox behind it slow down by themselves." },
      { title: "Letting it come back", time: 1.6, set: { focus: 0 }, to: () => ({ p: 0.6 }), text: "The driver lifts the foot. Everything runs backwards: fluid, fork, bearing, fingers, plate." },
      { title: "The bite point", time: 3.2, set: { focus: 5 }, to: () => ({ p: [0.45, 0, 0.5] }), text: "The plate just touches the disc. They slip on each other, and the rubbing pulls the disc up to speed. This is where the car starts to move, and where the clutch gets hot." },
      { title: "Locked again", time: 2, set: { focus: 0 }, to: () => ({ p: 0 }), text: "Both turn at the same speed. The slipping stops, and with it the wear. The full force of the engine goes through." },
    ];
    const says = (S) => { const { grip, lift } = linked(S.p); return { engine: S.wE * RPM, disc: S.wD * RPM, clamp: 5200 * (1 - span(lift, 0, 0.3)), grip: grip > 0.985 ? (Math.abs(S.wE - S.wD) < 0.5 ? "Locked" : "Slipping") : grip > 0.02 ? (Math.abs(S.wE - S.wD) < 0.5 ? "Turning together" : "Slipping") : "Open" }; };
    return spreadOut({ state, pose, run, loop, says, angles: ["E", "D"], tie: () => {}, hand: "p",
      model: { look: { yaw: 1.18, pitch: 0.2 }, middle: [0, -2, -8], parts, cut: { a: [1, 0, 0], b: [0, 1, 0] }, points: [...hoop(15.8, 6), [0, 0, 13], [0, 15, -30], [2.4, -7.5, -31], [2, 13, -18], [0, -19, 0], [0, -7, -21]],
        shells: [part("Bell housing", C.light, turned([[4.6, -7.4], [15.8, -1], [15.8, 6.2], [15.6, 6.2], [15.6, -0.8], [4.6, -7.1]], 48))] } }, [0.1, 0.1, 0.75], (name) => {
      const far = { Crankshaft: 17, Flywheel: 13, "Clutch disc": 7, "Disc hub": 7, "Damper springs": 7, "Pressure plate": 2.5, "Spring finger": -1, "Pivot ring": -1.5, "Clutch cover": -5 }[name];
      return far ? [0, 0, far] : undefined;
    });
  };

  /* ---------- The disc by itself ---------- */
  const disc = () => {
    const parts = [], add = (name, color, shape, travel) => { parts.push(part(name, color, shape, { travel: [0, 0, travel] })); return parts.at(-1); };
    const windows = range(6, (i) => sector(3.9, 5.7, i * 60, 17, 8));
    const grooves = (from, to) => join(range(24, (i) => extrude("z", sector(7.6, 11.4, i * 15, 6.9, 4), from, to)));
    const rims = [add("Friction lining", C.lining, grooves(0.35, 0.65), 9), add("Cushion spring", C.collar, join(range(12, (i) => extrude("z", sector(6.6, 11.1, i * 30, 12, 6), 0.05, 0.12)), range(12, (i) => extrude("z", sector(6.6, 11.1, i * 30 + 1, 9, 6), -0.12, -0.05))), 0), add("Friction lining", C.lining, grooves(-0.65, -0.35), -9),
      add("Side plate", C.fixed, extrude("z", circle(7, 72), 0.55, 0.75, [circle(2.7, 40), ...windows]), 5.4), add("Side plate", C.fixed, extrude("z", circle(7, 72), -0.75, -0.55, [circle(2.7, 40), ...windows]), -5.4)];
    const hub = add("Splined hub", C.light, join(band("z", circle(2.5, 80), splined(20, 1.65, 1.42), -1.5, 1.5), extrude("z", circle(6.2, 72), -0.2, 0.2, [circle(2.5, 40), ...range(6, (i) => sector(3.9, 5.7, i * 60, 15, 8))])), 0);
    const spring = coil(0.72, -1.35, 1.35, 6, 0.15), springs = range(6, (i) => { const p = add("Damper spring", C.spring, spring, 0); p.at = i * 60; return p; });
    const state = { t: 0 };
    const pose = (S) => {
      const push = Number(S.push ?? 0.5), lag = 11 * push * (0.82 + 0.18 * Math.sin(S.t * 5)), turn = S.t * 22;
      rims.forEach((p) => { p.place = spinZ(turn); });
      hub.place = spinZ(turn - lag);
      hub.tone = push > 0.02 ? C.power : null;
      springs.forEach((p) => {
        const long = 1 - lag / 34;
        p.place = then(stretch(1, 1, long), swing([1, 0, 0], -90), shift(4.8, 0, 0), spinZ(p.at + turn - lag / 2));
        p.tone = lag > 7 ? C.red : null;
      });
    };
    return { state, pose, run: (S, dt) => { S.t += dt; }, says: () => ({}), angles: [], tie: () => {},
      model: { look: { yaw: 0.8, pitch: 0.3 }, parts, points: (apart) => [-1, 1].flatMap((s) => range(12, (i) => [...polar(11.5, i * 30), s * (0.8 + 9 * apart)])) } };
  };

  /* ---------- Several plates ---------- */
  const MOST = 8, THICK = 0.42;
  const multi = () => {
    const parts = [], add = (...of) => { parts.push(part(...of)); return parts.at(-1); };
    const engine = add("Engine side", C.dark, join(rod("z", 2.4, 6.3, 10)));
    engine.whole = true;
    const basket = add("Clutch basket", C.shaft, join(turned([[0.8, 5.6], [10.6, 5.6], [10.6, 6.3], [0.8, 6.3]], 72), range(16, (i) => extrude("z", sector(10, 10.6, i * 22.5, 7.4, 3), -4.6, 5.6))));
    const hub = add("Clutch hub", C.light, join(band("z", splined(30, 5, 5.3), circle(4.5, 120), -4.2, 4.9), turned([[1.5, 4.1], [4.6, 4.1], [4.6, 4.6], [1.5, 4.6]], 48)));
    const output = add("Gearbox shaft", C.light, rod("z", 1.5, -11, 4.9));
    output.whole = true;
    const rough = join(turned([[6.1, -THICK / 2], [9.5, -THICK / 2], [9.5, THICK / 2], [6.1, THICK / 2]], 64), range(16, (i) => extrude("z", sector(9.4, 10.35, i * 22.5 + 11.25, 3, 2), -THICK / 2, THICK / 2)));
    const smooth = band("z", circle(9.4, 120), splined(30, 5.45, 5.15), -THICK / 2 + 0.06, THICK / 2 - 0.06);
    const plates = range(MOST * 2 + 1, (i) => { const p = add(i % 2 ? "Friction plate" : "Steel plate", i % 2 ? C.lining : C.collar, i % 2 ? rough : smooth); p.i = i; return p; });
    const presser = add("Pressure plate", C.held, turned([[2, -0.7], [9.4, -0.7], [9.4, 0], [5.8, 0], [5.8, -0.2], [2, -0.2]], 64));
    const springs = range(6, (i) => { const p = add("Pressure spring", C.spring, coil(0.8, -2.6, 0, 5, 0.16)); p.at = i * 60; return p; });
    const drops = range(150, (i) => ({ a: (i * 137.5) % 360, z: ((i * 0.618) % 1), r: (i * 0.7548) % 1 }));
    const state = { k: 1, wE: 60, wH: 60, aE: 0, aH: 0, t: 0 };
    const pose = (S) => {
      const n = Number(S.plates ?? 4), count = n * 2 + 1, gap = THICK + 0.2 * (1 - S.k), drive = S.k > 0.05;
      engine.place = basket.place = spinZ(S.aE);
      hub.place = output.place = spinZ(S.aH);
      engine.tone = basket.tone = hub.tone = output.tone = drive ? C.power : null;
      plates.forEach((p) => {
        p.hide = p.i >= count;
        p.place = spinZ(p.i % 2 ? S.aE : S.aH, 0, 0, 5.3 - p.i * gap);
      });
      const end = 5.3 - (count - 1) * gap - THICK / 2;
      presser.place = spinZ(S.aH, 0, 0, end);
      springs.forEach((p) => { const [x, y] = polar(3.7, p.at + S.aH); p.place = spinZ(S.aH, x, y, end - 0.7); });
    };
    const run = (S, dt) => {
      S.t += dt;
      S.wE = toward(S.wE, 60, 20 * dt);
      const gap = S.wE - S.wH;
      if (S.k > 0.05) { const by = Math.sign(gap) * Math.min(Math.abs(gap), 46 * S.k * dt); S.wH += by; S.wE -= by * 0.3; } else S.wH = toward(S.wH, 0, 16 * dt);
    };
    const loop = [
      { title: "Pressed together", time: 2.4, to: () => ({ k: 1 }), text: "The springs squeeze the whole stack. Every friction plate grips the steel plates on both of its sides, and basket and hub turn as one." },
      { title: "The pressure goes", time: 1.4, to: () => ({ k: 0 }), text: "The pressure plate moves back. The plates float apart by a hair, because each can slide along its slots." },
      { title: "Open", time: 2.6, to: () => ({}), text: "The rough plates still turn with the engine's basket. The smooth ones turn with the hub and slow down." },
      { title: "The stack slips", time: 2.6, to: () => ({ k: [0.45, 0, 0.4] }), text: "The plates touch lightly. The rubbing is shared by all the faces, so each one gets less hot." },
      { title: "Closed again", time: 1.6, to: () => ({ k: 1 }), text: "At the same speed, the slipping stops." },
    ];
    const FORCE = 3000, ARM = 0.077;
    const says = (S) => { const n = Number(S.plates ?? 4), rub = S.kind === "dry" ? 0.3 : 0.11; return { faces: n * 2, rub, torque: n * 2 * rub * FORCE * ARM, engine: S.wE * RPM, hub: S.wH * RPM }; };
    const model = { look: { yaw: 1.0, pitch: 0.3 }, parts, cut: { a: [1, 0, 0], b: [0, 1, 0] }, points: [...hoop(10.8, 6.3), ...hoop(10.8, -4.6), [0, 0, 10], [0, 0, -11]] };
    // Oil comes out of the hub and is flung outwards between the plates
    model.dots = { count: drops.length, size: 0.2, fill: (list) => {
      if (state.kind === "dry") return 0;
      drops.forEach(({ a, z, r }, i) => {
        const far = (r + state.t * 0.33) % 1, [x, y] = polar(mix(3, 11.8, far), a + mix(state.aH, state.aE, far));
        list.set([x, y, mix(-2.2, 5.2, z), 0.98, 0.72, 0.25], i * 6);
      });
      return drops.length;
    } };
    return spreadOut({ state, pose, run, loop, says, angles: ["E", "H"], tie: () => {}, model }, [0.15, 0.15, 1.1], (name, z, p) => {
      const far = { "Engine side": 13, "Clutch basket": 13, "Clutch hub": 0, "Gearbox shaft": -6, "Pressure plate": -9, "Pressure spring": -13 }[name];
      return [0, 0, far ?? 6 - p.i * 0.9];
    });
  };
  return { dry, disc, multi, linked };
})();
