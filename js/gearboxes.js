// The gearboxes with gears on parallel shafts for transmission.html: manual, sequential, automated manual and
// dual-clutch, and the close-ups of a synchronizer and of dog rings.
// Every gearbox returns { gears, start, model, state, pose, tie, settle, plan, says }:
// - state holds plain numbers: speeds (w..., degrees a second), angles (a...), clutches from 0 to 1, and collars
//   from -1 (locked to the gear behind) over 0 to 1 (locked to the gear in front).
// - plan(from, to) lists the steps of a gear change. Each step has a title, a text, a time, what the state goes to,
//   and sometimes align, the small turn that lines up the teeth just before a collar slides over them.
//   js/transmission-drawings.js plays the steps.
// Gear speeds are never set by hand. They follow from the tooth counts, through meshed() and ratioOf().
const Gearboxes = (() => {
  const { COLOR: C, clamp, span, ease, mix, range, polar, gear, splined, around, meshed, sector, turned, spinZ, shift, swing, then,
    arc, circle, extrude, band, rod, pipe, move, join, block } = GearKit;
  const RPM = 30;                       // a shaft drawn at 1 degree a second stands for 30 rpm
  const IDLE = 27, CRUISE = 80, CREEP = 45; // engine speeds as drawn: about 800, 2400 and 1350 rpm
  const wrap = (a, n) => a - n * Math.round(a / n);
  const toward = (now, goal, by) => (Math.abs(goal - now) <= by ? goal : now + Math.sign(goal - now) * by);
  const part = (name, color, shape, more) => ({ name, color, shape, ...more });

  // How far each part moves when the model is taken apart. rule gets the part and its place along the shafts.
  // grow is how much more room the picture then needs, as a share of the model's size in each direction.
  const spreadOut = (rig, grow, rule) => {
    rig.pose(rig.state);
    rig.model.parts.forEach((p) => { p.travel = rule(p.name, p.place?.t[2] ?? 0, p) ?? [0, 0, 0]; });
    const { points, middle = [0, 0, 0] } = rig.model;
    rig.model.points = (apart) => points.map((p) => p.map((v, k) => middle[k] + (v - middle[k]) * (1 + grow[k] * apart)));
    return rig;
  };
  const CLUTCH_APART = { Flywheel: 20, "Clutch disc": 14, "Pressure plate": 8, "Release bearing": 4 };

  /* ---------- Pieces that all of them share ---------- */
  // A collar slides over the hub it turns with and over the dog teeth of the gear beside it.
  // From the middle of the collar: hub up to 0.95, blocker ring to 1.65, dog teeth to 2.3, then the gear.
  const DOGS = 24, BESIDE = 3.5, THROW = 1.15, WIDE = 1.2;
  const hubShape = (bore) => band("z", splined(DOGS, 2.5, 2.74), around(splined(DOGS, 2.5, 2.74), bore), -0.95, 0.95);
  const collarShape = () => join(
    turned([[2.94, -1], [3.7, -1], [3.7, -0.42], [3.3, -0.42], [3.3, 0.42], [3.7, 0.42], [3.7, 1], [2.94, 1]]),
    band("z", around(splined(DOGS, 2.82, 2.53, 0.2), 2.94), splined(DOGS, 2.82, 2.53, 0.2), -1, 1));
  const blockerShape = (side) => { // side: 1 in front of the hub, -1 behind it
    const at = (a, b) => (side > 0 ? [a, b] : [-b, -a]);
    const profile = [[2.14, 1.2], [2.46, 1.2], [2.46, 1.66], [2.22, 1.66]].map(([r, z]) => [r, z * side]);
    return join(turned(profile), band("z", splined(DOGS, 2.46, 2.74), circle(2.46, DOGS * 4), ...at(1.42, 1.66)));
  };
  // side: where its collar is. A gear without one only gets teeth.
  const looseGear = (teeth, r, slant, side, bore) => {
    const web = r > 4.6 ? [r * 0.84, 2.95, 0.5] : undefined, body = gear(teeth, r, -WIDE, WIDE, { bore, slant, web });
    if (!side) return body;
    const at = (a, b) => (side > 0 ? [a, b] : [-b, -a]);
    const cone = [[bore, WIDE], [2.2, WIDE + 0.6], [2.08, WIDE + 1.12], [bore, WIDE + 1.12]].map(([q, z]) => [q, z * side]);
    return join(body, band("z", splined(DOGS, 2.5, 2.74), circle(2.2, DOGS * 4), ...at(WIDE, WIDE + 0.6)), turned([[bore, WIDE * side], [2.2, WIDE * side], ...cone.slice(1)]));
  };
  // Grips the groove of a collar and hangs on a rail above it
  const forkShape = (x, y) => join(
    extrude("z", [...arc(0, 0, 4.05, -18, 198, 28), ...arc(0, 0, 3.36, 198, -18, 28)], -0.34, 0.34),
    extrude("z", [[-0.9, 3.85], [0.9, 3.85], [x + 0.55, y - 0.5], [x - 0.55, y - 0.5]], -0.34, 0.34),
    move(pipe("z", 0.46, 0.9, -0.9, 0.9, 24), x, y, 0));
  // Edges of a housing round two shafts, one above the other
  const housing = (top, bottom, wide, from, to) => extrude("z", [...arc(0, top, wide, 0, 180, 20), ...arc(0, bottom, wide, 180, 360, 20)], from, to);
  const bell = (from, to, y = 0) => move(turned([[7.6, from], [7.8, from], [11, to - 6], [11, to], [10.8, to], [10.8, to - 6]]), 0, y, 0);

  // The single clutch of the manual gearboxes, engine side at +z. grip: 1 pressed together, 0 apart.
  const clutchParts = (z, y = 0) => {
    const flywheel = part("Flywheel", C.dark, join(turned([[0.8, z], [9.6, z], [9.6, z + 2], [0.8, z + 2]]), band("z", splined(80, 9.6, 10), circle(9.6, 320), z + 0.9, z + 1.7), rod("z", 2.2, z + 2, z + 6)));
    const disc = part("Clutch disc", C.lining, join(turned([[5, z - 0.75], [8.6, z - 0.75], [8.6, z - 0.05], [5, z - 0.05]]), turned([[1, z - 0.6], [5, z - 0.6], [5, z - 0.25], [1, z - 0.25]]),
      turned([[0.9, z - 1.2], [1.8, z - 1.2], [1.8, z], [0.9, z]]), range(6, (i) => extrude("z", sector(2.8, 4.2, i * 60, 14), z - 0.9, z))));
    const plate = part("Pressure plate", C.light, join(turned([[5, z - 1.8], [9, z - 1.8], [9, z - 0.8], [5, z - 0.8]]), range(18, (i) => extrude("z", sector(2.6, 5.4, i * 20, 7), z - 2, z - 1.75))));
    const bearing = part("Release bearing", C.shaft, turned([[1.1, z - 5.4], [2.9, z - 5.4], [2.9, z - 4.2], [1.1, z - 4.2]]));
    return {
      list: [flywheel, disc, plate, bearing],
      place: (engine, input, grip) => {
        const open = 1 - grip;
        flywheel.place = spinZ(engine, 0, y);
        disc.place = spinZ(input, 0, y, -0.22 * open);
        plate.place = spinZ(engine, 0, y, -0.6 * open);
        bearing.place = shift(0, y, 2 * open);
        [flywheel, disc, plate].forEach((p) => { p.tone = grip > 0.04 ? C.power : null; });
      },
    };
  };

  /* ---------- Manual, and the same gearbox worked by a computer ---------- */
  // 54 teeth in every pair, so all of them fit between the same two shafts. Reverse has fewer: an idler closes the gap.
  const MT = {
    apart: 8, head: [22, 32], lay: [0, -8],
    gears: {
      1: { teeth: [15, 39], z: -4.9, collar: "c12", side: -1, lever: [-1, 1] },
      2: { teeth: [22, 32], z: 2.1, collar: "c12", side: 1, lever: [-1, -1] },
      3: { teeth: [28, 26], z: 5, collar: "c34", side: -1, lever: [0, 1] },
      4: { z: 12, collar: "c34", side: 1, lever: [0, -1] },
      5: { teeth: [35, 19], z: -14.9, collar: "c5R", side: -1, lever: [1, 1] },
      R: { teeth: [15, 34], z: -7.9, collar: "c5R", side: 1, lever: [1, -1], idler: 18 },
    },
    collars: { c12: { z: -1.4, x: -1.3 }, c34: { z: 8.5, x: 0 }, c5R: { z: -11.4, x: 1.3 } },
  };
  const manual = (automated = false) => {
    const { apart, head, lay, gears, collars } = MT, M = 2 * apart / 54, r = (teeth) => teeth * M / 2, RAIL = 7.3;
    const idle = (() => { // where the idler touches both reverse gears
      const a = r(15 + 18), b = r(34 + 18), y = (a * a - b * b - apart * apart) / (2 * apart);
      return [Math.sqrt(b * b - y * y), y];
    })();
    const way = (p, q) => Math.atan2(q[1] - p[1], q[0] - p[0]) / GearKit.RAD;
    const ratioOf = (g) => (g === "4" ? 1 : gears[g] ? head[1] / head[0] * gears[g].teeth[1] / gears[g].teeth[0] * (g === "R" ? -1 : 1) : 0);
    const layAt = (S) => meshed(270, head[0], S.aI, head[1]);
    const idlerAt = (S) => meshed(way(lay, idle), 15, layAt(S), 18);
    const gearAt = (g, S) => (g === "4" ? S.aI : g === "R" ? meshed(way(idle, [0, 0]), 18, idlerAt(S), 34) : meshed(90, gears[g].teeth[0], layAt(S), gears[g].teeth[1]));
    const lockedIn = (S) => Object.keys(gears).find((g) => S[gears[g].collar] * gears[g].side > 0.6);

    /* Shapes */
    const parts = [], add = (...of) => { parts.push(part(...of)); return parts.at(-1); };
    const clutch = clutchParts(27);
    parts.push(...clutch.list);
    const input = add("Input shaft", C.shaft, join(rod("z", 0.95, 13, 27), rod("z", 1.4, 13, 20), gear(22, r(22), 12 - WIDE, 12 + WIDE, { bore: 0.6, slant: 0.32 }),
      band("z", splined(DOGS, 2.5, 2.74), circle(2.2, DOGS * 4), 12 - WIDE - 0.6, 12 - WIDE), turned([[0.6, 12 - WIDE - 1.12], [2.08, 12 - WIDE - 1.12], [2.2, 12 - WIDE], [0.6, 12 - WIDE]])));
    const output = add("Output shaft", C.shaft, join(rod("z", 1.35, -26, 10.4), rod("z", 2.4, -27.6, -26), rod("z", 1.9, -19.5, -17.5)));
    const layshaft = add("Layshaft", C.shaft, rod("z", 1.3, -18.6, 16));
    const fixed = { head: add("Layshaft gear", C.fixed, gear(32, r(32), 12 - WIDE, 12 + WIDE, { bore: 1.3, slant: -0.32, web: [3.9, 2.2, 0.5] })) }, loose = {}, hubs = {}, rings = [], forks = {};
    for (const [g, { teeth, z, side }] of Object.entries(gears)) {
      if (!teeth) continue;
      const slant = g === "R" ? 0 : 0.32;
      fixed[g] = add("Layshaft gear", C.fixed, gear(teeth[0], r(teeth[0]), -WIDE, WIDE, { bore: 1.3, slant, web: r(teeth[0]) > 4.6 ? [4.3, 2.4, 0.5] : undefined }));
      loose[g] = add(g === "R" ? "Reverse gear" : `Gear ${g}`, C.loose, looseGear(teeth[1], r(teeth[1]), -slant, -side, 1.42));
      loose[g].z = fixed[g].z = z;
    }
    const idler = add("Reverse idler", C.fixed, join(gear(18, r(18), -WIDE, WIDE, { bore: 0.7 })));
    add("Idler shaft", C.shaft, move(rod("z", 0.68, -10.6, -5.2), ...idle, 0));
    for (const [name, { z, x }] of Object.entries(collars)) {
      hubs[name] = [add("Hub", C.shaft, hubShape(1.35)), add("Collar", C.collar, collarShape())];
      for (const side of [1, -1]) rings.push({ part: add("Blocker ring", C.ring, blockerShape(side)), name, side, z });
      forks[name] = [add("Shift fork", C.fork, forkShape(x, RAIL)), add("Selector rail", C.light, join(move(rod("z", 0.44, -24, 15.5), x, RAIL, 0), move(block(-0.55, 0.55, -0.35, 1.3, -21.4, -20.7), x, RAIL, 0), move(block(-0.55, 0.55, -0.35, 1.3, -19.3, -18.6), x, RAIL, 0)))];
    }
    let lever = null, pistons = null;
    if (automated) {
      pistons = Object.keys(collars).map((name) => {
        const { x } = collars[name];
        add("Shift actuator", C.fork, join(move(pipe("z", 0.62, 1.05, -31.5, -25, 28), x * 1.75, RAIL, 0), move(rod("z", 1.05, -32, -31.5, 28), x * 1.75, RAIL, 0)));
        return { name, part: add("Piston", C.light, join(move(rod("z", 0.6, -28.8, -28), x * 1.75, RAIL, 0), move(rod("z", 0.3, -28, -23.6), x * 1.75, RAIL, 0), block(Math.min(x, x * 1.75) - 0.3, Math.max(x, x * 1.75) + 0.3, RAIL - 0.3, RAIL + 0.3, -23.9, -23.4))) };
      });
      add("Clutch actuator", C.fork, join(move(pipe("z", 1.15, 1.7, 14.5, 20, 30), 0, 8.4, 0), move(rod("z", 1.7, 14, 14.5, 30), 0, 8.4, 0)));
      pistons.clutch = add("Clutch piston", C.light, join(move(rod("z", 1.1, 16.6, 17.4, 24), 0, 8.4, 0), move(rod("z", 0.45, 17.4, 22.2), 0, 8.4, 0), block(-0.5, 0.5, 2.6, 8.9, 21.9, 22.4)));
    } else {
      lever = add("Gear lever", C.collar, join(rod("y", 0.42, -2.6, 9), move(rod("y", 0.95, -0.9, 0.9), 0, 0, 0), move(turned([[0, -1.1], [0.9, -0.8], [1.2, 0], [0.9, 0.8], [0, 1.1]].map(([a, b]) => [Math.max(a, 0.001), b]), 20), 0, 9.4, 0)));
    }

    const state = { gear: "1", clutch: 1, c12: -1, c34: 0, c5R: 0, press: 0, lx: -1, ly: 1, wE: CRUISE, wI: CRUISE, wO: CRUISE / ratioOf("1"), aE: 0, aI: 0, aO: 0 };
    const pose = (S) => {
      const aL = layAt(S), on = lockedIn(S), drive = !!on && S.clutch > 0.04, viaLay = drive && on !== "4", tone = (yes) => (yes ? C.power : null);
      clutch.place(S.aE, S.aI, S.clutch);
      if (pistons) pistons.clutch.place = shift(0, 0, 2 * (1 - S.clutch));
      input.place = spinZ(S.aI);
      output.place = spinZ(S.aO);
      layshaft.place = spinZ(aL, ...lay);
      fixed.head.place = spinZ(aL, ...lay);
      idler.place = spinZ(idlerAt(S), ...idle, gears.R.z);
      input.tone = output.tone = tone(drive);
      layshaft.tone = fixed.head.tone = tone(viaLay);
      idler.tone = tone(on === "R" && drive);
      for (const g in loose) {
        fixed[g].place = spinZ(aL, ...lay, gears[g].z);
        loose[g].place = spinZ(gearAt(g, S), 0, 0, gears[g].z);
        fixed[g].tone = loose[g].tone = tone(viaLay && on === g);
      }
      for (const name in collars) {
        const { z } = collars[name], used = drive && gears[on].collar === name, out = S[name] * THROW;
        hubs[name][0].place = spinZ(S.aO, 0, 0, z);
        hubs[name][1].place = spinZ(S.aO + 180 / DOGS, 0, 0, z + out);
        hubs[name].forEach((p) => { p.tone = tone(used); });
        forks[name][0].place = shift(0, 0, z + out);
        forks[name][1].place = shift(0, 0, out);
        pistons?.forEach?.((p) => { if (p.name === name) p.part.place = shift(0, 0, out); });
      }
      rings.forEach(({ part: ring, name, side, z }) => {
        const near = S[name] * side, pushed = near > 0.1 && near < 0.6;
        ring.place = spinZ(S.aO + (pushed ? 3 * S.press : 0), 0, 0, z + (near > 0.1 ? 0.05 * side : 0));
        ring.tone = pushed && S.press > 0.05 ? C.red : null;
      });
      // The finger below the pivot moves a rail one way, so the knob above moves the other way
      if (lever) lever.place = then(swing([1, 0, 0], Math.atan(S.ly * THROW / 2.4) / GearKit.RAD), swing([0, 0, 1], -Math.atan(S.lx * 1.3 / 2.4) / GearKit.RAD), shift(0, RAIL + 3.2, -20));
    };
    // Whatever is locked together turns together
    const tie = (S) => {
      const on = lockedIn(S);
      if (on) S.wI = S.wO * ratioOf(on);
      if (S.clutch > 0.98) { if (on) S.wE = S.wI; else S.wI = S.wE; }
    };
    const settle = (S, dt) => {
      const on = lockedIn(S);
      if (!on) { S.wE = S.wI = toward(S.wE, IDLE, 30 * dt); S.wO = toward(S.wO, 0, 8 * dt); return; }
      S.wI = toward(S.wI, on === "R" ? CREEP : CRUISE, 14 * dt);
      S.wO = S.wI / ratioOf(on);
      S.wE = S.wI;
    };
    const align = (g) => (S) => {
      const off = wrap(gearAt(g, S) - S.aO, 360 / DOGS), per = gearAt(g, { ...S, aI: S.aI + 1 }) - gearAt(g, S);
      return ["aI", -off / per];
    }; // the shaft to turn, and how far
    const NAME = (g) => (g === "R" ? "reverse" : g === "N" ? "neutral" : ({ 1: "1st", 2: "2nd", 3: "3rd", 4: "4th", 5: "5th" })[g]);
    const plan = (from, to) => {
      if (automated && !(Number(from) > 0) && Number(to) > 1) return [...plan(from, "1").map((s) => ({ ...s, gear: "1" })), ...plan("1", to)]; // the computer always pulls away in 1st
      const hard = !(Number(from) > 0) && Number(to) > 2;
      const steps = [], a = gears[from], b = gears[to], halt = from === "R" || to === "R" || (from === "N" && to !== "N"), up = Number(to) > Number(from);
      const same = a && b && a.collar === b.collar;
      if (from !== "N") {
        steps.push({ title: automated ? "The clutch opens" : "Clutch pedal down", time: 1.3, to: () => ({ clutch: 0, wE: IDLE + 14 }),
          text: automated ? "The computer eases off the engine. Oil pressure pushes the clutch piston, and the clutch lets go. From here on, nothing drives the wheels."
            : "The pressure plate lifts off the clutch disc. The engine is cut off, so there is no force left on the gear teeth." });
      } else if (b) {
        steps.push({ title: automated ? "The clutch opens" : "Clutch pedal down", time: 1.1, to: () => ({ clutch: 0, wE: IDLE }), text: "The engine idles on by itself. The input shaft and all the gears are now free." });
      }
      if (halt) steps.push({ title: "The car stands still", time: 1.3, to: () => ({ wO: 0, wE: IDLE, ...(a ? {} : { wI: 0 }) }), text: to === "R" || from === "R" ? "Reverse turns the output shaft the other way, so the car has to stop first." : "The output shaft doesn't turn. The gears slow down and stop as well." });
      if (a) steps.push({ title: `${NAME(from)[0].toUpperCase() + NAME(from).slice(1)} comes out`, time: 1.1, to: () => ({ [a.collar]: 0, ly: 0 }),
        text: `The fork slides the collar back to the middle. ${from === "4" ? "The input shaft" : `Gear ${from}`} now spins freely. This is neutral.` });
      if (b) {
        if (!same) steps.push({ title: automated ? "The next fork is chosen" : "Across the gate", time: a ? 0.9 : 0.7, to: () => ({ lx: b.lever[0] }),
          text: automated ? "Another piston gets the oil pressure, so another fork will move." : "Moving the lever sideways picks another rail, and with it another fork and collar." });
        steps.push({ title: "The speeds are matched", time: 1.8, to: (S) => ({ [b.collar]: [b.side * 0.4, 0, 0.3], ly: [b.lever[1] * 0.4, 0, 0.3], press: [1, 0.1, 0.35], wI: [S.wO * ratioOf(to), 0.3, 1], wE: [halt ? IDLE : clamp(Math.abs(S.wO * ratioOf(to)), IDLE, 130), 0.2, 1] }),
          text: halt ? "Nothing is turning, so the blocker ring has little to do." : `The collar presses the blocker ring onto the gear's cone. The rubbing ${up ? "slows" : "speeds"} the gear, the layshaft and the input shaft ${up ? "down" : "up"} until gear and output shaft turn at the same speed.` });
        steps.push({ title: `${NAME(to)[0].toUpperCase() + NAME(to).slice(1)} locks in`, time: 1.1, align: align(to), to: () => ({ [b.collar]: [b.side, 0.35, 1], ly: [b.lever[1], 0.35, 1], press: [0, 0, 0.4] }),
          text: to === "4" ? "The collar slides over the teeth of the input shaft itself. Input and output are now one shaft, so 4th is a direct drive." : "The blocker ring lets the collar through. It slides over the small dog teeth and locks the gear to the output shaft." });
      }
      steps.push(b ? { title: automated ? "The clutch closes" : "Clutch pedal up", time: halt ? 2 : 1.4, to: (S) => (halt ? { clutch: 1, wE: [IDLE + 6, 0, 0.4], wO: [(IDLE + 6) / ratioOf(to), 0.15, 0.9] } : { clutch: 1, wE: [S.wO * ratioOf(to), 0, 0.7] }),
        text: hard ? `The car pulls away in ${NAME(to)}, but the clutch has to slip for a long time and gets hot. In 1st this is much easier.` : halt ? "The clutch slips at first and slowly takes the car along. Then it grips fully." : `The clutch grips again. The engine now turns ${up ? "slower" : "faster"} than before at the same road speed.` }
        : { title: automated ? "The clutch closes" : "Clutch pedal up", time: 1.1, to: () => ({ clutch: 1, wE: IDLE, wI: IDLE }), text: "The engine turns the input shaft and the gears, but no collar is locked, so nothing reaches the wheels." });
      return steps;
    };
    const says = (S) => {
      const on = lockedIn(S);
      return { engine: S.wE * RPM, input: S.wI * RPM, output: Math.abs(S.wO) * RPM, ratio: on ? Math.abs(ratioOf(on)) : null, clutch: S.clutch, pull: on ? S.clutch * Math.abs(ratioOf(on)) : 0 };
    };
    const model = {
      look: { yaw: 1.05, pitch: 0.24 }, middle: [0, 0, 2], parts,
      points: [[-9, -13, -28], [9, -13, -28], [0, automated ? 9 : 19.5, -20], [0, automated ? 9 : 17, -25], [0, 10, 32], [0, -11, 32], [10, 0, 32], [-10, 0, 32], ...(automated ? [[0, 8, -33]] : [])],
      shells: [part("Gearbox housing", C.light, housing(3.2, -8, 6.7, -17, 16.4)), part("Bell housing", C.light, bell(16.4, 30))],
    };
    return spreadOut({ gears: ["R", "N", "1", "2", "3", "4", "5"], tour: ["1", "2", "3", "4", "5", "4", "3", "2", "1", "N", "R", "N"], start: "1", first: ["1", "2"], model, state, pose, tie, settle, plan, says, ratioOf, lockedIn, angles: ["E", "I", "O"], collars: Object.keys(collars),
      apply: (S, g) => { for (const c in collars) S[c] = 0; if (gears[g]) S[gears[g].collar] = gears[g].side; } }, [0.4, 0.45, 0.45], (name, z) => {
      if (CLUTCH_APART[name]) return [0, 0, CLUTCH_APART[name]];
      if (name === "Input shaft") return [0, 0, 5];
      if (/^Layshaft/.test(name)) return [0, -7, 0];
      if (/idler/i.test(name)) return [7, -2, 0];
      if (/fork|rail|lever|actuator|piston/i.test(name)) return [0, 6, 0];
      if (name !== "Output shaft") return [0, 0, z * 0.45];
    });
  };

  /* ---------- Two shafts, for the sequential and the dual-clutch ---------- */
  // Every gear drives its partner directly. The loose gears and the collars are on the output shaft, on top.
  const directPairs = (apart, sum, gears) => {
    const M = 2 * apart / sum, r = (teeth) => teeth * M / 2, low = [0, -apart], way = (p, q) => Math.atan2(q[1] - p[1], q[0] - p[0]) / GearKit.RAD;
    const { teeth: [one, two], idler: mid } = gears.R, a = r(one + mid), b = r(two + mid), y = (a * a - b * b - apart * apart) / (2 * apart);
    const idle = [Math.sqrt(b * b - y * y), y];
    const idlerAt = (shaft) => meshed(way(low, idle), one, shaft, mid);
    return {
      r, low, idle, idlerAt,
      // One pair of gears turns the output against the input. With the idler of reverse, they turn the same way.
      ratioOf: (g) => (gears[g] ? gears[g].teeth[1] / gears[g].teeth[0] * (g === "R" ? 1 : -1) : 0),
      looseAt: (g, shaft) => (g === "R" ? meshed(way(idle, [0, 0]), mid, idlerAt(shaft), two) : meshed(90, gears[g].teeth[0], shaft, gears[g].teeth[1])),
    };
  };
  const NTH = (g) => (g === "R" ? "reverse" : g === "N" ? "neutral" : ({ 1: "1st", 2: "2nd", 3: "3rd" })[g] ?? g + "th");
  const Nth = (g) => NTH(g)[0].toUpperCase() + NTH(g).slice(1);

  /* ---------- Sequential ---------- */
  // Dog rings carry six big teeth on each side that drop between six on the gear. The play between them is 8 degrees.
  const SIX = 60, CATCH = 26, REACH = 0.95;
  const dogs = (from, to) => range(6, (i) => extrude("z", sector(2.55, 3.65, i * SIX, 13), from, to));
  const dogRingShape = () => join(
    turned([[2.94, -0.6], [3.8, -0.6], [3.8, -0.4], [3.35, -0.4], [3.35, 0.4], [3.8, 0.4], [3.8, 0.6], [2.94, 0.6]]),
    band("z", around(splined(DOGS, 2.82, 2.53, 0.2), 2.94), splined(DOGS, 2.82, 2.53, 0.2), -0.6, 0.6), dogs(0.6, 1.3), dogs(-1.3, -0.6));
  const dogGear = (teeth, r, slant, side) => {
    const body = gear(teeth, r, -WIDE, WIDE, { bore: 1.42, slant, web: r > 4.9 ? [r * 0.86, 3.9, 0.45] : undefined });
    return join(body, side > 0 ? dogs(WIDE, WIDE + 0.7) : dogs(-WIDE - 0.7, -WIDE));
  };
  const SQ = {
    apart: 8, sum: 50, order: ["R", "N", "1", "2", "3", "4", "5", "6"],
    gears: {
      1: { teeth: [14, 36], z: 5, collar: "c12", side: -1 }, 2: { teeth: [18, 32], z: 12, collar: "c12", side: 1 },
      3: { teeth: [21, 29], z: 2.1, collar: "c34", side: 1 }, 4: { teeth: [23, 27], z: -4.9, collar: "c34", side: -1 },
      5: { teeth: [25, 25], z: -7.8, collar: "c56", side: 1 }, 6: { teeth: [27, 23], z: -14.8, collar: "c56", side: -1 },
      R: { teeth: [13, 32], z: -17.7, collar: "cR", side: 1, idler: 16 },
    },
    collars: { c12: 8.5, c34: -1.4, c56: -11.3, cR: -21.2 },
  };
  const sequential = () => {
    const { gears, collars, order, apart, sum } = SQ, { r, low, idle, idlerAt, ratioOf, looseAt } = directPairs(apart, sum, gears), RAIL = 7.2, DRUM = 10.9, TURN = 40;
    // How far a groove of the drum has pushed its fork, at any place between two gears
    const pushed = (name, d) => {
      const i = Math.round(d), g = order[i], own = gears[g]?.collar === name ? gears[g].side : 0;
      return own * (1 - ease(span(Math.abs(d - i), 0.2, 0.45)));
    };
    const lockedIn = (S) => { const g = order[Math.round(S.d)]; return gears[g] && Math.abs(pushed(gears[g].collar, S.d)) > 0.6 ? g : undefined; };
    const parts = [], add = (...of) => { parts.push(part(...of)); return parts.at(-1); };
    const clutch = clutchParts(27, -apart);
    parts.push(...clutch.list);
    const input = add("Input shaft", C.shaft, rod("z", 0.95, -20.5, 27)), output = add("Output shaft", C.shaft, join(rod("z", 1.35, -29, 14.5), rod("z", 2.4, -30.6, -29)));
    const fixed = {}, loose = {}, rings = {}, forks = {};
    for (const [g, { teeth, z, side }] of Object.entries(gears)) {
      const slant = g === "R" ? 0 : 0.22;
      fixed[g] = add("Input gear", C.fixed, gear(teeth[0], r(teeth[0]), -WIDE, WIDE, { bore: 0.95, slant }));
      loose[g] = add(g === "R" ? "Reverse gear" : `Gear ${g}`, C.loose, dogGear(teeth[1], r(teeth[1]), -slant, -side));
    }
    const idler = add("Reverse idler", C.fixed, gear(16, r(16), -WIDE, WIDE, { bore: 0.7 }));
    add("Idler shaft", C.shaft, move(rod("z", 0.68, -20.4, -15), ...idle, 0));
    for (const [name, z] of Object.entries(collars)) {
      rings[name] = [add("Hub", C.shaft, band("z", splined(DOGS, 2.5, 2.74), around(splined(DOGS, 2.5, 2.74), 1.35), -0.6, 0.6)), add("Dog ring", C.collar, dogRingShape())];
      forks[name] = add("Shift fork", C.fork, join(forkShape(0, RAIL), block(-0.42, 0.42, RAIL + 0.7, DRUM - 2.15, -0.34, 0.34)));
      forks[name].z = z;
    }
    add("Fork rail", C.light, move(rod("z", 0.44, -25, 14.5), 0, RAIL, 0));
    const drum = add("Shift drum", C.loose, join(rod("z", 2.2, -24.5, 12), rod("z", 0.8, -26, 14)));
    // The groove that is under the pin when the drum is at d. The pins sit at the bottom.
    const grooves = Object.keys(collars).map((name) => {
      const line = range(8 * 12 + 1, (i) => { const d = -0.5 + i / 12, a = -90 - d * TURN; return { a, z: collars[name] + pushed(name, clamp(d, 0, 7)) * REACH }; });
      const tris = line.slice(1).flatMap((q, i) => { const p = line[i], at = ({ a, z }, side) => [...polar(2.24, a), z + side * 0.42]; return GearKit.quad(at(p, -1), at(p, 1), at(q, 1), at(q, -1)); });
      return add("Groove", C.dark, GearKit.finish(tris));
    });
    const star = add("Shift lever", C.collar, join(turned([[0.8, 12.6], [1.7, 12.6], [1.7, 13.6], [0.8, 13.6]]), extrude("z", [[-0.7, 1.2], [0.7, 1.2], [0.45, 8], [-0.45, 8]], 12.8, 13.4), move(rod("z", 0.9, 12.3, 15.6), 0, 8, 0)));

    const state = { gear: "1", d: 2, arm: 0, cut: 0, clutch: 1, wE: CRUISE, wI: CRUISE, wO: CRUISE / ratioOf("1"), aE: 0, aI: 0, aO: 0 };
    const pose = (S) => {
      const on = lockedIn(S), drive = !!on && S.clutch > 0.04 && S.cut < 0.9, tone = (yes) => (yes ? C.power : null);
      clutch.place(S.aE, S.aI, S.clutch);
      input.place = spinZ(S.aI, ...low);
      output.place = spinZ(S.aO);
      input.tone = output.tone = tone(drive);
      idler.place = spinZ(idlerAt(S.aI), ...idle, gears.R.z);
      idler.tone = tone(drive && on === "R");
      for (const g in gears) {
        fixed[g].place = spinZ(S.aI, ...low, gears[g].z);
        loose[g].place = spinZ(looseAt(g, S.aI), 0, 0, gears[g].z);
        fixed[g].tone = loose[g].tone = tone(drive && on === g);
      }
      for (const name in collars) {
        const z = collars[name], out = pushed(name, S.d) * REACH;
        rings[name][0].place = spinZ(S.aO, 0, 0, z);
        rings[name][1].place = spinZ(S.aO + 180 / DOGS, 0, 0, z + out);
        rings[name].forEach((p) => { p.tone = tone(drive && gears[on].collar === name); });
        forks[name].place = shift(0, 0, z + out);
      }
      drum.place = spinZ(S.d * TURN, 0, DRUM);
      grooves.forEach((g) => { g.place = drum.place; });
      star.place = spinZ(-24 * S.arm, 0, DRUM);
    };
    const tie = (S) => {
      const on = lockedIn(S);
      if (on) S.wI = S.wO * ratioOf(on);
      if (S.clutch > 0.98) { if (on) S.wE = S.wI; else S.wI = S.wE; }
    };
    const settle = (S, dt) => {
      const on = lockedIn(S);
      if (!on) { S.wE = S.wI = toward(S.wE, IDLE, 30 * dt); S.wO = toward(S.wO, 0, 8 * dt); return; }
      S.wI = toward(S.wI, on === "R" ? CREEP : CRUISE, 14 * dt);
      S.wO = S.wI / ratioOf(on);
      S.wE = S.wI;
    };
    // The dogs should meet flank to flank, ready to push
    const align = (g) => (S) => {
      const half = (180 / DOGS), off = wrap(looseAt(g, S.aI) - (S.aO + half) + CATCH * (g === "R" ? 1 : -1), SIX), per = looseAt(g, S.aI + 1) - looseAt(g, S.aI);
      return ["aI", -off / per];
    };
    const one = (from, to) => {
      const i = order.indexOf(from), j = order.indexOf(to), by = j - i, up = by > 0, still = i < 2 || j < 2, steps = [];
      if (still) {
        steps.push({ title: "Clutch in", time: 1.1, to: () => ({ clutch: 0, wE: IDLE }), text: "To start or stop, this gearbox needs its clutch like any other." });
        if (from !== "N") steps.push({ title: "The car stands still", time: 1.2, to: () => ({ wO: 0 }), text: "The output shaft and all the gears come to rest." });
        else steps.push({ title: "The gears stop", time: 0.7, to: () => ({ wI: 0, wO: 0 }), text: "Without the engine, the input shaft slows down and stops." });
        steps.push({ title: "The drum turns one place", time: 1.3, align: gears[to] ? align(to) : undefined, alignAt: [0, 0.3], to: () => ({ d: [j, 0.2, 1], arm: [0, 0, 1] }), jolt: up ? 1 : -1,
          text: to === "N" ? "The groove pulls the fork back to the middle. No dog ring touches a gear, so this is neutral." : `A bend in the groove pushes the fork sideways. The dog ring drops into ${to === "R" ? "the reverse gear" : `gear ${to}`}.` });
        steps.push(to === "N" ? { title: "Clutch out", time: 1, to: () => ({ clutch: 1, wE: IDLE, wI: IDLE }), text: "The input shaft and the gears spin, but the output shaft gets nothing." }
          : { title: "Clutch out", time: 2, to: () => ({ clutch: 1, wE: [IDLE + 6, 0, 0.4], wO: [(IDLE + 6) / ratioOf(to), 0.15, 0.9] }), text: "The clutch slips until the car is moving. After this, you can leave it alone." });
        return steps;
      }
      return [
        { title: up ? "Pull the lever" : "Push the lever", time: 1.1, to: () => ({ arm: up ? 1 : -1, cut: 1, d: i + by * 0.2 }), text: up ? "A sensor feels the pull and cuts the spark for a few hundredths of a second. The engine stops pushing, so the dogs are no longer squeezed together." : "A short blip of the throttle takes the load off the dogs and speeds the engine up for the lower gear." },
        { title: `${Nth(from)} lets go`, time: 1, to: () => ({ d: i + by * 0.5 }), text: `The drum turns. Its groove slides the fork, and the dog ring comes out of gear ${from}. For a moment no gear is locked.` },
        { title: `${Nth(to)} drops in`, time: 1.3, align: align(to), alignAt: [0.42, 0.6], to: (S) => ({ d: [j, 0.6, 1], arm: 0, wE: [S.wO * ratioOf(to), 0, 0.4] }), text: `${gears[from].collar === gears[to].collar ? "The same dog ring" : "The next groove moves another dog ring. It"} drops into gear ${to}. The dogs are big and have wide gaps, so they catch even when the speeds don't quite match. You hear a clack.` },
        { title: "Power again", time: 1, to: () => ({ cut: 0 }), text: `The spark comes back. The engine pulls in ${NTH(to)}, and the clutch was never touched.` },
      ];
    };
    // No gear can be skipped, so a far one is reached one place at a time
    const plan = (from, to) => {
      const i = order.indexOf(from), j = order.indexOf(to), by = Math.sign(j - i), steps = [];
      for (let k = i; k !== j; k += by) steps.push(...one(order[k], order[k + by]).map((s) => ({ ...s, gear: order[k + by] })));
      return steps;
    };
    const says = (S) => { const on = lockedIn(S); return { engine: S.wE * RPM, input: S.wI * RPM, output: Math.abs(S.wO) * RPM, ratio: on ? Math.abs(ratioOf(on)) : null, clutch: S.clutch, pull: on ? S.clutch * (1 - S.cut) * Math.abs(ratioOf(on)) : 0 }; };
    const model = {
      look: { yaw: 1.05, pitch: 0.24 }, middle: [0, 0, 0], parts,
      points: [[-9, -12, -31], [9, -12, -31], [0, 14, -26], [4, 19.5, 14], [-4, 19.5, 14], [0, 3, 32], [0, -19, 32], [10, -8, 32], [-10, -8, 32]],
      shells: [part("Gearbox housing", C.light, housing(4.8, -8, 6.7, -23.6, 16.4)), part("Bell housing", C.light, bell(16.4, 30, -apart))],
    };
    return spreadOut({ gears: order, tour: ["1", "2", "3", "4", "5", "6", "5", "4", "3", "2", "1", "N", "R", "N"], start: "1", first: ["1", "2"], model, state, pose, tie, settle, plan, says, ratioOf, lockedIn, angles: ["E", "I", "O"], apply: (S, g) => { S.d = order.indexOf(g); } }, [0.4, 0.4, 0.4], (name, z) => {
      if (CLUTCH_APART[name]) return [0, 0, CLUTCH_APART[name]];
      if (/^Input/.test(name)) return [0, -6, 0];
      if (/idler/i.test(name)) return [7, -2, 0];
      if (/drum|groove|lever/i.test(name)) return [0, 9, 0];
      if (/fork/i.test(name)) return [0, 5, 0];
      if (name !== "Output shaft") return [0, 0, z * 0.4];
    });
  };

  /* ---------- Dual-clutch ---------- */
  // Odd gears are on the inner shaft with clutch 1, even gears and reverse on the hollow shaft with clutch 2.
  const DC = {
    apart: 8.4, sum: 56,
    gears: {
      1: { teeth: [12, 44], z: -6.8, collar: "c13", side: 1, shaft: 1 }, 3: { teeth: [22, 34], z: -13.8, collar: "c13", side: -1, shaft: 1 },
      5: { teeth: [30, 26], z: -16.7, collar: "c57", side: 1, shaft: 1 }, 7: { teeth: [35, 21], z: -23.7, collar: "c57", side: -1, shaft: 1 },
      2: { teeth: [17, 39], z: 13, collar: "c24", side: 1, shaft: 2 }, 4: { teeth: [26, 30], z: 6, collar: "c24", side: -1, shaft: 2 },
      6: { teeth: [33, 23], z: 3.1, collar: "c6R", side: 1, shaft: 2 }, R: { teeth: [13, 38], z: -3.9, collar: "c6R", side: -1, shaft: 2, idler: 16 },
    },
    collars: { c13: { z: -10.3, x: -1.8 }, c57: { z: -20.2, x: -0.6 }, c24: { z: 9.5, x: 0.6 }, c6R: { z: -0.4, x: 1.8 } },
  };
  const dualClutch = () => {
    const { gears, collars, apart, sum } = DC, { r, low, idle, idlerAt, ratioOf, looseAt } = directPairs(apart, sum, gears), RAIL = 8.1, Y = -apart;
    const locked = (S) => Object.keys(gears).filter((g) => S[gears[g].collar] * gears[g].side > 0.6);
    const lockedIn = (S) => locked(S).sort((p, q) => S["k" + gears[q].shaft] - S["k" + gears[p].shaft]).find((g) => S["k" + gears[g].shaft] > 0.04) ?? (S.k1 + S.k2 < 0.05 ? locked(S)[0] : undefined);
    const parts = [], add = (...of) => { parts.push({ whole: true, ...part(...of) }); return parts.at(-1); };
    const cut = (...of) => { const p = add(...of); p.whole = false; return p; };
    /* The two clutches, one inside the other */
    const drum = cut("Clutch drum", C.dark, turned([[2, 20], [9.8, 20], [9.8, 28.4], [1, 28.4], [1, 27.9], [9.3, 27.9], [9.3, 20.5], [6.3, 20.5], [6.3, 25.4], [6, 25.4], [6, 20.5], [2, 20.5]], 72));
    add("Engine shaft", C.dark, rod("z", 2.2, 28.4, 33));
    const engineShaft = parts.at(-1);
    const hub1 = cut("Odd clutch hub", C.fixed, turned([[0.9, 26.4], [6.9, 26.4], [6.9, 21.4], [6.6, 21.4], [6.6, 26], [1.8, 26], [1.8, 25], [0.9, 25]], 72));
    const hub2 = cut("Even clutch hub", C.fixed, turned([[1.5, 21], [3.4, 21], [3.4, 25.2], [3.1, 25.2], [3.1, 21.4], [1.5, 21.4]], 72));
    const packs = { 1: [6.9, 9.3], 2: [3.4, 6] }, plates = [];
    for (const n of [1, 2]) range(9, (i) => {
      const [a, b] = packs[n], lining = i % 2 === 1;
      const shape = turned(lining ? [[a, -0.13], [b - 0.25, -0.13], [b - 0.25, 0.13], [a, 0.13]] : [[a + 0.25, -0.13], [b, -0.13], [b, 0.13], [a + 0.25, 0.13]], 64);
      plates.push({ n, i, lining, part: cut(lining ? "Friction plate" : "Steel plate", lining ? C.lining : C.light, shape) });
    });
    const pistons = { 1: cut("Odd clutch piston", C.held, turned([[7.1, 20.6], [9.2, 20.6], [9.2, 21.05], [7.1, 21.05]], 64)), 2: cut("Even clutch piston", C.held, turned([[3.7, 20.6], [5.9, 20.6], [5.9, 21.05], [3.7, 21.05]], 64)) };
    const shafts = {
      1: add("Inner shaft", C.shaft, rod("z", 0.85, -25.6, 26.4)),
      2: add("Hollow shaft", C.shaft, pipe("z", 0.98, 1.45, -5.4, 21.4)),
    };
    const output = add("Output shaft", C.shaft, join(rod("z", 1.35, -31, 15.5), rod("z", 2.4, -32.6, -31)));
    const fixed = {}, loose = {}, hubs = {}, forks = {}, blockers = [];
    for (const [g, { teeth, z, side, shaft }] of Object.entries(gears)) {
      const slant = g === "R" ? 0 : 0.28;
      fixed[g] = add(shaft === 1 ? "Odd gear" : "Even gear", C.fixed, gear(teeth[0], r(teeth[0]), -WIDE, WIDE, { bore: shaft === 1 ? 0.85 : 1.45, slant, web: r(teeth[0]) > 4.6 ? [4.1, 2.3, 0.45] : undefined }));
      loose[g] = add(g === "R" ? "Reverse gear" : `Gear ${g}`, C.loose, looseGear(teeth[1], r(teeth[1]), -slant, -side, 1.42));
    }
    const idler = add("Reverse idler", C.fixed, gear(16, r(16), -WIDE, WIDE, { bore: 0.7 }));
    add("Idler shaft", C.shaft, move(rod("z", 0.68, -6.6, -1.2), ...idle, 0));
    for (const [name, { z, x }] of Object.entries(collars)) {
      hubs[name] = [add("Hub", C.shaft, hubShape(1.35)), add("Collar", C.collar, collarShape())];
      for (const side of [1, -1]) { const b = add("Blocker ring", C.ring, blockerShape(side)); b.at = { name, z }; blockers.push(b); }
      forks[name] = [add("Shift fork", C.fork, forkShape(x, RAIL)), add("Selector rail", C.light, move(rod("z", 0.4, -26, 15.5), x, RAIL, 0))];
    }
    const state = { gear: "1", next: "2", k1: 1, k2: 0, c13: 1, c57: 0, c24: 1, c6R: 0, wE: CRUISE, w1: CRUISE, w2: 0, wO: CRUISE / ratioOf("1"), aE: 0, a1: 0, a2: 0, aO: 0 };
    state.w2 = state.wO * ratioOf("2");
    const pose = (S) => {
      const on = lockedIn(S), using = on ? gears[on].shaft : 0, tone = (yes) => (yes ? C.power : null), live = (g) => locked(S).includes(g) && S["k" + gears[g].shaft] > 0.04, flows = (n) => S["k" + n] > 0.04 && locked(S).some((g) => gears[g].shaft === n);
      drum.place = engineShaft.place = spinZ(S.aE, 0, Y);
      drum.tone = engineShaft.tone = tone(using && flows(using));
      hub1.place = spinZ(S.a1, 0, Y);
      hub2.place = spinZ(S.a2, 0, Y);
      hub1.tone = shafts[1].tone = tone(flows(1));
      hub2.tone = shafts[2].tone = tone(flows(2));
      shafts[1].place = spinZ(S.a1, 0, Y);
      shafts[2].place = spinZ(S.a2, 0, Y);
      plates.forEach(({ n, i, lining, part: p }) => {
        p.place = spinZ(lining ? S["a" + n] : S.aE, 0, Y, 25.1 - i * mix(0.42, 0.29, S["k" + n]));
        p.tone = tone(flows(n) && !lining);
      });
      for (const n of [1, 2]) pistons[n].place = spinZ(S.aE, 0, Y, mix(0, 1.35, S["k" + n]));
      output.place = spinZ(S.aO);
      output.tone = tone(flows(1) || flows(2));
      idler.place = spinZ(idlerAt(S.a2), ...idle, gears.R.z);
      idler.tone = tone(live("R"));
      for (const g in gears) {
        const a = S["a" + gears[g].shaft];
        fixed[g].place = spinZ(a, ...low, gears[g].z);
        loose[g].place = spinZ(looseAt(g, a), 0, 0, gears[g].z);
        fixed[g].tone = loose[g].tone = live(g) ? C.power : null;
      }
      for (const name in collars) {
        const { z } = collars[name], out = S[name] * THROW, own = locked(S).find((g) => gears[g].collar === name);
        hubs[name][0].place = spinZ(S.aO, 0, 0, z);
        hubs[name][1].place = spinZ(S.aO + 180 / DOGS, 0, 0, z + out);
        hubs[name].forEach((p) => { p.tone = own ? (live(own) ? C.power : C.spring) : null; }); // light blue: locked and waiting
        forks[name].forEach((p, i) => { p.place = shift(0, 0, (i ? 0 : z) + out); });
      }
      blockers.forEach((b) => { b.place = spinZ(S.aO, 0, 0, b.at.z); });
    };
    const tie = (S) => {
      locked(S).forEach((g) => { S["w" + gears[g].shaft] = S.wO * ratioOf(g); });
      for (const n of [1, 2]) if (S["k" + n] > 0.98) { if (locked(S).some((g) => gears[g].shaft === n)) S.wE = S["w" + n]; else S["w" + n] = S.wE; }
    };
    const settle = (S, dt) => {
      const on = lockedIn(S);
      if (!on) { S.wE = toward(S.wE, IDLE, 30 * dt); S.wO = toward(S.wO, 0, 8 * dt); S.w1 = toward(S.w1, 0, 20 * dt); S.w2 = toward(S.w2, 0, 20 * dt); return; }
      const key = "w" + gears[on].shaft;
      S[key] = toward(S[key], on === "R" ? CREEP : CRUISE, 14 * dt);
      S.wO = S[key] / ratioOf(on);
      S.wE = S[key];
      const other = "w" + (3 - gears[on].shaft);
      if (!locked(S).some((g) => "w" + gears[g].shaft === other)) S[other] = toward(S[other], 0, 12 * dt);
    };
    const align = (g) => (S) => {
      const key = "a" + gears[g].shaft, off = wrap(looseAt(g, S[key]) - S.aO, 360 / DOGS), per = looseAt(g, S[key] + 1) - looseAt(g, S[key]);
      return [key, -off / per];
    };
    const k = (g) => "k" + gears[g].shaft, w = (g) => "w" + gears[g].shaft, col = (g) => gears[g].collar;
    const goesIn = (g, title, text) => ({ title, text, time: 1.7, align: align(g), alignAt: [0.42, 0.6], to: (S) => ({ [col(g)]: [gears[g].side, 0.6, 1], [w(g)]: [S.wO * ratioOf(g), 0, 0.4], next: g }) });
    const guess = (g, up) => { const n = Number(g) + (up ? 1 : -1); return n >= 1 && n <= 7 ? String(n) : n < 1 ? "2" : "6"; };
    const plan = (from, to, S) => {
      if (!(Number(from) > 0) && Number(to) > 1) return [...plan(from, "1", S).map((s) => ({ ...s, gear: "1" })), ...plan("1", to, { next: "2" })]; // always pulls away in 1st
      const steps = [], waiting = from === "N" ? null : S.next;
      const halt = from === "N" || to === "N" || from === "R" || to === "R";
      if (halt) {
        if (from !== "N") {
          steps.push({ title: "Both clutches open", time: 1.2, to: () => ({ k1: 0, k2: 0, wE: IDLE }), text: "The oil pressure drops, and both sets of plates let go." });
          steps.push({ title: "The car stands still", time: 1.2, to: () => ({ wO: 0 }), text: "The output shaft and the gears locked to it come to rest." });
          steps.push({ title: "The old gears come out", time: 1.1, to: () => ({ c13: 0, c57: 0, c24: 0, c6R: 0, w1: 0, w2: 0, next: null }), text: "The forks slide the collars back to the middle." });
        }
        if (to === "N") return steps;
        steps.push(goesIn(to, `${Nth(to)} locks in`, to === "R" ? "Reverse is on the hollow shaft, so clutch 2 will drive it. The idler gear between its two gears turns the output the other way." : "The fork locks gear 1 while both clutches are still open."));
        steps.push({ title: `Clutch ${gears[to].shaft} closes slowly`, time: 2.2, to: () => ({ [k(to)]: 1, wE: [IDLE + 6, 0, 0.4], wO: [(IDLE + 6) / ratioOf(to), 0.15, 0.9] }), text: "The computer lets the plates slip for a moment to pull away gently. No pedal is needed." });
        if (to !== "R") steps.push(goesIn("2", "2nd gets ready", "Clutch 2 is still open, so the hollow shaft is free. Gear 2 is locked in now, long before it is needed."));
        return steps;
      }
      const up = Number(to) > Number(from), path = gears[from].shaft === gears[to].shaft ? [String(Number(from) + (up ? 1 : -1)), to] : [to];
      let now = from, ready = waiting;
      path.forEach((g, n) => {
        const last = n === path.length - 1, was = now, wanted = last ? guess(g, up) : to;
        if (ready !== g) {
          if (ready) { const wrong = ready; steps.push({ title: `${Nth(wrong)} comes out again`, time: 1, gear: was, to: () => ({ [col(wrong)]: 0, next: null }), text: `The computer had guessed ${NTH(wrong)}, but ${NTH(g)} is needed. This is the only time a dual-clutch has to make you wait.` }); }
          steps.push({ ...goesIn(g, `${Nth(g)} locks in`, `The free shaft is brought to the right speed and the fork locks gear ${g}. ${Nth(was)} is still pulling the car.`), gear: was });
        }
        steps.push({ title: "The clutches swap", time: 1.7, gear: g, to: (S) => ({ [k(was)]: [0, 0.1, 0.9], [k(g)]: [1, 0.1, 0.9], wE: [S.wO * ratioOf(g), 0.15, 0.95], next: was }),
          text: `Clutch ${gears[was].shaft} opens while clutch ${gears[g].shaft} closes. One takes over from the other, so the car is pulled all the time.${last ? "" : ` ${Nth(to)} is on the same shaft as ${NTH(was)}, so ${NTH(g)} has to fill in for a moment.`}` });
        steps.push({ title: `${Nth(was)} comes out`, time: 1, gear: g, to: () => ({ [col(was)]: 0, next: null }), text: "Its shaft no longer carries any force, so the collar slides out easily." });
        steps.push({ ...goesIn(wanted, `${Nth(wanted)} gets ready`, last ? `The computer expects ${NTH(wanted)} next and locks it in already. It waits with its clutch open.` : `Now the free shaft can be set to ${NTH(wanted)}.`), gear: g });
        now = g;
        ready = wanted;
      });
      return steps;
    };
    const says = (S) => { const on = lockedIn(S), pulls = [1, 2].reduce((sum, n) => { const g = locked(S).find((q) => gears[q].shaft === n); return sum + (g ? S["k" + n] * Math.abs(ratioOf(g)) : 0); }, 0);
      return { engine: S.wE * RPM, input: S.w1 * RPM, input2: S.w2 * RPM, output: Math.abs(S.wO) * RPM, ratio: on ? Math.abs(ratioOf(on)) : null, k1: S.k1, k2: S.k2, next: S.next, pull: pulls }; };
    const model = {
      look: { yaw: 1.05, pitch: 0.24 }, middle: [0, -3, 0], parts, cut: { a: [1, 0, 0], b: [0, 1, 0], at: [0, Y, 0] },
      points: [[-9, -13, -33], [9, -13, -33], [0, 11, -27], [0, 11.5, 17], [0, 3, 33], [0, -19.4, 32], [10, -8, 32], [-10, -8, 32]],
      shells: [part("Gearbox housing", C.light, housing(3.6, -8.4, 7.3, -26.6, 16.8)), part("Bell housing", C.light, bell(16.8, 30, Y))],
    };
    return spreadOut({ gears: ["R", "N", "1", "2", "3", "4", "5", "6", "7"], tour: ["1", "2", "3", "4", "5", "6", "7", "6", "4", "3", "2", "1", "N", "R", "N"], start: "1", first: ["1", "2"], model, state, pose, tie, settle, plan, says, ratioOf, lockedIn, locked, angles: ["E", "1", "2", "O"], apply: (S, g) => { for (const c in collars) S[c] = 0; S.k1 = S.k2 = 0; S.next = null; if (gears[g]) { S[col(g)] = gears[g].side; S[k(g)] = 1; } } }, [0.4, 0.35, 0.5], (name, z, p) => {
      const plate = plates.find((q) => q.part === p);
      if (plate) return [0, 0, (plate.n === 1 ? 13 : 7) - plate.i * 0.55];
      const clutch = { "Engine shaft": 27, "Clutch drum": 22, "Odd clutch hub": 17, "Even clutch hub": 8, "Odd clutch piston": 7, "Even clutch piston": 1 }[name];
      if (clutch) return [0, 0, clutch];
      if (name === "Inner shaft") return [0, -9, 0];
      if (name === "Hollow shaft" || /^(Odd|Even) gear$/.test(name)) return [0, -6, 0];
      if (/idler/i.test(name)) return [8, -2, 0];
      if (/fork|rail/i.test(name)) return [0, 5, 0];
      if (name !== "Output shaft") return [0, 0, z * 0.35];
    });
  };

  /* ---------- Close-ups ---------- */
  // One gear, its blocker ring, the hub and the collar, cut open. All sizes are those of the gearbox.
  const synchro = () => {
    const parts = [], add = (...of) => { parts.push(part(...of)); return parts.at(-1); };
    const shaft = add("Output shaft", C.shaft, rod("z", 1.35, -5.8, 2.8)), wheel = add("Gear", C.fixed, move(looseGear(32, 4.74, -0.32, 1, 1.42), 0, 0, -BESIDE));
    const ring = add("Blocker ring", C.ring, blockerShape(-1)), hub = add("Hub", C.fork, hubShape(1.35)), collar = add("Collar", C.collar, collarShape()), fork = add("Shift fork", C.fork, extrude("z", [...arc(0, 0, 4.4, 100, 215, 18), ...arc(0, 0, 3.36, 215, 100, 18)], -0.34, 0.34));
    shaft.whole = fork.whole = true;
    const state = { x: 0, press: 0, turn: 0, wG: 70, wO: 40, aG: 0, aO: 0 };
    const pose = (S) => {
      const on = S.x < -0.6, hot = S.press > 0.05;
      shaft.place = spinZ(S.aO);
      hub.place = spinZ(S.aO);
      collar.place = spinZ(S.aO + 180 / DOGS, 0, 0, S.x * THROW);
      fork.place = shift(0, 0, S.x * THROW);
      ring.place = spinZ(S.aO + S.turn * 3.75, 0, 0, -0.05 * S.press);
      wheel.place = spinZ(S.aG);
      ring.tone = hot ? C.red : null;
      [shaft, hub, collar, wheel].forEach((p) => { p.tone = on ? C.power : null; });
    };
    const loop = [
      { title: "Neutral", time: 1.6, to: () => ({}), text: "The gear spins freely on the shaft, here faster than the shaft itself. The collar sits in the middle and turns with the hub." },
      { title: "The ring rubs on the cone", time: 1.5, to: () => ({ x: -0.36, press: [1, 0.4, 1], turn: [1, 0.3, 0.7] }), text: "The fork pushes the collar, and the collar pushes the blocker ring onto the gear's cone. The gear drags the ring round a little, until the ring's teeth stand in the collar's way." },
      { title: "The speeds become equal", time: 2.4, to: () => ({ wG: [40, 0, 0.9] }), text: "As long as the speeds differ, the rubbing holds the ring in that blocking place. However hard you push, the collar can't get past. The cone acts like a small brake." },
      { title: "The ring gives way", time: 1.1, align: () => ["aG", -wrap(state.aG - state.aO, 360 / DOGS)], to: () => ({ turn: [0, 0.2, 0.9], x: [-0.46, 0.5, 1], press: [0.6, 0.2, 1] }), text: "Both turn at the same speed, so nothing drags the ring any more. The collar nudges it aside, and the teeth line up." },
      { title: "The collar locks", time: 1.3, to: () => ({ x: -1, press: [0, 0, 0.4] }), text: "The collar slides over the ring and over the gear's dog teeth. Gear, hub and shaft are now one piece, without a scrape." },
      { title: "Drive", time: 2, to: () => ({}), text: "The force goes from the gear through its dog teeth into the collar, on to the hub and into the shaft." },
      { title: "Back to neutral", time: 1.4, to: () => ({ x: 0, wG: [70, 0.6, 1] }), text: "The fork pulls the collar back. The gear is free again." },
    ];
    return { state, pose, loop, angles: ["G", "O"], tie: (S) => { if (S.x < -0.6) S.wG = S.wO; }, says: (S) => ({ wheel: S.wG * RPM, shaft: S.wO * RPM }),
      model: { look: { yaw: 1.2, pitch: 0.42 }, middle: [0, 0, -1.5], parts, cut: { a: [1, 0, 0], b: [0, 1, 0] }, points: [[0, 5.1, -4.7], [0, -5.1, -4.7], [5.1, 0, -4.7], [-5.1, 0, -4.7], [0, 0, 2.8], [0, 4, 1], [4, 0, 1], [0, -4, 1], [-4, 0, 1], [0, 0, -5.8]] } };
  };
  // A dog ring between two gears
  const dogBox = () => {
    const parts = [], add = (...of) => { parts.push(part(...of)); return parts.at(-1); };
    const shaft = add("Output shaft", C.shaft, rod("z", 1.35, -7.4, 7.4)), front = add("Gear 2", C.loose, move(dogGear(32, 5.12, -0.22, -1), 0, 0, BESIDE)), back = add("Gear 1", C.loose, move(dogGear(36, 5.76, -0.22, 1), 0, 0, -BESIDE));
    const hub = add("Hub", C.shaft, band("z", splined(DOGS, 2.5, 2.74), around(splined(DOGS, 2.5, 2.74), 1.35), -0.6, 0.6)), ring = add("Dog ring", C.collar, dogRingShape()), fork = add("Shift fork", C.fork, extrude("z", [...arc(0, 0, 4.5, -18, 198, 28), ...arc(0, 0, 3.4, 198, -18, 28)], -0.32, 0.32));
    // Gear 2 turns faster than gear 1 for the same input shaft
    const RATIO = (36 / 14) / (32 / 18), state = { x: -1, load: 1, wA: 34, wB: 34 * RATIO, wO: 34, aA: -CATCH, aB: 20, aO: 0 };
    const pose = (S) => {
      const on = S.load > 0.1 && Math.abs(S.x) > 0.6 ? Math.sign(S.x) : 0, tone = (yes) => (yes ? C.power : null);
      shaft.place = hub.place = spinZ(S.aO);
      ring.place = spinZ(S.aO, 0, 0, S.x * REACH);
      fork.place = shift(0, 0, S.x * REACH);
      back.place = spinZ(S.aA);
      front.place = spinZ(S.aB);
      back.tone = tone(on < 0);
      front.tone = tone(on > 0);
      shaft.tone = hub.tone = ring.tone = tone(on);
    };
    const line = (key) => (S) => [key, -wrap(S[key] - S.aO + CATCH, SIX)];
    const loop = [
      { title: "Drive in gear 1", time: 1.8, to: () => ({}), text: "Six dogs on the ring push against six dogs on gear 1. Gear 2 spins freely beside it, faster, because it has a higher ratio." },
      { title: "The load goes", time: 0.9, to: () => ({ load: 0 }), text: "The spark is cut. The dogs no longer press on each other, so they can slide apart." },
      { title: "The ring slides across", time: 1, to: () => ({ x: 0 }), text: "The fork moves the ring to the middle. It touches neither gear." },
      { title: "The ring drops into gear 2", time: 1.3, align: line("aB"), alignAt: [0.42, 0.6], to: (S) => ({ wB: [S.wO, 0, 0.4], x: [1, 0.6, 1] }), text: "The gaps are much wider than the dogs. The ring can fall in without waiting for the speeds to match exactly." },
      { title: "Drive in gear 2", time: 2, to: () => ({ load: [1, 0, 0.4] }), text: "The dogs of gear 2 catch the ring and push it round." },
      { title: "And back again", time: 1.6, align: line("aA"), alignAt: [0.45, 0.6], to: (S) => ({ load: [0, 0, 0.2], x: [-1, 0.62, 1], wA: [S.wO, 0.2, 0.42] }), mid: true, text: "Changing down works the same way, with a blip of the throttle to speed the engine up." },
    ];
    return { state, pose, loop, angles: ["A", "B", "O"], says: () => ({}), tie: (S) => { if (S.x < -0.6) { S.wA = S.wO; S.wB = S.wO * RATIO; } else if (S.x > 0.6) { S.wB = S.wO; S.wA = S.wO / RATIO; } },
      model: { look: { yaw: 1.05, pitch: 0.28 }, parts, points: [[0, 6, -4.7], [0, -6, -4.7], [6, 0, -4.7], [-6, 0, -4.7], [0, 5.4, 4.7], [0, -5.4, 4.7], [5.4, 0, 4.7], [0, 0, 7.4], [0, 0, -7.4]] } };
  };

  return { manual, sequential, dualClutch, synchro, dogBox, spreadOut, C, part, wrap, toward, hubShape, collarShape, blockerShape, looseGear, forkShape, housing, bell, clutchParts, RPM, IDLE, CRUISE, CREEP, DOGS, THROW, WIDE };
})();
