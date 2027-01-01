// Animates the engine cross sections in every chapter. Both engines in a
// chapter are drawn from one crank angle, 0 to 720 degrees, 0 being piston at
// the top. 4-stroke: 0 intake, 180 compression, 360 power, 540 exhaust.
// 2-stroke: power from 0, compression from 180, then again from 360.
(() => {
  const CRANK_Y = 500, THROW = 52; // same units as the SVGs
  const PIN_TO_CROWN = 34;
  const DECK = 242; // bottom of the cylinder head
  const CAM = { nose: 30, base: 20, tip: 5 }; // cam shape, sets the valve lift
  const VALVES = { intake: 120, exhaust: 600 }; // crank angle at full lift
  const COLOR = { air: "#9fd4f5", fuel: "#ffcb52", burnt: "#96a6ab" };

  const rad = (deg) => deg * Math.PI / 180;
  const clamp = (n) => Math.max(0, Math.min(1, n));
  const span = (a, from, to) => clamp((a - from) / (to - from));
  const mix = (p, q, t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];

  // How far a flat-topped valve is pushed down by its cam. Cams turn at half crank speed.
  const lift = (camDeg) => Math.max(0, CAM.nose * Math.cos(rad(camDeg)) + CAM.tip - CAM.base);

  // Position along a line of points, t from 0 to 1
  const along = (points, t) => {
    const at = clamp(t) * (points.length - 1);
    const i = Math.min(Math.floor(at), points.length - 2);
    return mix(points[i], points[i + 1], at - i);
  };

  const finder = (svg) => (name) => svg.querySelector(`[data-move="${name}"]`);
  const put = (el, value) => el.setAttribute("transform", value);

  // Dots of gas. u and v are an even scatter: a share of the width and height.
  const makeDots = (parent, count) => Array.from({ length: count }, (_, i) => {
    const el = document.createElementNS("http://www.w3.org/2000/svg", "circle");
    el.setAttribute("r", 3.2);
    parent.append(el);
    return { el, u: ((i + 0.5) * 0.7549) % 1, v: ((i + 0.5) * 0.5698) % 1, fuel: i % 4 === 0 };
  });
  const placeDot = (dot, [x, y], color, opacity) => {
    dot.el.setAttribute("cx", x);
    dot.el.setAttribute("cy", y);
    dot.el.setAttribute("fill", color);
    dot.el.setAttribute("opacity", opacity);
  };

  // Moves piston, rod and crank. Returns the height of the piston's top face.
  const moveCrank = (find, a, rodLength) => {
    const pinX = 180 + THROW * Math.sin(rad(a));
    const pinY = CRANK_Y - THROW * Math.cos(rad(a));
    const wristY = pinY - Math.sqrt(rodLength ** 2 - (pinX - 180) ** 2);
    const crown = wristY - PIN_TO_CROWN;
    put(find("piston"), `translate(0 ${crown})`);
    put(find("crank"), `translate(180 ${CRANK_Y}) rotate(${a})`);
    put(find("rod"), `translate(180 ${wristY}) rotate(${-Math.atan2(pinX - 180, pinY - wristY) * 180 / Math.PI})`);
    return crown;
  };

  /* ---------- 4-stroke, petrol or diesel ---------- */
  const fourStroke = (svg) => {
    const diesel = svg.dataset.engine === "diesel";
    const find = finder(svg);
    const dots = makeDots(find("dots"), 30);
    if (diesel) dots.forEach((dot) => { dot.fuel = false; });
    const eng = {
      diesel, dots, find,
      portY: diesel ? 206 : 208,
      valveX: diesel ? { intake: 136, exhaust: 224 } : { intake: 147, exhaust: 213 },
      move: Object.fromEntries(["chamber", "heat", "spark", "spray",
        "intake-valve", "intake-spring", "intake-cam", "exhaust-valve", "exhaust-spring", "exhaust-cam"]
        .map((name) => [name, find(name)])),
      flames: svg.querySelectorAll('[data-move="flame"]'),
    };
    return (a) => drawEngine(eng, a);
  };

  const drawEngine = (eng, a) => {
    const { move, diesel } = eng;
    const crown = moveCrank(eng.find, a, 170);

    // Valves, springs and cams
    for (const side of ["intake", "exhaust"]) {
      const cam = (a - VALVES[side]) / 2;
      const open = lift(cam);
      put(move[`${side}-valve`], `translate(0 ${open})`);
      put(move[`${side}-spring`], `translate(0 -54) scale(1 ${(32 - open) / 32})`);
      put(move[`${side}-cam`], `rotate(${cam})`);
    }

    // Space above the piston. The petrol roof is peaked, the diesel piston has a bowl.
    const roof = (x) => diesel ? DECK : DECK - 20 * (1 - Math.abs(x - 180) / 65);
    const floor = (x) => crown + (diesel && Math.abs(x - 180) < 25 ? 11 : 0);
    move.chamber.setAttribute("d", diesel
      ? `M116 ${DECK} H244 V${crown + 15} H116Z`
      : `M116 ${DECK} L180 222 L244 ${DECK} V${crown + 1} H116Z`);

    // Heat: squeezing warms the gas (diesel far more), burning peaks, then it cools
    const squeezed = span(a, 220, 360) ** 3 * (diesel ? 0.65 : 0.25);
    const burning = 0.9 - 0.65 * span(a, 400, 540);
    const lit = diesel ? span(a, 358, 385) : span(a, 372, 400);
    const cooling = 0.25 * (1 - span(a, 540, 700));
    move.heat.setAttribute("opacity", a < 360 ? squeezed : a < 540 ? Math.max(squeezed || 0, burning * lit) : cooling);

    // Flame: petrol spreads out from the plug, diesel burns around the spray
    const spread = diesel ? span(a, 358, 425) : span(a, 350, 405);
    const reach = spread * (diesel ? 75 : 130);
    eng.flames.forEach((f) => {
      if (diesel) {
        f.setAttribute("rx", reach);
        f.setAttribute("ry", reach * 0.9);
      } else {
        f.setAttribute("r", reach);
      }
      f.setAttribute("opacity", 0.95 * (1 - span(a, 400, 500)));
    });
    if (move.spark) move.spark.setAttribute("opacity", a > 338 && a < 362 ? 1 : 0);
    move.spray.setAttribute("opacity", (diesel ? a > 350 && a < 388 : a > 25 && a < 130) ? 1 : 0);

    // Gas dots: in through the intake port, along for the ride, out through the exhaust
    const { portY, valveX } = eng;
    eng.dots.forEach((dot, i) => {
      const order = i / eng.dots.length;
      const x = 122 + dot.u * 116;
      const home = [x, roof(x) + 4 + dot.v * Math.max(0, floor(x) - roof(x) - 8)];
      const enter = span(a, 8 + order * 130, 68 + order * 130);
      const leave = span(a, 520 + order * 130, 580 + order * 130);
      const route = (t, side, outX) => {
        const bend = [valveX[side], portY + 6];
        const seat = [valveX[side] + (side === "intake" ? -20 : 20) * (diesel ? 1 : 0.9), DECK + 5];
        if (t < 0.4) return mix([outX, portY], bend, t / 0.4);
        if (t < 0.6) return mix(bend, seat, (t - 0.4) / 0.2);
        return mix(seat, home, (t - 0.6) / 0.4);
      };
      const at = leave > 0 ? route(1 - leave, "exhaust", 336) : route(enter, "intake", 24);
      const burnt = diesel ? a > 362 + order * 50 : Math.hypot(home[0] - 180, home[1] - 226) < reach || a > 420;
      // Burning gas is shown by the flame, so its dots return as the flame fades
      const seen = burnt ? span(a, 410, 480) : 1;
      placeDot(dot, at, burnt ? COLOR.burnt : dot.fuel ? COLOR.fuel : COLOR.air, enter === 0 || leave === 1 ? 0 : seen);
    });
  };

  /* ---------- 2-stroke, small petrol kind ---------- */
  const twoStroke = (svg) => {
    const find = finder(svg);
    // Fresh mix waits a whole turn in the crankcase before it is used, so three
    // batches overlap: one coming in, one in use, one on its way out.
    const batches = [0, 1, 2].map(() => makeDots(find("dots"), 24));
    const TOP = 213; // bottom of the cylinder head

    return (angle) => {
      const crown = moveCrank(find, angle, 200);
      const a = angle % 360;
      const p = a > 330 ? a - 360 : a; // -30 to 330, so the firing around 0 is in one piece
      find("chamber").setAttribute("d", `M116 ${TOP} H130 Q180 186 230 ${TOP} H244 V${crown + 1} H116Z`);

      // The reeds are pulled open while the rising piston sucks on the crankcase
      const open = Math.sin(Math.PI * span(a, 185, 355));
      put(find("reed-top"), `rotate(${-20 * open} 68 479)`);
      put(find("reed-bottom"), `rotate(${20 * open} 68 501)`);

      find("spark").setAttribute("opacity", p > -20 && p < 2 ? 1 : 0);
      const reach = 130 * span(p, -8, 42);
      find("flame").setAttribute("r", reach);
      find("flame").setAttribute("opacity", 0.95 * (1 - span(p, 38, 100)));
      const squeezed = 0.25 * span(p, 260, 330);
      find("heat").setAttribute("opacity", p > 180 ? squeezed
        : Math.max(p < 12 ? 0.25 : 0, span(p, 10, 38) * (0.9 - 0.65 * span(p, 38, 110)) * (1 - span(p, 110, 190))));

      const roof = (x) => TOP - 13.5 * Math.max(0, 1 - ((x - 180) / 50) ** 2);
      batches.forEach((dots, turn) => dots.forEach((dot, i) => {
        const t = a + 360 * turn; // this batch's own clock, 0 to 1080
        const order = i / dots.length;
        const x = 122 + dot.u * 116;
        const inCylinder = [x, roof(x) + 4 + dot.v * Math.max(0, crown - roof(x) - 8)];
        // Half wait under the piston, half around the crank
        const pair = Math.floor(i / 2) + 0.5;
        const p1 = (pair * 0.618) % 1, p2 = (pair * 0.383) % 1;
        const inCrankcase = i % 2
          ? [136 + p1 * 88, crown + 62 + p2 * Math.max(0, 436 - crown - 62)]
          : [180 + (76 + 7 * p2) * Math.cos(p1 * 2 * Math.PI), CRANK_Y + (76 + 7 * p2) * Math.sin(p1 * 2 * Math.PI)];

        const enter = span(t, 190 + order * 100, 245 + order * 100);
        const transfer = span(t, 480 + order * 60, 535 + order * 60);
        const lost = i % 8 === 3; // slips straight out of the exhaust, unburnt
        const leave = lost ? span(t, 560, 618) : span(t, 822 + order * 75, 890 + order * 75);

        const out = [inCylinder, [238, 299], [336, 299]];
        const at = leave > 0 ? along(out, leave)
          : transfer > 0 ? along([inCrankcase, [112, 436], [92, 424], [92, 318], [120, 306], inCylinder], transfer)
          : along([[24, 490], [80, 490], inCrankcase], enter);
        const burnt = !lost && t > 712 && (Math.hypot(inCylinder[0] - 180, inCylinder[1] - 203) < reach || t > 762);
        const seen = burnt ? span(t, 765, 820) : 1;
        placeDot(dot, at, burnt ? COLOR.burnt : dot.fuel || lost ? COLOR.fuel : COLOR.air, enter === 0 || leave === 1 ? 0 : seen);
      }));
    };
  };

  /* ---------- Bore and stroke, with the torque worked out ---------- */
  const UNITS_PER_MM = 1.3; // scale of these two drawings
  const ROD_RATIO = 3.4; // rod length / crank radius, the same in both engines
  const SQUEEZE = 10.5; // compression ratio

  // Rod angle in degrees, and how far down the stroke the piston is (0 to 1)
  const rodAngle = (a) => Math.asin(Math.sin(rad(a)) / ROD_RATIO) * 180 / Math.PI;
  const pistonDrop = (a) => (1 - Math.cos(rad(a)) + ROD_RATIO * (1 - Math.cos(rad(rodAngle(a))))) / 2;

  // Gas pressure in bar above the outside air. A simple textbook-style curve.
  const pressure = (a) => {
    if (a < 180) return 0;
    if (a >= 540) return pressure(539.999) * (1 - span(a, 540, 585)) ** 2;
    const volume = 1 + (SQUEEZE - 1) * pistonDrop(a);
    const burn = span(a, 352, 395);
    return (SQUEEZE / volume) ** 1.32 - 1 + 90 * burn * burn * (3 - 2 * burn) * volume ** -1.25;
  };

  // Sizes in mm, pressure in bar. Gives forces in kN, lever arm in mm, torque in Nm.
  const torqueSums = (bore, stroke, a) => {
    const theta = a % 360, phi = rodAngle(a), p = pressure(a);
    const F = p * Math.PI * bore ** 2 / 4 / 10000;
    const R = F / Math.cos(rad(phi));
    const d = stroke / 2 * Math.sin(rad(theta + phi));
    return { theta, phi, p, F, R, d, T: R * d };
  };

  const boreStroke = (svg) => {
    const find = finder(svg);
    const [bore, stroke, deck, valveX, portY] = ["bore", "stroke", "deck", "valve", "port"].map((k) => Number(svg.dataset[k]));
    const r = stroke / 2 * UNITS_PER_MM, rod = r * ROD_RATIO, half = bore / 2 * UNITS_PER_MM;
    const dots = makeDots(find("dots"), 26);
    const line = (name, ...points) => find(name).setAttribute("d", "M" + points.map((p) => p.join(" ")).join("L"));
    const text = (name, [x, y]) => { find(name).setAttribute("x", x); find(name).setAttribute("y", y + 7); };
    const C = [180, CRANK_Y];

    const arrow = (name, from, dir, length) => {
      const el = find(name);
      el.style.display = find(name + "-text").style.display = length < 14 ? "none" : "";
      const tip = [from[0] + dir[0] * length, from[1] + dir[1] * length];
      const barb = (turn) => {
        const c = Math.cos(turn), s = Math.sin(turn);
        return [tip[0] - 11 * (dir[0] * c - dir[1] * s), tip[1] - 11 * (dir[0] * s + dir[1] * c)];
      };
      el.setAttribute("d", `M${from.join(" ")}L${tip.join(" ")}M${barb(0.5).join(" ")}L${tip.join(" ")}L${barb(-0.5).join(" ")}`);
      return tip;
    };

    return (a) => {
      const { theta, phi, F, R } = torqueSums(bore, stroke, a);
      const pin = [180 + r * Math.sin(rad(theta)), CRANK_Y - r * Math.cos(rad(theta))];
      const wrist = [180, pin[1] - rod * Math.cos(rad(phi))];
      const crown = wrist[1] - 30;
      put(find("piston"), `translate(0 ${crown})`);
      put(find("crank"), `translate(180 ${CRANK_Y}) rotate(${a})`);
      put(find("rod"), `translate(180 ${wrist[1]}) rotate(${-phi})`);
      for (const side of ["intake", "exhaust"]) {
        const cam = (a - VALVES[side]) / 2, open = lift(cam);
        put(find(`${side}-valve`), `translate(0 ${open})`);
        put(find(`${side}-spring`), `translate(0 -54) scale(1 ${(32 - open) / 32})`);
        put(find(`${side}-cam`), `rotate(${cam})`);
      }

      // Gas
      find("chamber").setAttribute("d", `M${180 - half + 1} ${deck} H${180 + half - 1} V${crown + 1} H${180 - half + 1}Z`);
      const reach = 1.1 * half * span(a, 350, 395);
      find("flame").setAttribute("r", reach * 1.3);
      find("flame").setAttribute("opacity", 0.95 * (1 - span(a, 400, 500)));
      find("heat").setAttribute("opacity", a < 360 ? 0.25 * span(a, 220, 360) ** 3
        : a < 540 ? Math.max(0.25, (0.9 - 0.65 * span(a, 400, 540)) * span(a, 372, 400)) : 0.25 * (1 - span(a, 540, 700)));
      find("spark").setAttribute("opacity", a > 338 && a < 362 ? 1 : 0);
      dots.forEach((dot, i) => {
        const order = i / dots.length;
        const home = [180 + (dot.u * 2 - 1) * (half - 7), deck + 4 + dot.v * Math.max(0, crown - deck - 8)];
        const enter = span(a, 8 + order * 130, 68 + order * 130), leave = span(a, 520 + order * 130, 580 + order * 130);
        const way = (s) => [[180 + s * (half + 58), portY], [180 + s * (valveX + 8), portY], [180 + s * (valveX + 16), deck + 5], home];
        const at = leave > 0 ? along(way(1), 1 - leave) : along(way(-1), enter);
        const burnt = a > 420 || Math.hypot(home[0] - 180, home[1] - deck) < reach;
        placeDot(dot, at, burnt ? COLOR.burnt : dot.fuel ? COLOR.fuel : COLOR.air, enter === 0 || leave === 1 ? 0 : burnt ? span(a, 410, 480) : 1);
      });

      // Lines and angles. d runs from the crank centre to the rod's line, at a right angle to it.
      const along1 = [Math.sin(rad(phi)), Math.cos(rad(phi))]; // direction down the rod
      const reachDown = (C[0] - wrist[0]) * along1[0] + (C[1] - wrist[1]) * along1[1];
      const foot = [wrist[0] + along1[0] * reachDown, wrist[1] + along1[1] * reachDown];
      const side = Math.sign(foot[0] - 180) || 1;
      const arm = Math.hypot(foot[0] - 180, foot[1] - CRANK_Y);
      line("axis", wrist, C);
      line("extension", pin, foot);
      line("r", C, pin);
      line("d", C, foot);
      const toC = arm > 14 ? [(C[0] - foot[0]) / arm, (C[1] - foot[1]) / arm] : [0, 0];
      const up = [-along1[0], -along1[1]], q = 9;
      line("corner", [foot[0] + toC[0] * q, foot[1] + toC[1] * q], [foot[0] + (toC[0] + up[0]) * q, foot[1] + (toC[1] + up[1]) * q], [foot[0] + up[0] * q, foot[1] + up[1] * q]);
      const turn = theta > 180 ? theta - 360 : theta; // draw the short way round
      find("theta").setAttribute("d", `M180 ${CRANK_Y - 28} A28 28 0 0 ${turn > 0 ? 1 : 0} ${180 + 28 * Math.sin(rad(turn))} ${CRANK_Y - 28 * Math.cos(rad(turn))}`);
      const pr = rod * 0.42;
      find("phi").setAttribute("d", `M180 ${wrist[1] + pr} A${pr} ${pr} 0 0 ${phi > 0 ? 0 : 1} ${180 + pr * along1[0]} ${wrist[1] + pr * along1[1]}`);

      const push = 3.1; // units per kN
      const tipF = arrow("F", wrist, [0, 1], F * push);
      const tipR = arrow("R", wrist, along1, R * push);
      text("F-text", [180 - side * 17, tipF[1] - 8]);
      text("R-text", [tipR[0] + side * 19, tipR[1] - 14]);
      text("theta-text", [180 + 43 * Math.sin(rad(turn / 2)), CRANK_Y - 43 * Math.cos(rad(turn / 2))]);
      text("phi-text", [180 + (pr + 15) * Math.sin(rad(phi / 2)), wrist[1] + (pr + 15) * Math.cos(rad(phi / 2))]);
      text("r-text", [180 + (r + 19) * Math.sin(rad(theta)), CRANK_Y - (r + 19) * Math.cos(rad(theta))]);
      text("d-text", [(180 + foot[0]) / 2 + 15 * along1[0], (CRANK_Y + foot[1]) / 2 + 15 * along1[1]]);
      find("d-text").style.display = arm < 12 ? "none" : "";
      find("theta-text").style.display = Math.abs(turn) < 12 ? "none" : "";
      find("phi-text").style.display = Math.abs(phi) < 4 ? "none" : "";
    };
  };

  // The live numbers next to the drawings
  const formulaPanel = (panel, svgs) => {
    const sizes = svgs.map((svg) => [Number(svg.dataset.bore), Number(svg.dataset.stroke)]);
    const cells = (name) => [...panel.querySelectorAll(`[data-value="${name}"]`)];
    const all = Object.fromEntries(["p", "theta", "phi", "F", "R", "d", "T"].map((name) => [name, cells(name)]));
    const show = (n, digits, unit) => {
      const s = n.toFixed(digits);
      return (Number(s) === 0 ? s.replace("-", "") : s.replace("-", "\u2212")) + unit;
    };
    return (a) => {
      const sums = sizes.map(([bore, stroke]) => torqueSums(bore, stroke, a));
      all.p[0].textContent = show(sums[0].p, 0, " bar");
      all.theta[0].textContent = show(sums[0].theta, 0, "°");
      all.phi[0].textContent = show(sums[0].phi, 0, "°");
      sums.forEach((s, i) => {
        all.F[i].textContent = show(s.F, 1, " kN");
        all.R[i].textContent = show(s.R, 1, " kN");
        all.d[i].textContent = show(s.d, 1, " mm");
        all.T[i].textContent = show(s.T, 0, " Nm");
      });
    };
  };

  /* ---------- Primary and secondary forces, and the rocking they cause ---------- */
  const MOVING = { mass: 0.5, crank: 0.043, rod: 0.146, rpm: 3000, spacing: 0.09 }; // kg and metres
  const LEAN = MOVING.crank / MOVING.rod;
  const KICK = MOVING.mass * MOVING.crank * (MOVING.rpm * Math.PI / 30) ** 2 / 1000; // kN
  const primary = (deg) => KICK * Math.cos(rad(deg));
  const secondary = (deg) => KICK * LEAN * Math.cos(rad(2 * deg));

  // An up (positive) or down arrow, with a dark edge so it shows on any background
  const upArrow = (find, name, x, y, length, head = 9) => {
    const end = y - length, back = end + Math.sign(length) * head;
    const d = Math.abs(length) < 5 ? "" : `M${x} ${y}V${end}M${x - head} ${back}L${x} ${end}L${x + head} ${back}`;
    find(name).setAttribute("d", d);
    find(name + "-edge").setAttribute("d", d);
    return end;
  };
  // An arrow in any direction, given as how far it reaches across and down
  const freeArrow = (find, name, [x, y], across, down, head = 14) => {
    const length = Math.hypot(across, down), turn = Math.atan2(down, across), tip = [x + across, y + down];
    const barb = (side) => [tip[0] - head * Math.cos(turn + side), tip[1] - head * Math.sin(turn + side)];
    const d = length < 5 ? "" : `M${x} ${y}L${tip}M${barb(0.75)}L${tip}L${barb(-0.75)}`;
    find(name).setAttribute("d", d);
    find(name + "-edge").setAttribute("d", d);
    return tip;
  };
  const label = (el, x, y, shown) => {
    el.setAttribute("x", x);
    el.setAttribute("y", y + 7);
    el.style.display = shown ? "" : "none";
  };
  // A rubber mount drawn as a spring between the engine and the car. lift is how far its top has risen.
  const mount = (el, lift, ground = 604) => {
    const x = Number(el.dataset.x), top = Number(el.dataset.top) - lift, step = (ground - top) / 6;
    el.setAttribute("d", `M${x} ${top}` + [1, 2, 3, 4, 5].map((i) => `L${x + (i % 2 ? 11 : -11)} ${top + step * i}`).join("") + `L${x} ${ground}`);
  };

  /* Where the forces come from: bench engines whose rod length can be changed.
     Forces here are shares of the biggest primary force; push turns them into arrow lengths. */
  const BENCH = { crank: 46, y: 400, push: 90, stroke: 86 };
  const shares = (deg, rod) => {
    const F1 = Math.cos(rad(deg)), F2 = Math.cos(rad(2 * deg)) / rod;
    return { F1, F2, F: F1 + F2 };
  };
  // How much lower a leaning rod holds the piston than an upright one, in crank lengths
  const leanDrop = (deg, rod) => rod - Math.sqrt(rod ** 2 - Math.sin(rad(deg)) ** 2);
  const dial = (el, name) => Number(el.closest(".stage").querySelector("." + name).value);

  // Draws block, crank, rod and piston. upright is the slotted-bar engine.
  const bench = (svg, upright) => {
    const find = finder(svg), cx = Number(svg.dataset.cx), { crank: r, y } = BENCH;
    const shape = (name, d) => find(name)?.setAttribute("d", d);
    let drawnRod = 0;
    const move = (a) => {
      const rod = dial(svg, "rod");
      if (rod !== drawnRod) {
        drawnRod = rod;
        const top = y - (rod + 1) * r - 29;
        const block = `M${cx - 48} ${top}H${cx + 48}V${y - 90}L${cx + 74} ${y - 66}V${y + 62}Q${cx + 74} ${y + 70} ${cx + 66} ${y + 70}H${cx - 66}Q${cx - 74} ${y + 70} ${cx - 74} ${y + 62}V${y - 66}L${cx - 48} ${y - 90}Z`;
        shape("block", block);
        shape("rest", `M${cx - 48} ${top - 16}${block.slice(block.indexOf("H"))}`);
        shape("bore", `M${cx - 37.5} ${top}H${cx + 37.5}V${y - 86}L${cx + 66} ${y - 61}V${y + 62}H${cx - 66}V${y - 61}L${cx - 37.5} ${y - 86}Z`);
        shape("head", `M${cx - 48} ${top + 0.5}V${top - 9}Q${cx - 48} ${top - 16} ${cx - 41} ${top - 16}H${cx + 41}Q${cx + 48} ${top - 16} ${cx + 48} ${top - 9}V${top + 0.5}Z`);
      }
      const drop = upright ? 0 : leanDrop(a, rod) * r;
      const pin = [cx + r * Math.sin(rad(a)), y - r * Math.cos(rad(a))];
      const wrist = pin[1] - rod * r + drop;
      put(find("piston"), `translate(${cx} ${wrist})`);
      put(find("crank"), `translate(${cx} ${y}) rotate(${a % 360})`);
      put(find("pin"), `translate(${pin})`);
      shape("rod", `M${cx} ${wrist}L${upright ? [cx, pin[1] - 12] : pin}`);
      shape("slot", `M${cx - 47} ${pin[1] - 12}H${cx + 47}a12 12 0 0 1 0 24H${cx - 47}a12 12 0 0 1 0 -24Z`);
      return { rod, pin, wrist, drop, ...shares(a, rod) };
    };
    return { find, shape, cx, move };
  };
  const atTip = (el, x, tip, share) => label(el, x, tip - Math.sign(share) * 17, Math.abs(share) > 0.06);

  const crankCircle = (svg) => {
    const { find, shape, move } = bench(svg, true);
    return (a) => {
      const { F1, pin, wrist } = move(a);
      shape("rise", `M${pin}V${BENCH.y}`);
      shape("base", `M28 ${wrist}H72`);
      atTip(find("F1-text"), 50, upArrow(find, "F1", 50, wrist, F1 * BENCH.push, 10), F1);
    };
  };

  const rodLean = (svg) => {
    const { find, shape, cx, move } = bench(svg, false);
    return (a) => {
      const { F2, pin, wrist, drop } = move(a), ghost = wrist - drop;
      for (const name of ["upright", "upright-hit"]) shape(name, `M${pin}V${ghost}`);
      shape("ghost", `M${cx - 36} ${ghost - 23}h72v44h-72z`);
      shape("gap", `M${cx - 36} ${ghost - 23}h72v${drop}h-72z`);
      shape("lens-gap", `M165 240h84v${drop * 4}h-84z`);
      put(find("lens-piston"), `translate(0 ${240 + drop * 4})`);
      shape("lens-lines", `M${cx + 37} ${ghost - 23}L171 235M${cx + 37} ${wrist - 23}L171 279`);
      shape("base", `M8 ${wrist}H46`);
      atTip(find("F2-text"), 27, upArrow(find, "F2", 27, wrist, F2 * BENCH.push, 10), F2);
    };
  };

  const realEngine = (svg) => {
    const { find, shape, move } = bench(svg, false);
    return (a) => {
      const { F1, F2, F, wrist } = move(a), shake = -F * 11, from = wrist + shake;
      put(find("body"), `translate(0 ${shake})`);
      const tip = upArrow(find, "F1", 20, from, F1 * BENCH.push, 10);
      upArrow(find, "F2", 48, tip, F2 * BENCH.push, 10);
      shape("base", `M6 ${from}H62M226 ${from}H262`);
      shape("join", `M20 ${tip}H48`);
      atTip(find("F-text"), 243, upArrow(find, "F", 243, from, F * BENCH.push, 12), F);
    };
  };

  const forcePath = (svg) => {
    const { find, cx, move } = bench(svg, false);
    const buttons = [...svg.closest(".stage").querySelectorAll("[data-follow]")];
    const follow = (name) => buttons.forEach((button) => {
      const on = button.dataset.follow === name;
      if (on) button.setAttribute("aria-current", "true");
      else button.removeAttribute("aria-current");
      find(button.dataset.follow).classList.toggle("is-followed", on);
    });
    buttons.forEach((button) => button.addEventListener("click", () => follow(button.dataset.follow)));
    follow("P1");
    const arrow = (name, from, across, down) => freeArrow(find, name, from, across, down);
    return (a) => {
      const { F, pin, rod, wrist } = move(a), push = F * BENCH.push;
      const tilt = Math.sin(rad(a)) / Math.sqrt(rod ** 2 - Math.sin(rad(a)) ** 2); // tangent of the rod's lean
      arrow("P1", [cx, wrist], 0, -push);
      arrow("P2", pin, -push * tilt, -push);
      arrow("P3", [cx, BENCH.y], 0, -push);
      arrow("P4", [cx + (Math.sign(push * tilt) || 1) * 48, wrist], push * tilt * 3, 0);
    };
  };

  const turnGraph = (svg) => {
    const find = finder(svg), ticks = [...svg.querySelectorAll("[data-tick]")];
    let drawn = "";
    return (a) => {
      const rod = dial(svg, "rod"), width = svg.clientWidth || 1000, height = width < 500 ? 250 : 290;
      const middle = height / 2 - 6, x = (deg) => 8 + deg / 360 * (width - 16), y = (share) => middle - share * height * 0.31;
      const place = (el, px, py) => { el.setAttribute("x", px); el.setAttribute("y", py); };
      if (drawn !== rod + " " + width) {
        drawn = rod + " " + width;
        svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
        for (const name of ["F1", "F2", "F"]) {
          const d = "M" + Array.from({ length: 121 }, (_, i) => `${x(i * 3).toFixed(1)} ${y(shares(i * 3, rod)[name]).toFixed(1)}`).join("L");
          find(name).setAttribute("d", d);
          find(name + "-hit").setAttribute("d", d);
        }
        find("zero").setAttribute("d", `M8 ${middle}H${width - 8}`);
        find("grid").setAttribute("d", ticks.map((t) => `M${x(t.dataset.tick)} 14V${height - 30}`).join(""));
        ticks.forEach((t) => place(t, x(t.dataset.tick), height - 8));
        place(find("F1-end"), x(180), y(-1) + 22);
        place(find("F2-end"), x(180), y(1 / rod) - 10);
        place(find("F-end"), x(332), y(shares(332, rod).F) - 12);
      }
      const at = a % 360, now = shares(at, rod);
      find("now").setAttribute("d", `M${x(at)} 8V${height - 28}`);
      for (const name of ["F1", "F2", "F"]) put(find(name + "-dot"), `translate(${x(at)} ${y(now[name])})`);
    };
  };

  // Numbers, slider read-outs and the sentence that says what is happening
  const sourcesText = (panel) => {
    const stage = panel.closest(".stage"), cell = (name) => stage.querySelector(`[data-value="${name}"]`);
    const cells = Object.fromEntries(["F1", "F2", "F", "gap", "theta", "rod", "now"].map((name) => [name, cell(name)]));
    const say = ({ F1, F2 }) => {
      if (Math.abs(F1) < 0.03) return "Quarter turn: primary is zero as it changes direction. Only the rod's lean acts, and it pushes down.";
      if (Math.abs(F2) < 0.012) return "Secondary is zero as it changes direction. Only the crank's motion is pushing.";
      if (F1 > 0 && F2 > 0) return "Near the top: both push up, so they add. The total peaks at the very top.";
      if (F1 < 0 && F2 < 0) return "Lower half of the crank's circle: both push down, so they add.";
      if (F1 > 0) return "Upper half of the crank's circle: primary pushes up while secondary pushes down, so they partly cancel.";
      return "Near the bottom: primary pushes down while secondary pushes up. That makes the bottom gentler than the top.";
    };
    return (a) => {
      const rod = dial(stage, "rod"), now = shares(a, rod);
      const texts = {
        F1: upDown(now.F1 * KICK), F2: upDown(now.F2 * KICK), F: upDown(now.F * KICK),
        gap: `${(leanDrop(a, rod) * BENCH.stroke / 2).toFixed(1)} mm`,
        theta: angleText(a), rod: `${rod.toFixed(1)} × r`, now: say(now),
      };
      for (const name in texts) if (cells[name].textContent !== texts[name]) cells[name].textContent = texts[name];
    };
  };

  // Firing order of inline engines by number of cylinders. It also fixes the crank:
  // each piston has to be at the top when its turn comes.
  const FIRING = { 1: [1], 2: [1, 2], 3: [1, 3, 2], 4: [1, 3, 4, 2], 5: [1, 2, 4, 5, 3], 6: [1, 5, 3, 6, 2, 4] };
  // Crank angle, 0 to 720, at which each cylinder fires, in cylinder order
  const firesAt = (n) => FIRING[n].map((_, i) => FIRING[n].indexOf(i + 1) * 720 / n);
  const phasesOf = (n) => firesAt(n).map((at) => -at);

  // Engines seen from the side. Moves crank, rods and pistons; returns each piston pin's height.
  const engineRow = (svg, size = { y: 440, crank: 44, rod: 149.4, web: 17, end: 34, crown: 24 }) => {
    const find = finder(svg);
    const xs = svg.dataset.x.split(",").map(Number), phases = svg.dataset.phase?.split(",").map(Number) ?? phasesOf(xs.length);
    const { y, crank: throwOf, rod, web, end, crown } = size;
    const move = (a) => {
      let crank = `M${xs[0] - end} ${y}`, rods = "";
      const pins = xs.map((x, i) => {
        const t = rad(a + phases[i]);
        const pin = y - throwOf * Math.cos(t), wrist = pin - Math.sqrt(rod ** 2 - (throwOf * Math.sin(t)) ** 2);
        crank += `H${x - web}V${pin}H${x + web}V${y}`;
        rods += `M${x} ${wrist}V${pin}`;
        put(find("piston-" + i), `translate(0 ${wrist - crown})`);
        return wrist;
      });
      find("crank").setAttribute("d", `${crank}H${xs.at(-1) + end}`);
      find("rods").setAttribute("d", rods);
      return pins;
    };
    return { find, xs, phases, move };
  };

  // Rocking of an inline-3: forces in kN, turning effect in Nm (positive lifts the left end)
  const rockingSums = (order, a, phases) => {
    const F = phases.map((p) => (order === 1 ? primary : secondary)(a + p));
    return { F, sum: F[0] + F[1] + F[2], M: (F[0] - F[2]) * 1000 * MOVING.spacing };
  };

  // Curved arrow over an engine, reaching half degrees to each side of its middle. Tells if it was drawn.
  const turnArrow = (find, name, x, y, r, half) => {
    const at = (deg, r) => [x + r * Math.sin(rad(deg)), y - r * Math.cos(rad(deg))].join(" ");
    const back = half - Math.sign(half) * 2.8;
    const d = Math.abs(half) < 2 ? "" : `M${at(-half, r)}A${r} ${r} 0 0 ${half > 0 ? 1 : 0} ${at(half, r)}M${at(back, r + 12)}L${at(half, r)}L${at(back, r - 12)}`;
    find(name).setAttribute("d", d);
    find(name + "-edge").setAttribute("d", d);
    return d !== "";
  };

  const rocking = (svg) => {
    const { find, xs, phases, move } = engineRow(svg);
    const order = Number(svg.dataset.order), enlarge = order === 1 ? 1 : 2.5;
    return (a) => {
      const pins = move(a), { F, M } = rockingSums(order, a, phases);
      xs.forEach((x, i) => {
        upArrow(find, "F-" + i, x + 10, pins[i], F[i] * enlarge * 95 / KICK, 11);
        label(find("letter-" + i), x - 15, pins[i] + 9, true);
      });
      const tilt = M * enlarge / 331 * 5; // degrees, clockwise
      put(find("body"), `rotate(${tilt} 180 360)`);
      for (const [name, x] of [["mount-l", -114], ["mount-r", 114]]) {
        mount(find(name), 166 - x * Math.sin(rad(tilt)) - 166 * Math.cos(rad(tilt)));
      }

      // Longer for stronger rocking
      label(find("M-text"), 180, 46, turnArrow(find, "M", 180, 360, 292, M * enlarge / 331 * 22));
    };
  };

  const setText = (cells, values) => cells.forEach((cell, i) => { cell.textContent = values[i]; });
  const upDown = (kN) => Math.abs(kN) < 0.005 ? "0.00 kN" : `${kN > 0 ? "\u2191" : "\u2193"} ${Math.abs(kN).toFixed(2)} kN`;
  const sideways = (kN) => Math.abs(kN) < 0.005 ? "0.00 kN" : `${kN > 0 ? "\u2192" : "\u2190"} ${Math.abs(kN).toFixed(2)} kN`;
  const turning = (Nm) => Math.abs(Nm) < 0.5 ? "0 Nm" : `${Nm > 0 ? "\u21BB" : "\u21BA"} ${Math.abs(Nm).toFixed(0)} Nm`;
  const angleText = (a) => `${Math.floor(a % 360 + 0.5) % 360}°`;

  const rockingPanel = (panel, svgs) => {
    const cells = (name) => [...panel.querySelectorAll(`[data-value="${name}"]`)];
    const [theta, A, B, C, sum, M] = ["theta", "A", "B", "C", "sum", "M"].map(cells);
    const phases = svgs[0].dataset.phase.split(",").map(Number);
    return (a) => {
      const both = [1, 2].map((order) => rockingSums(order, a, phases));
      setText(theta, [angleText(a)]);
      [A, B, C].forEach((row, i) => setText(row, both.map((s) => upDown(s.F[i]))));
      setText(sum, both.map((s) => upDown(s.sum)));
      setText(M, both.map((s) => turning(s.M)));
    };
  };

  /* 1 to 6 cylinders. Forces are shares of one piston's biggest primary force,
     rocking is that share times the distance between two cylinders. */
  const leftOver = (n, a) => {
    const sums = { F1: 0, F2: 0, M1: 0, M2: 0 };
    phasesOf(n).forEach((phase, i) => {
      const F1 = Math.cos(rad(a + phase)), F2 = LEAN * Math.cos(rad(2 * (a + phase)));
      const arm = (n - 1) / 2 - i; // positive on the left, so positive rocking lifts the left end
      sums.F1 += F1;
      sums.F2 += F2;
      sums.M1 += F1 * arm;
      sums.M2 += F2 * arm;
    });
    return sums;
  };
  const shownEngine = (el) => Number(el.closest(".stage").dataset.cylindersShown);
  const pickEngine = (stage, n) => {
    stage.dataset.cylindersShown = n;
    stage.querySelectorAll("[data-cylinders]").forEach((el) => el.classList.toggle("is-on", el.dataset.cylinders === String(n)));
    stage.querySelectorAll("[data-pick]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.pick === String(n)));
  };

  const balance = (svg) => {
    const n = Number(svg.dataset.n), mini = "mini" in svg.dataset, fires = firesAt(n);
    const { find, xs, phases, move } = engineRow(svg, { y: 395, crank: 30, rod: 102, web: 13, end: 26, crown: 16 });
    const MID = 190, PIVOT = 330, ARROW = 60;
    // Short arrows get a smaller head, so they still look like arrows
    const small = (name, x, y, length, head) => upArrow(find, name, x, y, length, Math.min(head, Math.abs(length) * 0.5));
    return (a) => {
      if (!mini && shownEngine(svg) !== n) return;
      const pins = move(a), { F1, F2, M1, M2 } = leftOver(n, a);
      const lift = (F1 + F2) * 6, tilt = (M1 + M2) * 2, h = 460 - PIVOT;
      put(find("body"), `translate(0 ${-lift}) rotate(${tilt} ${MID} ${PIVOT})`);
      for (const name of ["mount-l", "mount-r"]) {
        const el = find(name), x = el.dataset.x - MID;
        mount(el, lift + h - x * Math.sin(rad(tilt)) - h * Math.cos(rad(tilt)), 506);
      }
      xs.forEach((x, i) => {
        const since = (a - fires[i] + 720) % 720, gas = find("gas-" + i);
        gas.setAttribute("d", since < 180 ? `M${x - 21.5} 240h43V${pins[i] - 14}h-43z` : "");
        gas.setAttribute("opacity", 1 - since / 230);
        if (mini) return;
        small("F1-" + i, x - 9, pins[i], Math.cos(rad(a + phases[i])) * ARROW, 7);
        small("F2-" + i, x + 9, pins[i], LEAN * Math.cos(rad(2 * (a + phases[i]))) * ARROW, 7);
      });
      if (mini) return;
      for (const [name, share, x] of [["F1", F1, 386], ["F2", F2, 418]]) {
        const length = share * ARROW, tip = small(name, x, 300, length, 10);
        label(find(name + "-text"), x, tip - Math.sign(length) * 18, Math.abs(length) >= 5);
      }
      for (const [name, share, r] of [["M1", M1, 236], ["M2", M2, 206]]) {
        const half = share * 11.5, end = rad(-half - Math.sign(half) * 6);
        label(find(name + "-text"), MID + r * Math.sin(end), PIVOT - r * Math.cos(end), turnArrow(find, name, MID, PIVOT, r, half));
      }
    };
  };

  const balancePanel = (panel) => {
    const names = ["F1", "F2", "M1", "M2"];
    const at = (kind) => Object.fromEntries(names.map((name) => [name, panel.querySelector(`[data-${kind}="${name}"]`)]));
    const values = at("value"), results = at("result"), meters = at("meter");
    let judged = 0;
    const judge = (n) => {
      judged = n;
      names.forEach((name) => {
        const peak = Math.max(...Array.from({ length: 360 }, (_, a) => Math.abs(leftOver(n, a)[name])));
        const rocks = name[0] === "M", left = peak > 0.001;
        results[name].textContent = !left ? (rocks && n === 1 ? "None" : "Cancels") : !rocks ? "Shakes" : peak < 0.48 ? "Rocks slightly" : "Rocks";
        results[name].classList.toggle("is-left", left);
      });
    };
    return (a) => {
      const n = shownEngine(panel), now = leftOver(n, a);
      if (n !== judged) judge(n);
      for (const name of names) {
        const rocks = name[0] === "M", share = now[name] / (rocks ? 1.8 : 2); // of a full meter
        values[name].textContent = rocks ? turning(now[name] * KICK * 1000 * MOVING.spacing) : upDown(now[name] * KICK);
        meters[name].style.left = `${50 + Math.min(0, share) * 50}%`;
        meters[name].style.width = `${Math.abs(share) * 50}%`;
      }
    };
  };

  /* Counterweights and balance shafts, seen from the front. Forces are [right, up] on the engine,
     as shares of one piston's biggest primary force. */
  const CALM = { x: 150, y: 330, crank: 42, rod: 142.6, side: 98, dial: 514, push: 70, dialPush: 46 };
  const calm = (svg) => {
    const find = finder(svg), { x, y, crank, rod, dial } = CALM;
    const cells = ["up", "side"].map((name) => svg.closest(".mech").querySelector(`[data-left="${name}"]`));
    // Short arrows get a smaller head, so they still look like arrows
    const arrow = (name, from, [right, up], scale) => {
      const across = right * scale, down = -up * scale;
      return freeArrow(find, name, from, across, down, Math.min(13, Math.hypot(across, down) * 0.55));
    };
    const pose = (a, i = "") => {
      const pin = [x + crank * Math.sin(rad(a)), y - crank * Math.cos(rad(a))], wrist = pin[1] - Math.sqrt(rod ** 2 - (pin[0] - x) ** 2);
      find("rod" + i).setAttribute("d", `M${x} ${wrist}L${pin}`);
      put(find("piston" + i), `translate(${x} ${wrist})`);
      return { pin, wrist };
    };
    // Turns the crank, adds the forces up in the circle, moves the engine and writes what is left
    // apart keeps arrows that run up and down the same line side by side
    const finish = (a, pin, forces, scale, apart = 0) => {
      put(find("crank"), `translate(${x} ${y}) rotate(${a % 360})`);
      put(find("pin"), `translate(${pin})`);
      let tip = [x - apart, dial];
      forces.forEach(([name, force], i) => {
        tip = arrow(name, tip, force, scale);
        if (!i) tip[0] += 2 * apart;
      });
      const left = [0, 1].map((k) => forces.reduce((sum, [, force]) => sum + force[k], 0));
      arrow("left", [x, dial], left, scale);
      const [right, up] = left.map((v) => v * 10 * scale / CALM.dialPush);
      put(find("body"), `translate(${right} ${-up})`);
      find("mounts").setAttribute("d", [98, 202].map((foot) => {
        const top = [foot + right, 402 - up], at = (t) => [top[0] + (foot - top[0]) * t, top[1] + (436 - top[1]) * t];
        return `M${top}` + [1, 2, 3, 4].map((i) => { const [px, py] = at(i / 5); return `L${px + (i % 2 ? 8 : -8)} ${py}`; }).join("") + `L${foot} 436`;
      }).join(""));
      const texts = [upDown(left[1] * KICK), sideways(left[0] * KICK)];
      cells.forEach((cell, i) => { if (cell && cell.textContent !== texts[i]) cell.textContent = texts[i]; });
    };
    // A shaft whose weight points deg clockwise from the top, pulling that way with the given strength
    const spin = (name, at, deg, strength) => {
      put(find(name), `translate(${at} ${y}) rotate(${deg % 360})`);
      const way = [Math.sin(rad(deg)), Math.cos(rad(deg))];
      return { force: way.map((v) => v * strength), from: [at + way[0] * 12, y - way[1] * 12] };
    };
    return { find, arrow, pose, finish, spin };
  };

  const counterweight = (svg) => {
    const { find, arrow, pose, finish, spin } = calm(svg), size = Number(svg.dataset.weight), hasShaft = "shaft" in svg.dataset;
    return (a) => {
      const { pin, wrist } = pose(a), sin = Math.sin(rad(a)), cos = Math.cos(rad(a));
      const push = [0, cos], weight = [-size * sin, -size * cos], forces = [["sum-push", push]];
      arrow("push", [CALM.x, wrist], push, CALM.push);
      if (size) {
        arrow("weight", [CALM.x - sin * 32, CALM.y + cos * 32], weight, CALM.push);
        forces.push(["sum-weight", weight]);
      }
      if (hasShaft) { // turns backwards at crank speed
        const { force, from } = spin("shaft-0", CALM.x + CALM.side, 180 - a, 1 - size);
        arrow("shaft", from, force, CALM.push);
        forces.push(["sum-shaft", force]);
      }
      finish(a, pin, forces, CALM.dialPush);
    };
  };

  const balanceShafts = (svg) => {
    const { find, arrow, pose, finish, spin } = calm(svg), most = 4 * LEAN, scale = CALM.dialPush / most, long = 84 / most;
    return (a) => {
      const front = pose(a, "-0"), rear = pose(a + 180, "-1"), pair = [0, most / 2 * Math.cos(rad(2 * a))];
      arrow("push-0", [CALM.x - 13, front.wrist], pair, long);
      arrow("push-1", [CALM.x + 13, rear.wrist], pair, long);
      const forces = [["sum-push", [0, 2 * pair[1]]]];
      if ("shafts" in svg.dataset) {
        [-1, 1].forEach((side, i) => { // twice crank speed, in opposite directions
          const { force, from } = spin("shaft-" + i, CALM.x + side * CALM.side, 180 + side * 2 * a, most / 2);
          arrow(`shaft-${i}-push`, from, force, long);
          forces.push(["sum-" + i, force]);
        });
      }
      finish(a, front.pin, forces, scale, forces.length > 1 ? 11 : 0);
    };
  };

  // Power strokes over two turns, one row per cylinder
  const firing = (svg) => {
    const find = finder(svg), stage = svg.closest(".stage"), ticks = [...svg.querySelectorAll("[data-tick]")];
    const bars = [...svg.querySelectorAll("[data-bar]")];
    const height = 220, floor = height - 30;
    const own = svg.dataset.fires?.split(",").map(Number); // set where the firing order isn't the usual one
    let drawn = "";
    return (a) => {
      const n = own?.length ?? shownEngine(svg), width = svg.clientWidth || 1000, x = (deg) => 8 + deg / 720 * (width - 16);
      const fires = own ?? firesAt(n);
      if (drawn !== n + " " + width) {
        drawn = n + " " + width;
        svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
        find("grid").setAttribute("d", ticks.map((t) => `M${x(t.dataset.tick)} 6V${floor}`).join(""));
        ticks.forEach((t) => { t.setAttribute("x", x(t.dataset.tick)); t.setAttribute("y", height - 8); });
        const row = (floor - 12) / n, thick = Math.min(26, row - 3);
        bars.forEach((bar, i) => {
          bar.style.display = i < n ? "" : "none";
          if (i >= n) return;
          const top = 9 + row * (i + 0.5) - thick / 2, from = fires[i], to = from + 180;
          const piece = (p, q) => `M${x(p)} ${top}H${x(q)}V${top + thick}H${x(p)}Z`;
          // A stroke that runs past the end carries on at the start
          bar.firstChild.setAttribute("d", piece(from, Math.min(to, 720)) + (to > 720 ? piece(0, to - 720) : ""));
          bar.lastChild.textContent = i + 1;
          bar.lastChild.setAttribute("x", x((from + Math.min(to, 720)) / 2));
          bar.lastChild.setAttribute("y", top + thick / 2 + 6);
        });
      }
      const pushing = (c) => (a - fires[c - 1] + 720) % 720 < 180;
      bars.slice(0, n).forEach((bar, i) => bar.classList.toggle("is-pushing", pushing(i + 1)));
      stage.querySelectorAll(`[data-cylinders="${n}"] [data-fires]`).forEach((b) => b.classList.toggle("is-pushing", pushing(Number(b.dataset.fires))));
      find("now").setAttribute("d", `M${x(a % 720)} 4V${floor + 4}`);
    };
  };

  // The same crank from the front, turning clockwise. A pin points straight up when its piston is at the top.
  const crankFront = (svg) => {
    const own = svg.dataset.fires?.split(",").map(Number);
    const n = Number(svg.dataset.n), find = finder(svg), stage = svg.closest(".stage"), fires = own ?? firesAt(n);
    const pins = [...svg.querySelectorAll("[data-pins]")], numbers = [...svg.querySelectorAll(".pin-number")];
    const read = (name) => stage.querySelector(`[data-crank="${name}"]`);
    return (a) => {
      if (!own && shownEngine(svg) !== n) return;
      put(find("turn"), `translate(100 100) rotate(${a % 360})`);
      numbers.forEach((text) => {
        const at = rad(a + Number(text.dataset.offset));
        text.setAttribute("x", 100 + 78 * Math.sin(at));
        text.setAttribute("y", 106 - 78 * Math.cos(at));
      });
      pins.forEach((pin) => pin.classList.toggle("is-pushing",
        pin.dataset.pins.split(",").some((c) => (a - fires[c - 1] + 720) % 720 < 180)));
      const shown = Math.floor(a % 720 + 0.5) % 720;
      read("angle").textContent = `${shown}°`;
      read("turn").textContent = shown < 360 ? "First turn" : "Second turn";
    };
  };

  /* ---------- Crankshaft page ---------- */
  // A real crank seen from the side, front end on the left. Sizes in cm, turned by deg from the top.
  const SHAFT = { throwOf: 4.3, rod: 14.5, lobe: 3, weight: 7.2, main: 2.7, pin: 2.3, web: [1.4, 3.5], pitch: 9.6 };
  const crankSide = (find, xs, y, scale) => {
    const bar = (x0, x1, low, high) => high > low ? `M${x0} ${y - high * scale}H${x1}V${y - low * scale}H${x0}Z` : "";
    const half = (SHAFT.pitch / 2 - SHAFT.web[1]) * scale, mains = [xs[0] - SHAFT.pitch / 2 * scale, ...xs.map((x) => x + SHAFT.pitch / 2 * scale)];
    find("mains").setAttribute("d", mains.map((x) => bar(x - half, x + half, -SHAFT.main, SHAFT.main)).join(""));
    return (angles) => {
      let lobes = "", weights = "";
      const pins = xs.map((x, i) => {
        const deg = angles[i], up = SHAFT.throwOf * Math.cos(rad(deg));
        const lobe = [Math.min(up - SHAFT.lobe, -SHAFT.main), Math.max(up + SHAFT.lobe, SHAFT.main)];
        const edge = Array.from({ length: 21 }, (_, k) => SHAFT.weight * Math.cos(rad(deg + 122 + k * 5.8)));
        const weight = [Math.min(0, ...edge), Math.max(0, ...edge)];
        for (const s of [-1, 1]) {
          const [x0, x1] = SHAFT.web.map((w) => x + s * w * scale).sort((p, q) => p - q);
          lobes += bar(x0, x1, ...lobe);
          // With the pin on the near side, the weight is behind and only shows past the web
          weights += Math.sin(rad(deg)) < 0 ? bar(x0, x1, ...weight)
            : bar(x0, x1, weight[0], Math.min(weight[1], lobe[0])) + bar(x0, x1, Math.max(weight[0], lobe[1]), weight[1]);
        }
        return up;
      });
      find("lobes").setAttribute("d", lobes);
      find("weights").setAttribute("d", weights);
      return { pins, bar };
    };
  };

  const oneCrank = (svg) => {
    const find = finder(svg), X = 130, Y = 296, R = 48, L = 150;
    return (a) => {
      const pin = [X + R * Math.sin(rad(a)), Y - R * Math.cos(rad(a))], wrist = pin[1] - Math.sqrt(L ** 2 - (pin[0] - X) ** 2);
      put(find("crank"), `translate(${X} ${Y}) rotate(${a % 360})`);
      put(find("pin"), `translate(${pin})`);
      put(find("piston"), `translate(0 ${wrist - 12})`);
      find("rod").setAttribute("d", `M${X} ${wrist}L${pin.join(" ")}`);
      find("gas").setAttribute("d", a % 720 < 180 ? `M80 61H180V${wrist - 37}H80Z` : "");
      find("gas").setAttribute("opacity", glow(a % 720, 180));
    };
  };

  const crankType = (svg) => {
    const find = finder(svg), fires = svg.dataset.fires.split(",").map(Number), xs = svg.dataset.x.split(",").map(Number);
    const Y = 216, scale = 6.875, pose = crankSide(find, xs, Y, scale), wide = SHAFT.web[0] * scale;
    const pinTags = [...svg.querySelectorAll("[data-pin]")];
    return (a) => {
      const angles = fires.map((at) => a - at), { pins, bar } = pose(angles);
      xs.forEach((x, i) => {
        const since = (angles[i] + 720) % 720, side = SHAFT.throwOf * Math.sin(rad(angles[i]));
        const wrist = pins[i] + Math.sqrt(SHAFT.rod ** 2 - side ** 2), top = Y - wrist * scale;
        find("pin-" + i).setAttribute("d", bar(x - wide, x + wide, pins[i] - SHAFT.pin, pins[i] + SHAFT.pin));
        find("rod-" + i).setAttribute("d", bar(x - 3.5, x + 3.5, pins[i], wrist) + bar(x - 7, x + 7, pins[i] - 1.5, pins[i] + 1.5));
        put(find("piston-" + i), `translate(0 ${top})`);
        const gas = find("gas-" + i);
        gas.setAttribute("d", since < 180 ? `M${x - 29} 41h58V${top - 18}h-58z` : "");
        gas.setAttribute("opacity", glow(since, 180));
        pinTags[i].classList.toggle("is-pushing", since < 180);
      });
    };
  };

  /* ---------- Camshaft page: flathead, overhead valve and overhead cam ---------- */
  // V engines seen from the front, with the crank at 0, 0. Each side is drawn upright in a group turned
  // 45 degrees. The left group is a mirror image, so the inside of the V is always at negative x.
  // air is the way in to the cylinder, waste the way out.
  const V = { throw: 34, rod: 110, crown: 24, bore: 38, rise: 9, base: 13, nose: 18, tip: 4 };
  const TRAINS = {
    flathead: {
      valve: [-79, -174], up: true, cam: 180, spring: [-146, 24, -1],
      roof: "V-174H-97V-184Q-97 -188 -93 -188H-42L-10 -179H38", low: -172,
      air: [[-122, -158], [-96, -158], [-82, -166], [-64, -181], [-34, -178]], waste: [[74, -150], [-62, -150], [-79, -164], [-64, -181], [-34, -178]],
    },
    ohv: {
      valve: [-4, -184], cam: 180, spring: [-212, 25, 1],
      roof: "V-176L-26 -184H18L38 -176", low: -170,
      air: [[-98, -202], [-40, -202], [-22, -196], [-27, -178]], waste: [[74, -202], [32, -202], [14, -196], [19, -178]],
    },
    ohc: {
      valve: [-4, -184], cam: 0, spring: [-212, 25, 1],
      roof: "V-176L-26 -184H18L38 -176", low: -170,
      air: [[-98, -202], [-40, -202], [-22, -196], [-27, -178]], waste: [[74, -202], [32, -202], [14, -196], [19, -178]],
    },
  };
  const valvetrain = (svg) => {
    const find = finder(svg), kind = svg.dataset.layout, t = TRAINS[kind];
    const sides = ["left", "right"].map((name) => ({ name, way: name === "right" ? 1 : -1, dots: makeDots(find(name + "-dots"), 18) }));
    sides.forEach(({ dots }) => dots.forEach((dot) => dot.el.setAttribute("r", 2.6)));
    return (crank) => {
      put(find("crank"), `rotate(${crank % 360})`);
      put(find("pin"), `rotate(${crank % 360})`);
      for (const { name, way, dots } of sides) {
        const at = (part) => find(`${name}-${part}`);
        const a = (crank - way * 45 + 720) % 720; // the right piston reaches the top 90 degrees after the left one
        const pin = [way * V.throw * Math.sin(rad(a)), -V.throw * Math.cos(rad(a))];
        const wrist = pin[1] - Math.sqrt(V.rod ** 2 - pin[0] ** 2), crown = wrist - V.crown;
        put(at("piston"), `translate(0 ${crown})`);
        at("rod").setAttribute("d", `M0 ${wrist}L${pin}`);
        if (kind === "ohc") at("chain").setAttribute("stroke-dashoffset", -way * rad(crank) * 14);

        for (const valve of ["intake", "exhaust"]) {
          const turn = (a - VALVES[valve]) / 2, open = Math.max(0, V.nose * Math.cos(rad(turn)) + V.tip - V.base), [x, y] = t.valve;
          put(at(valve + "-cam"), `rotate(${t.cam + way * turn})`);
          put(at(valve + "-lifter"), `translate(0 ${kind === "ohc" ? open : -open})`);
          put(at(valve + "-valve"), t.up ? `translate(${x} ${y - open}) scale(1 -1)` : `translate(${x} ${y + open})`);
          const [from, long, down] = t.spring;
          put(at(valve + "-spring"), `translate(${x} ${from}) scale(1 ${down * (long - open) / 25})`);
          if (kind === "ohv") put(at(valve + "-rocker"), `rotate(${Math.asin(open / 26) * 180 / Math.PI})`);
        }

        const room = `M-38 ${crown}${t.roof}V${crown}Z`, burning = a >= 360 && a < 540;
        at("room").setAttribute("d", room);
        at("burn").setAttribute("d", burning ? room : "");
        at("burn").setAttribute("opacity", burning ? glow(a - 360, 180) : 0);

        dots.forEach((dot, i) => {
          const order = i / dots.length, enter = span(a, 10 + order * 130, 75 + order * 130), leave = span(a, 510 + order * 130, 575 + order * 130);
          const home = [-32 + dot.u * 64, t.low + 4 + dot.v * Math.max(0, crown - t.low - 8)];
          const place = leave > 0 ? along([...t.waste, home], 1 - leave) : along([...t.air, home], enter);
          placeDot(dot, place, a > 380 ? COLOR.burnt : dot.fuel ? COLOR.fuel : COLOR.air, enter === 0 || leave === 1 ? 0 : a > 360 ? span(a, 430, 500) : 1);
        });
      }
      if (kind !== "ohc") find("chain").setAttribute("stroke-dashoffset", -rad(crank) * 14);
    };
  };
  // Lights up the same thing in every engine and shows the words that go with it
  document.querySelectorAll(".trains").forEach((stage) => {
    const buttons = [...stage.querySelectorAll("[data-focus]")];
    const focus = (what) => {
      buttons.forEach((b) => b.setAttribute("aria-pressed", b.dataset.focus === what));
      stage.querySelectorAll("[data-part]").forEach((el) => {
        el.classList.toggle("is-lit", el.dataset.part === what);
        el.classList.toggle("is-dim", el.dataset.part !== what);
      });
      stage.querySelectorAll("[data-only]").forEach((el) => el.classList.toggle("is-on", el.dataset.only === what));
      stage.querySelectorAll("[data-about]").forEach((el) => el.classList.toggle("is-on", el.dataset.about === what));
    };
    buttons.forEach((b) => b.addEventListener("click", () => focus(b.dataset.focus)));
    focus(buttons[0].dataset.focus);
  });

  /* ---------- Camshaft page: VTEC ---------- */
  // A lobe with a round base and a round nose. opens is how many cam degrees before full lift it starts to push.
  const LOBE = 18;
  const makeLobe = (rise, opens) => {
    const nose = rise / (1 - Math.cos(rad(opens)));
    return { opens, nose, tip: LOBE + rise - nose };
  };
  const MILD = makeLobe(6, 55), WILD = makeLobe(10.5, 68);
  const FULL_AT = { intake: 112, exhaust: 608 }; // crank angle at full lift
  const lobeRise = (lobe, deg) => Math.max(0, lobe.nose * Math.cos(rad(deg)) + lobe.tip - LOBE);
  const lobePath = ({ nose, tip, opens }) => {
    const x = Math.sin(rad(opens)), y = Math.cos(rad(opens));
    return `M${-LOBE * x} ${LOBE * y}A${LOBE} ${LOBE} 0 1 1 ${LOBE * x} ${LOBE * y}L${tip * x} ${nose + tip * y}A${tip} ${tip} 0 0 1 ${-tip * x} ${nose + tip * y}Z`;
  };
  // The arm turns on a shaft 46 to the side of the valve. The cam sits 36 across and 24 up from that shaft.
  const armTurn = (rise) => Math.asin((24 + rise) / Math.hypot(36, 24)) - Math.atan2(24, 36);
  const valveDrop = (turn) => 46 * Math.sin(turn) - 4 * (1 - Math.cos(turn));
  const opening = (lobe, deg) => valveDrop(armTurn(lobeRise(lobe, deg)));

  const SWITCH = 5000, IDLE = 1100; // rpm
  // Above 0 the valve shuts too late for these revs, below 0 it opens too little
  const missedBy = (rpm, wild) => wild ? span(rpm, SWITCH, 1000) : -span(rpm, SWITCH, 8000);
  const PULL = {
    mild: (rpm) => 0.92 / (1 + 0.485 * ((rpm - 3600) / 3000) ** 2),
    wild: (rpm) => 0.96 / (1 + 0.541 * ((rpm - 6600) / 3000) ** 2),
    vtec: (rpm) => PULL[rpm < SWITCH ? "mild" : "wild"](rpm),
  };

  const vtecs = new WeakMap(); // one per stage, shared by its drawings
  const vtecOf = (svg) => {
    const stage = svg.closest(".stage");
    if (!vtecs.has(stage)) vtecs.set(stage, { rpm: 7000, mode: "mild", wild: false, intake: false, exhaust: false, spool: 0, pin: 0, flowed: 0, deg: 0 });
    return vtecs.get(stage);
  };
  const isPlaying = (el) => el.closest(".stage").classList.contains("is-playing");

  const vtecCylinder = (svg) => {
    const find = finder(svg), now = vtecOf(svg), dots = makeDots(find("dots"), 30), chamber = find("chamber");
    const move = Object.fromEntries(["heat", "flame", "spark", ...["intake", "exhaust"].flatMap((s) => ["valve", "spring", "arm", "mid", "mild", "wild"].map((n) => `${s}-${n}`))].map((n) => [n, find(n)]));
    for (const side of ["intake", "exhaust"]) {
      move[side + "-mild"].firstElementChild.setAttribute("d", lobePath(MILD));
      move[side + "-wild"].firstElementChild.setAttribute("d", lobePath(WILD));
    }
    const roof = (x) => DECK - 20 * (1 - Math.abs(x - 180) / 65);
    return (a) => {
      const crown = moveCrank(find, a, 170), { rpm, mode } = now, idle = rpm <= IDLE, r = span(rpm, 1000, 8000) ** 2;
      for (const side of ["intake", "exhaust"]) {
        const deg = (a - FULL_AT[side]) / 2;
        // The pins only slide while the lobes are not pushing
        if (mode !== "vtec" || !isPlaying(svg) || !lobeRise(WILD, deg)) now[side] = now.wild;
        const turn = armTurn(lobeRise(now[side] ? WILD : MILD, deg)), open = valveDrop(turn);
        // The exhaust side is a mirror image, but its cam turns the same way
        const cam = (side === "intake" ? deg : -deg) - turn * 180 / Math.PI;
        put(move[side + "-valve"], `translate(0 ${open})`);
        put(move[side + "-spring"], `translate(0 -54) scale(1 ${(32 - open) / 32})`);
        put(move[side + "-arm"], `rotate(${-turn * 180 / Math.PI})`);
        put(move[side + "-mild"], `rotate(${cam})`);
        put(move[side + "-wild"], `rotate(${cam})`);
        // The middle arm always follows the wild lobe, joined or not
        let mid = turn;
        for (let i = 0; i < 8 && !now[side]; i++) mid = armTurn(lobeRise(WILD, cam + mid * 180 / Math.PI));
        put(move[side + "-mid"], `rotate(${-mid * 180 / Math.PI})`);
        move[side + "-mid"].style.display = mode === "vtec" ? "" : "none";
        for (const kind of ["mild", "wild"]) {
          move[`${side}-${kind}`].style.display = mode === "vtec" || mode === kind ? "" : "none";
          move[`${side}-${kind}`].classList.toggle("is-idle", now[side] !== (kind === "wild"));
        }
      }
      const wild = now.intake, shuts = FULL_AT.intake + 2 * (wild ? WILD : MILD).opens;
      chamber.setAttribute("d", `M116 ${DECK} L180 222 L244 ${DECK} V${crown + 1} H116Z`);
      const strength = idle ? 0.55 : 1, reach = span(a, 350, 405) * 130;
      move.heat.setAttribute("opacity", strength * (a < 360 ? span(a, 260, 360) ** 3 * 0.25 : a < 540 ? (0.9 - 0.65 * span(a, 400, 540)) * span(a, 372, 400) : 0.25 * (1 - span(a, 540, 700))));
      move.flame.setAttribute("r", reach);
      move.flame.setAttribute("opacity", 0.95 * strength * (1 - span(a, 400, 500)));
      move.spark.setAttribute("opacity", a > 338 && a < 362 ? 1 : 0);
      // Burned gas in the mix makes the idle stumble
      const rough = idle && wild;
      svg.style.transform = rough ? `translate(${(Math.sin(a / 9) * 2).toFixed(2)}px, ${(Math.sin(a / 5.3) * 1.6).toFixed(2)}px)` : "";

      const spilled = idle ? 0 : Math.round(8 * Math.max(0, missedBy(rpm, wild))); // pushed back out
      const back = rough ? 5 : 0; // burned gas that slips into the intake
      dots.forEach((dot, i) => {
        const order = i / (dots.length - 1), x = 122 + dot.u * 116;
        const home = [x, roof(x) + 4 + dot.v * Math.max(0, crown - roof(x) - 8)];
        const route = (t, side, outX) => {
          const s = side === "intake" ? -1 : 1, bend = [180 + s * 33, 214], seat = [180 + s * 51, DECK + 5];
          if (t < 0.4) return mix([outX, 208], bend, t / 0.4);
          if (t < 0.6) return mix(bend, seat, (t - 0.4) / 0.2);
          return mix(seat, home, (t - 0.6) / 0.4);
        };
        const burnt = Math.hypot(home[0] - 180, home[1] - 226) < reach || a > 420;
        const seen = burnt ? span(a, 410, 480) : 1;
        const bad = "#ff8577", color = burnt ? COLOR.burnt : dot.fuel ? COLOR.fuel : COLOR.air;

        // Idle: the throttle is nearly shut, so there is little of everything
        if (idle && i % 5 > 1) {
          const k = Math.floor(i / 5) * 3 + i % 5 - 2; // 0 to 17
          if (k % 3 || k / 3 >= back) return placeDot(dot, home, color, 0);
          // Out into the intake while both valves are open, then back in with the next breath
          const out = a > 600 ? span(a, 688, 712) : 1 - span(a, 6, 70);
          return placeDot(dot, route(1 - out * (0.9 - k / 3 * 0.075), "intake", 24), bad, a > 340 && a < 480 ? span(a, 420, 480) : 1);
        }
        // Air takes longer to squeeze past a valve that is only a little open
        const start = 8 + 32 * r + order * (142 + (wild ? 34 : 60) * r), enter = span(a, start, start + 30 + 12 * (1 - r));
        if (start + 30 > shuts + 0.5) // still on its way when the valve shuts
          return placeDot(dot, route(0.36 * enter - (i % 4) * 0.06 * enter, "intake", 24), bad, enter === 0 ? 0 : 1 - span(a, shuts + 70, shuts + 130));
        const nth = dots.length - 1 - i;
        if (nth < spilled) {
          const from = 192 + nth / Math.max(1, spilled) * (shuts - 218), out = span(a, from, from + 26 + 30);
          const at = a < from ? route(enter, "intake", 24) : route(1 - out, "intake", 24);
          return placeDot(dot, at, a < from ? color : bad, enter === 0 || out === 1 ? 0 : 1);
        }
        const leave = span(a, 520 + order * 120, 580 + order * 120);
        placeDot(dot, leave > 0 ? route(1 - leave, "exhaust", 336) : route(enter, "intake", 24), color, enter === 0 || leave === 1 ? 0 : seen);
      });
    };
  };

  // How far both valves are open, around the moment one hands over to the other
  const liftGraph = (svg) => {
    const find = finder(svg), now = vtecOf(svg), ticks = [...svg.querySelectorAll("[data-tick]")];
    const from = Number(svg.dataset.scrubFrom), range = Number(svg.dataset.scrub), height = 190, floor = height - 28;
    let drawn = "";
    return (a) => {
      const width = svg.clientWidth || 600, x = (deg) => 8 + (deg - from) / range * (width - 16), y = (open) => floor - open / 15.2 * (floor - 12);
      const curve = (p, q, open) => Array.from({ length: 73 }, (_, i) => p + (q - p) * i / 72).map((deg) => `${x(deg).toFixed(1)} ${y(open(deg)).toFixed(1)}`).join("L");
      const valve = (lobe, centre) => (deg) => opening(lobe, (deg - centre) / 2);
      const hump = (lobe, centre) => `M${curve(centre - 2 * lobe.opens, centre + 2 * lobe.opens, valve(lobe, centre))}`;
      const outAt = FULL_AT.exhaust - 720, inAt = FULL_AT.intake, lobe = now.wild ? WILD : MILD, other = now.wild ? MILD : WILD;
      if (drawn !== width + " " + now.wild) {
        drawn = width + " " + now.wild;
        svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
        find("grid").setAttribute("d", ticks.map((t) => `M${x(t.dataset.tick)} 6V${floor}`).join(""));
        find("zero").setAttribute("d", `M8 ${floor}H${width - 8}`);
        ticks.forEach((t) => { t.setAttribute("x", x(t.dataset.tick)); t.setAttribute("y", height - 7); });
        find("out").setAttribute("d", hump(lobe, outAt) + "Z");
        find("in").setAttribute("d", hump(lobe, inAt) + "Z");
        find("reach").setAttribute("d", hump(other, outAt) + hump(other, inAt));
        find("both").setAttribute("d", `M${curve(inAt - 2 * lobe.opens, outAt + 2 * lobe.opens, (deg) => Math.min(valve(lobe, outAt)(deg), valve(lobe, inAt)(deg)))}Z`);
      }
      const at = a > from + 720 ? a - 720 : a;
      find("now").setAttribute("d", at <= from + range ? `M${x(at)} 4V${floor + 4}` : "");
    };
  };

  const REVS = [800, 8000];
  const pullGraph = (svg) => {
    const find = finder(svg), now = vtecOf(svg), ticks = [...svg.querySelectorAll("[data-rpm]")], height = 190, floor = height - 28;
    let drawn = 0;
    return () => {
      const width = svg.clientWidth || 600, x = (rpm) => 8 + (rpm - REVS[0]) / (REVS[1] - REVS[0]) * (width - 32), y = (pull) => floor - (pull - 0.3) / 0.7 * (floor - 10);
      if (drawn !== width) {
        drawn = width;
        svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
        find("grid").setAttribute("d", ticks.map((t) => `M${x(t.dataset.rpm)} 6V${floor}`).join(""));
        find("zero").setAttribute("d", `M8 ${floor}H${width - 8}`);
        ticks.forEach((t) => { t.setAttribute("x", x(t.dataset.rpm)); t.setAttribute("y", height - 7); });
        svg.querySelectorAll("[data-line]").forEach((g) => {
          const d = "M" + Array.from({ length: 69 }, (_, i) => 1200 + i * 100).map((rpm) => `${x(rpm).toFixed(1)} ${y(PULL[g.dataset.line](rpm)).toFixed(1)}`).join("L");
          g.querySelectorAll("path").forEach((p) => p.setAttribute("d", d));
        });
      }
      svg.querySelectorAll("[data-line]").forEach((g) => g.classList.toggle("is-on", g.dataset.line === now.mode));
      find("now").setAttribute("d", `M${x(now.rpm)} 4V${floor + 4}`);
      find("dot").style.display = now.rpm > IDLE ? "" : "none"; // nobody asks for full pull at idle
      find("dot").setAttribute("cx", x(now.rpm));
      find("dot").setAttribute("cy", y(PULL[now.mode](now.rpm)));
      find("dot").setAttribute("class", now.mode);
    };
  };

  // Three lobes, three arms and two valves, seen from the side of the camshaft and twice as large
  const vtecArms = (svg) => {
    const find = finder(svg), now = vtecOf(svg), SHAFT = 84, SLIDE = 30;
    const set = (name, values) => { for (const key in values) find(name).setAttribute(key, values[key]); };
    const coil = (x, top, bottom, half, turns) => "M" + Array.from({ length: turns * 2 + 1 }, (_, i) => `${x + (i % 2 ? half : -half)} ${(top + (bottom - top) * i / (turns * 2)).toFixed(1)}`).join("L");
    const lobes = [["left", MILD], ["mid", WILD], ["right", MILD]];
    return (a) => {
      const deg = now.deg = (a - FULL_AT.intake) / 2, joined = now.pin > 0.5, { pin, spool } = now;
      const wild = 2 * lobeRise(WILD, deg), side = joined ? wild : 2 * lobeRise(MILD, deg);
      for (const [name, lobe] of lobes) {
        const up = 2 * (LOBE + lobeRise(lobe, deg + 180)), down = 2 * (LOBE + lobeRise(lobe, deg));
        set("lobe-" + name, { y: SHAFT - up, height: up + down });
        // A light band where the nose faces you, so you can see it turn
        set("nose-" + name, { y: SHAFT + 2 * lobe.nose * Math.cos(rad(deg)) - 9, opacity: Math.max(0, Math.sin(rad(deg))) });
      }
      for (const [name, drop] of [["left", side], ["mid", wild], ["right", side]]) {
        put(find("arm-" + name), `translate(0 ${drop})`);
        put(find("pins-" + name), `translate(0 ${drop})`);
      }
      for (const [name, x] of [["left", 106], ["right", 274]]) {
        put(find("valve-" + name), `translate(0 ${side})`);
        find("spring-" + name).setAttribute("d", coil(x, 191 + side, 255, 17, 5));
      }
      find("spring-mid").setAttribute("d", coil(190, 183 + wild, 255, 13, 6));
      set("leg", { y: 176 + side, height: 46 - side });
      set("channel", { y: 160 + side, height: 62 - side });
      set("chamber", { width: 16 + SLIDE * pin });
      for (const name of ["pin-a", "pin-b", "pin-c"]) put(find(name), `translate(${SLIDE * pin} 0)`);
      const c = 262 + SLIDE * pin;
      find("pin-spring").setAttribute("d", "M" + Array.from({ length: 9 }, (_, i) => `${(c + (317 - c) * i / 8).toFixed(1)} ${i % 2 ? 145 : 161}`).join("L"));

      put(find("spool"), `translate(${40 * spool} 0)`);
      const land = 524 + 40 * spool;
      find("valve-spring").setAttribute("d", "M" + Array.from({ length: 9 }, (_, i) => `${(land + (598 - land) * i / 8).toFixed(1)} ${i % 2 ? 279 : 301}`).join("L"));
      const oil = spool > 0.5 ? "new-oil" : "old-oil";
      for (const name of ["groove", "port", "channel", "chamber"]) find(name).setAttribute("class", oil);
      find("line").classList.toggle("is-fed", spool > 0.5);
      find("flow").style.display = find("supply-flow").style.display = now.flowing ? "" : "none";
      find("flow").setAttribute("stroke-dashoffset", (spool > 0.5 ? -1 : 1) * now.flowed);
      find("supply-flow").style.display = now.flowing && spool > 0.5 ? "" : "none";
      find("supply-flow").setAttribute("stroke-dashoffset", -now.flowed);
      put(find("pump"), `translate(510 392) rotate(${a})`);
      for (const name of ["wire", "coil", "core"]) find(name).classList.toggle("is-live", Boolean(now.wanted));
    };
  };

  const VERDICTS = {
    rough: ["The idle stumbles", "Both valves are open together for a long time. At idle the exhaust moves so slowly that burned gas slips back into the intake and spoils the next mix."],
    smooth: ["The idle is smooth", "The valves are hardly ever open together, so almost no burned gas gets back in."],
    late: ["Air is pushed back out", "The big lobe holds the valve open long after the piston has turned. At these revs the air is too slow to keep coming, so some of it is pushed out again."],
    early: ["The engine can't breathe", "The small lobe opens the valve only a little and shuts it soon. At these revs there is hardly any time, so the cylinder is never full."],
    nearly: ["Close, but not the best", "This lobe still does fairly well here, but the other one would already do better."],
    mild: ["The cylinder fills well", "The small lobe shuts the valve before any air can leave again. That is all the engine needs at these revs."],
    wild: ["The cylinder fills well", "The big lobe opens the valve far and keeps it open for longer, so a full breath gets in even at these revs."],
  };
  const judge = (rpm, wild) => {
    if (rpm <= IDLE) return wild ? "rough" : "smooth";
    const miss = Math.abs(missedBy(rpm, wild));
    return miss > 0.25 ? (wild ? "late" : "early") : miss > 0.02 ? "nearly" : wild ? "wild" : "mild";
  };
  // The sliders and buttons. They work while the crank is paused too.
  document.querySelectorAll("[data-vtec]").forEach((stage) => {
    const now = vtecOf(stage), revs = stage.querySelector("[data-revs]");
    const out = (name) => stage.querySelector(`[data-out="${name}"]`);
    const say = (name, text) => { if (out(name).textContent !== text) out(name).textContent = text; };
    const redraw = () => stage.dispatchEvent(new Event("redraw"));
    const readRevs = () => {
      now.rpm = Number(revs.value);
      const speed = now.rpm.toLocaleString("en-US") + " rpm";
      say("revs", speed);
      revs.setAttribute("aria-valuetext", speed);
    };

    if (stage.dataset.vtec === "why") {
      const modes = [...stage.querySelectorAll("[data-mode]")];
      const update = () => {
        readRevs();
        now.wild = now.mode === "wild" || (now.mode === "vtec" && now.rpm >= SWITCH);
        stage.dataset.pace = 0.9 + 1.5 * span(now.rpm, 1000, 8000);
        const [title, text] = VERDICTS[judge(now.rpm, now.wild)];
        say("title", title);
        say("text", text + (now.mode === "vtec" ? ` VTEC is using the ${now.wild ? "wild" : "mild"} lobe.` : ""));
        redraw();
      };
      revs.addEventListener("input", update);
      modes.forEach((b) => b.addEventListener("click", () => {
        now.mode = b.dataset.mode;
        modes.forEach((m) => m.setAttribute("aria-pressed", m === b));
        update();
      }));
      // The pull graph is a second handle for the revs
      const graph = stage.querySelector(".pull-graph");
      const drag = (e) => {
        const box = graph.getBoundingClientRect();
        revs.value = REVS[0] + (e.clientX - box.left - 8) / (box.width - 32) * (REVS[1] - REVS[0]);
        update();
      };
      graph.addEventListener("pointerdown", (e) => { graph.setPointerCapture(e.pointerId); drag(e); });
      graph.addEventListener("pointermove", (e) => { if (e.buttons) drag(e); });
      new ResizeObserver(redraw).observe(graph);
      update();
      return;
    }

    const needs = Object.fromEntries([...stage.querySelectorAll("[data-need]")].map((b) => [b.dataset.need, b]));
    const met = (name) => needs[name].getAttribute("aria-pressed") === "true";
    let waited = 1, running = false, last = 0;
    now.wanted = false;
    // All three arms rest, with enough time left for the pins to slide across
    const linedUp = () => {
      const deg = (now.deg % 360 + 360) % 360;
      return deg > WILD.opens + 1 && deg < 360 - WILD.opens - 50;
    };
    const report = (step) => {
      stage.querySelectorAll("[data-step]").forEach((li) => li.classList.toggle("is-on", Number(li.dataset.step) === step));
      const waiting = Math.abs(now.pin - now.wanted) === 1 && now.spool === Number(now.wanted) && !linedUp();
      const hint = isPlaying(stage) ? "" : " Press Play so the camshaft can turn on.";
      if (now.wanted && now.pin === 1) {
        say("title", "The wild lobe is in charge");
        say("text", "The pins lock the three arms together, so all of them follow the tallest lobe. Both valves open further and for longer.");
      } else if (now.wanted) {
        say("title", "Switching to the wild lobe");
        say("text", waiting ? "Oil is pressing on the pins, but the holes don't line up while the arms are moving." + hint : step === 1 ? "The revs, the pedal and the temperature are all right, so the computer gives the signal."
          : "The oil valve is open and oil pushes on the pins.");
      } else if (now.pin > 0) {
        say("title", "Switching back to the mild lobes");
        say("text", waiting ? "The pins are still held tight. They slide back as soon as the lobes stop pushing." + hint : "The oil drains away and a small spring pushes the pins back.");
      } else {
        say("title", "The mild lobes do the work");
        say("text", "The middle arm rocks too, but it isn't joined to anything. " + (!met("warm") ? "The engine is cold and its oil is thick, so the computer won't switch."
          : !met("foot") ? "Your foot is off the pedal, so the engine doesn't need more air." : `The computer waits for ${SWITCH.toLocaleString("en-US")} rpm.`));
      }
    };
    const move = (time) => {
      const seconds = Math.min(0.05, (time - last) / 1000), goal = Number(now.wanted);
      const toward = (value, to, rate) => value + Math.max(-rate * seconds, Math.min(rate * seconds, to - value));
      last = time;
      waited += seconds; // the computer thinks first, or you would miss it
      if (waited > 0.7) now.spool = toward(now.spool, goal, 3);
      if (now.spool === goal && now.pin !== goal && ((now.pin > 0 && now.pin < 1) || linedUp())) now.pin = toward(now.pin, goal, 3);
      const settled = now.spool === goal && now.pin === goal;
      now.flowing = !settled && waited > 0.7;
      now.flowed += seconds * 60;
      report(!goal ? 0 : waited <= 0.7 ? 1 : now.spool < 1 ? 2 : now.pin < 1 ? 3 : 4);
      redraw();
      // With the crank paused, pins that wait for the arms wait for Play too
      running = !settled && (isPlaying(stage) || now.spool !== goal || (now.pin > 0 && now.pin < 1) || linedUp());
      if (running) requestAnimationFrame(move);
    };
    const wake = () => {
      if (running) return;
      running = true;
      last = performance.now();
      requestAnimationFrame(move);
    };
    const update = () => {
      readRevs();
      // It switches back a little lower, so it can't flick to and fro
      const wanted = met("foot") && met("warm") && now.rpm >= SWITCH - (now.wanted ? 200 : 0);
      if (wanted !== now.wanted) waited = 0;
      now.wanted = wanted;
      wake();
    };
    revs.addEventListener("input", update);
    Object.values(needs).forEach((b) => b.addEventListener("click", () => {
      b.setAttribute("aria-pressed", b.getAttribute("aria-pressed") !== "true");
      update();
    }));
    stage.addEventListener("click", wake); // Play or a jump may be what the pins were waiting for
    update();
  });

  /* ---------- Camshaft page: one or two camshafts ---------- */
  // One camshaft in the middle works both valves through rockers. Points are for the intake side;
  // the exhaust side is a mirror image.
  const ROCKER = { cam: [180, 132.8], pivot: [141.8, 120.8], pad: [169.8, 110], arm: 28, round: 5 };
  // Distance from a point to the edge of the lobe, whose nose points along +y
  const fromLobe = (x, y) => {
    const b = (CAM.base - CAM.tip) / CAM.nose, a = Math.sqrt(1 - b * b), k = a * y - b * Math.abs(x);
    if (k < 0) return Math.hypot(x, y) - CAM.base;
    if (k > a * CAM.nose) return Math.hypot(x, y - CAM.nose) - CAM.tip;
    return a * Math.abs(x) + b * y - CAM.base;
  };
  const oneCam = (svg) => {
    const find = finder(svg), draw = fourStroke(svg), { cam, pivot, pad, arm, round } = ROCKER;
    const atPad = Math.atan2(cam[0] - pad[0], pad[1] - cam[1]); // where the nose points at full lift
    return (a) => {
      draw(a);
      for (const side of ["intake", "exhaust"]) {
        const mirror = side === "intake" ? 1 : -1, turn = atPad + mirror * rad(a - VALVES[side]) / 2;
        const gap = (tilt) => {
          const px = pad[0] - pivot[0], py = pad[1] - pivot[1];
          const x = pivot[0] + px * Math.cos(tilt) + py * Math.sin(tilt) - cam[0], y = pivot[1] - px * Math.sin(tilt) + py * Math.cos(tilt) - cam[1];
          return fromLobe(x * Math.cos(turn) + y * Math.sin(turn), y * Math.cos(turn) - x * Math.sin(turn)) - round;
        };
        let low = 0, high = 0.9;
        for (let i = 0; i < 20; i++) {
          const middle = (low + high) / 2;
          if (gap(middle) < 0) low = middle; else high = middle;
        }
        const open = low < 0.001 ? 0 : arm * Math.sin(low);
        put(find(side + "-cam"), `rotate(${mirror * turn * 180 / Math.PI})`);
        put(find(side + "-rocker"), `rotate(${-low * 180 / Math.PI})`);
        put(find(side + "-valve"), `translate(0 ${open})`);
        put(find(side + "-spring"), `translate(0 -54) scale(1 ${(32 - open) / 32})`);
      }
    };
  };

  /* ---------- Camshaft page: a cam lobe on a pad and on a roller ---------- */
  // Everything is worked out from the lobe's outline, one entry per degree. y runs down, towards the follower.
  const CONTACT = {
    x: 130, y: 78, base: 32, lift: 18, half: 85, roller: 20, top: 135, // top: the angle at full lift
    slide: { mu: 0.1, places: 0 }, roll: { mu: 0.005, places: 1 },
  };
  const camContact = (svg) => {
    const find = finder(svg), kind = svg.dataset.contact, { x, y, base, lift: most, half, roller, top } = CONTACT, { mu, places } = CONTACT[kind];
    const stage = svg.closest(".stage"), k = 180 / half;
    const edge = Array.from({ length: 1440 }, (_, i) => {
      const deg = i / 4 - 180, on = Math.abs(deg) < half, c = Math.cos(rad(deg)), s = Math.sin(rad(deg));
      const h = base + (on ? most / 2 * (1 + Math.cos(rad(k * deg))) : 0), slope = on ? -most / 2 * k * Math.sin(rad(k * deg)) : 0;
      return [h * s + slope * c, h * c - slope * s];
    });
    find("lobe").setAttribute("d", "M" + edge.filter((_, i) => i % 6 === 0).map((p) => p.map((v) => v.toFixed(2)).join(" ")).join("L") + "Z");
    const touch = Array.from({ length: 360 }, (_, deg) => {
      const c = Math.cos(rad(deg)), s = Math.sin(rad(deg));
      let best = { down: -Infinity };
      for (const [u, v] of edge) {
        const px = u * c - v * s, py = u * s + v * c;
        const down = kind === "slide" ? py : Math.abs(px) < roller ? py + Math.sqrt(roller ** 2 - px ** 2) - roller : -Infinity;
        if (down > best.down) best = { down, px, py };
      }
      return best;
    });
    // The roller turns just as far as the lobe's edge passes it by
    const turned = [0];
    touch.forEach(({ down, px, py }, i) => {
      const move = (touch[(i + 1) % 360].down - touch.at(i - 1).down) / 2 / rad(1), qx = px, qy = py - down - roller;
      turned.push(turned[i] + (py * qy + (px - move) * qx) / roller ** 2);
    });
    // A whole number of marks per turn, so the picture doesn't jump when it starts again
    const whole = (share, step) => { const all = turned[360] * share; return Math.round(all / step) * step / turned[360]; };
    const spin = whole(1, 60), roll = whole(0.66, 36);
    return (a) => {
      const deg = (a - top + 720) % 360, i = Math.floor(deg), part = deg - i, one = touch[i], two = touch[(i + 1) % 360];
      const between = (name) => one[name] + (two[name] - one[name]) * part;
      const down = between("down"), at = [x + between("px"), y + between("py")];
      put(find("cam"), `rotate(${deg})`);
      put(find("follower"), `translate(${x} ${y + down})`);
      put(find("spring"), `translate(${x} ${y + down + 52}) scale(1 ${(214 - y - down - 52) / 48})`);
      if (kind === "roll") {
        const t = turned[i] + (turned[i + 1] - turned[i]) * part;
        put(find("roller"), `rotate(${t * spin})`);
        put(find("needles"), `rotate(${t * roll})`);
      }
      const swing = Math.min(deg, 360 - deg), push = swing < half ? 425 + 75 * Math.cos(rad(k * swing)) : 0, F = mu * push; // newtons, the same on both. A shut valve hardly presses on its cam
      const length = F ? Math.max(5.5, F * 1.1) : 0;
      freeArrow(find, "F", at, -length, 0, Math.min(14, length * 0.6));
      label(find("F-text"), kind === "slide" ? at[0] - length - 14 : x - roller - 16, at[1], F > 0);
      find("scrape").setAttribute("d", F && kind === "slide" ? `M${Math.max(x - 29, at[0] - 9)} ${at[1]}H${Math.min(x + 29, at[0] + 9)}` : "");
      stage.querySelector(`[data-rub="${kind}"]`).textContent = (F ? F.toFixed(places) : 0) + " N";
      stage.querySelector(`[data-sum="${kind}"]`).textContent = F ? `Friction: ${mu} × ${Math.round(push)} N` : "Friction: valve shut";
    };
  };

  /* ---------- Valves page: 4 valves vs 2 valves ---------- */
  // Millimetres, for a cylinder 86 mm wide. n is how many valves of that kind there are.
  const HEADS = {
    two: { intake: { n: 1, d: 42 }, exhaust: { n: 1, d: 36 } },
    four: { intake: { n: 2, d: 35 }, exhaust: { n: 2, d: 30 } },
  };
  const FULL_LIFT = 12;
  const discArea = ({ n, d }) => n * Math.PI / 4 * d * d / 100; // cm²
  const gapArea = ({ n, d }, open) => n * Math.PI * d * open / 100;
  const roomFor = (valve, open) => Math.min(discArea(valve), gapArea(valve, open));
  const liftAt = (a) => FULL_LIFT * Math.sin(rad(a / 2)) ** 2;
  const pickedValve = (el) => el.closest(".stage").dataset.valve;

  // The cylinder from below, and a valve hanging under its seat
  const valveAreas = (svg) => {
    const find = finder(svg), TOP = 104;
    return (a) => {
      const which = pickedValve(svg), { n, d } = HEADS[svg.dataset.layout][which], r = d / 2, ry = d * 0.11, open = liftAt(a);
      svg.querySelectorAll("[data-kind-of]").forEach((el) => el.classList.toggle("is-off", el.dataset.kindOf !== which));
      const centres = n === 1 ? [50] : [50 - r - 2, 50 + r + 2];
      const each = (shape) => centres.map(shape).join("");
      const oval = (x, y) => `M${x - r} ${y}A${r} ${ry} 0 1 0 ${x + r} ${y}A${r} ${ry} 0 1 0 ${x - r} ${y}Z`;
      find("seat").setAttribute("d", each((x) => oval(x, TOP)));
      find("stem").setAttribute("d", each((x) => `M${x} ${TOP - 9}V${TOP + open}`));
      find("disc").setAttribute("d", each((x) => `M${x - r} ${TOP + open}A${r} ${ry} 0 1 1 ${x + r} ${TOP + open}V${TOP + open + 2}A${r} ${ry} 0 0 1 ${x - r} ${TOP + open + 2}Z`));
      find("disc").setAttribute("class", which === "intake" ? "valve-in" : "valve-out");
      find("gap").setAttribute("d", each((x) => `M${x - r} ${TOP}A${r} ${ry} 0 0 0 ${x + r} ${TOP}V${TOP + open}A${r} ${ry} 0 0 1 ${x - r} ${TOP + open}Z`));
      const left = centres[0] - r, right = centres.at(-1) + r + 3;
      find("wide").setAttribute("d", `M${left} 125v4m0 -2h${d}m0 -2v4`);
      find("lift").setAttribute("d", `M${right - 1.5} ${TOP}h3m-1.5 0v${open}m-1.5 0h3`);
      const put2 = (name, x, y) => { find(name).setAttribute("x", x); find(name).setAttribute("y", y); };
      put2("wide-text", centres[0], 136);
      put2("lift-text", right + 4.5, TOP + open / 2 + 2);
    };
  };

  // Areas laid out flat at one scale, 1 mm to a unit. What the four-valve engine has extra is yellow.
  const areaBar = (svg) => {
    const find = finder(svg), { layout, what } = svg.dataset;
    const squares = (from, to) => { // cm² in a row, each 10 mm wide
      let d = "";
      for (let i = Math.floor(from); i < to; i++) {
        const p = Math.max(i, from) * 10 + (from > i ? 0 : 0.4), q = Math.min(i + 1, to) * 10 - (to < i + 1 ? 0 : 0.4);
        if (q > p) d += `M${p.toFixed(2)} 0.4H${q.toFixed(2)}V9.6H${p.toFixed(2)}Z`;
      }
      return d;
    };
    return (a) => {
      const which = pickedValve(svg), mine = HEADS[layout][which], other = HEADS.two[which], open = liftAt(a);
      const strip = (from, to) => to > from ? `M${from} 0H${to}V${open}H${from}Z` : "";
      const shape = what === "disc" ? squares : strip, size = what === "disc" ? discArea : ({ n, d }) => n * Math.PI * d;
      find("same").setAttribute("d", shape(0, size(other)));
      find("same").setAttribute("class", which === "intake" ? "valve-in" : "valve-out");
      if (layout === "two") return;
      find("more").setAttribute("d", shape(size(other), size(mine)));
      find("fold").setAttribute("d", what === "gap" ? `M${size(mine) / 2} 0V${open}` : "");
    };
  };

  // Room for the air as the valve opens. The space between the lines is the gain.
  const areaGraph = (svg) => {
    const find = finder(svg), stage = svg.closest(".stage"), ticks = [...svg.querySelectorAll("[data-lift-tick]")], height = 190, floor = height - 28;
    let drawn = "";
    return (a) => {
      const width = svg.clientWidth || 600, which = stage.dataset.valve, open = liftAt(a);
      const x = (mm) => 10 + mm / FULL_LIFT * (width - 44), y = (area) => floor - area / 20.5 * (floor - 6);
      if (drawn !== width + which) {
        drawn = width + which;
        svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
        find("grid").setAttribute("d", ticks.map((t) => `M${x(t.dataset.liftTick)} 6V${floor}`).join(""));
        find("zero").setAttribute("d", `M10 ${floor}H${width - 10}`);
        ticks.forEach((t) => { t.setAttribute("x", x(t.dataset.liftTick)); t.setAttribute("y", height - 7); });
        const points = (layout) => [0, HEADS[layout][which].d / 4, FULL_LIFT].map((mm) => `${x(mm).toFixed(1)} ${y(roomFor(HEADS[layout][which], mm)).toFixed(1)}`);
        for (const layout of ["two", "four"]) svg.querySelectorAll(`[data-line="${layout}"] path`).forEach((p) => p.setAttribute("d", "M" + points(layout).join("L")));
        find("gain").setAttribute("d", `M${points("four").join("L")}L${points("two").reverse().join("L")}Z`);
      }
      find("now").setAttribute("d", `M${x(open)} 4V${floor + 4}`);
      for (const layout of ["two", "four"]) {
        find(layout + "-dot").setAttribute("cx", x(open));
        find(layout + "-dot").setAttribute("cy", y(roomFor(HEADS[layout][which], open)));
      }
    };
  };

  const valvesPanel = (panel) => {
    const stage = panel.closest(".stage"), slider = stage.querySelector("[data-lift]");
    const say = (el, text) => { if (el.textContent !== text) el.textContent = text; };
    const fill = (name, texts) => stage.querySelectorAll(`[data-value="${name}"]`).forEach((el, i) => say(el, texts[i]));
    const cm = (area) => area.toFixed(1) + " cm²", gain = (p, q) => `+${Math.round((q / p - 1) * 100)}%`;
    // The slider and the graph turn the crank to the angle with that much lift
    const openTo = (mm) => stage.dispatchEvent(new CustomEvent("turn", { detail: 2 * Math.asin(Math.sqrt(clamp(mm / FULL_LIFT))) * 180 / Math.PI }));
    slider.addEventListener("input", () => openTo(slider.value));
    const graph = stage.querySelector(".area-graph");
    const drag = (e) => {
      const box = graph.getBoundingClientRect();
      openTo((e.clientX - box.left - 10) / (box.width - 44) * FULL_LIFT);
    };
    graph.addEventListener("pointerdown", (e) => { graph.setPointerCapture(e.pointerId); drag(e); });
    graph.addEventListener("pointermove", (e) => { if (e.buttons) drag(e); });
    new ResizeObserver(() => stage.dispatchEvent(new Event("redraw"))).observe(graph);
    const picks = [...stage.querySelectorAll("[data-pick-valve]")];
    picks.forEach((b) => b.addEventListener("click", () => {
      stage.dataset.valve = b.dataset.pickValve;
      picks.forEach((p) => p.setAttribute("aria-pressed", p === b));
      stage.dispatchEvent(new Event("redraw"));
    }));
    return (a) => {
      const which = stage.dataset.valve, open = liftAt(a), two = HEADS.two[which], four = HEADS.four[which];
      if (document.activeElement !== slider || Math.abs(slider.value - open) > 0.06) slider.value = open;
      const mm = open.toFixed(1) + " mm";
      stage.querySelectorAll('[data-out="lift"]').forEach((el) => say(el, mm));
      slider.setAttribute("aria-valuetext", mm);
      fill("n", [two.n, four.n].map(String));
      fill("D", [two.d + " mm", four.d + " mm"]);
      fill("A", [cm(discArea(two)), cm(discArea(four)), gain(discArea(two), discArea(four))]);
      fill("G", [cm(gapArea(two, open)), cm(gapArea(four, open)), gain(gapArea(two, 1), gapArea(four, 1))]);
      fill("disc", [cm(discArea(two)), cm(discArea(four))]);
      fill("gap", [cm(gapArea(two, open)), cm(gapArea(four, open))]);
      const small = Math.max(open, 0.01); // the same share of nothing while the valves are shut
      fill("R", [cm(roomFor(two, open)), cm(roomFor(four, open)), gain(roomFor(two, small), roomFor(four, small))]);
      fill("full", [two.d / 4 + " mm", four.d / 4 + " mm"]);
      const reached = open + 0.01; // the slider can stop a hair short
      say(stage.querySelector("[data-out='why']"), open < 0.05 ? "The valves are shut."
        : reached < four.d / 4 ? "The gap is the tightest spot in both cylinders. Two small valves have a longer edge than one big one, so they gain the most here."
        : reached < two.d / 4 ? "The small valves are already as open as they need to be. The big one still has further to go."
        : "Both are fully open for the air. Opening further adds nothing, so now only the size of the discs counts.");
    };
  };

  /* ---------- Fuel injector page: how an injector works ---------- */
  // One round of this animation is 20 ms. The coil gets power after 2 ms and the needle needs 1 ms to follow.
  const SPRAY = { window: 20, on: 2, slow: 1, flow: 4 }; // flow in mm³ per ms
  const msAt = (a) => a / 720 * SPRAY.window;
  const openFor = (el) => Number(el.closest(".stage").dataset.open);
  const needleAt = (t, open) => span(t, SPRAY.on, SPRAY.on + SPRAY.slow) - span(t, SPRAY.on + open, SPRAY.on + open + SPRAY.slow);
  const hasPower = (t, open) => t >= SPRAY.on && t < SPRAY.on + open;
  const sprayed = (t, open) => {
    const since = (s) => t < s ? 0 : t < s + SPRAY.slow ? (t - s) ** 2 / 2 / SPRAY.slow : t - s - SPRAY.slow / 2;
    return SPRAY.flow * (since(SPRAY.on) - since(SPRAY.on + open));
  };

  const injector = (svg) => {
    const find = finder(svg), coils = svg.querySelectorAll(".coil");
    const flowing = makeDots(find("flow"), 14), mist = makeDots(find("mist"), 180);
    mist.forEach((dot) => dot.el.setAttribute("r", 2.2));
    return (a) => {
      const open = openFor(svg), t = msAt(a), up = needleAt(t, open), live = hasPower(t, open);
      put(find("needle"), `translate(0 ${-8 * up})`);
      find("cone").setAttribute("opacity", up);
      put(find("spring"), `translate(130 150) scale(1 ${(58 - 8 * up) / 58})`);
      coils.forEach((c) => c.classList.toggle("is-live", live));
      find("field").setAttribute("opacity", live ? 1 : 0);
      const rounds = Math.max(1, Math.round(open / 3)), done = sprayed(t, open) / (SPRAY.flow * open) * rounds;
      flowing.forEach((dot, i) => {
        const p = (done + i / flowing.length) % 1;
        placeDot(dot, [i % 2 ? 121 : 139, 52 + p * 368], COLOR.fuel, 1);
      });
      mist.forEach((dot, i) => {
        const born = SPRAY.on + 0.6 + i * 0.08, p = (t - born) / 1.8;
        const on = born < SPRAY.on + open + 0.6 && p > 0 && p < 1;
        placeDot(dot, [130 + (dot.v * 2 - 1) * (5 + p * 44), 452 + p * 88], COLOR.fuel, on ? 1 - span(p, 0.75, 1) : 0);
      });
    };
  };

  const pulseGraph = (svg) => {
    const find = finder(svg), ticks = [...svg.querySelectorAll("[data-ms]")], height = 176, floor = 146;
    return (a) => {
      const width = svg.clientWidth || 500, open = openFor(svg), t = msAt(a);
      const x = (ms) => (8 + ms / SPRAY.window * (width - 16)).toFixed(1);
      const { on, slow } = SPRAY, off = on + open;
      svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
      find("grid").setAttribute("d", ticks.map((k) => `M${x(k.dataset.ms)} 4V${floor}`).join(""));
      ticks.forEach((k) => { k.setAttribute("x", x(k.dataset.ms)); k.setAttribute("y", height - 8); });
      find("power").setAttribute("d", `M${x(0)} 62H${x(on)}V28H${x(off)}V62H${x(SPRAY.window)}`);
      find("opening").setAttribute("d", `M${x(0)} ${floor}H${x(on)}L${x(on + slow)} 106H${x(off)}L${x(off + slow)} ${floor}H${x(SPRAY.window)}Z`);
      find("now").setAttribute("d", `M${x(t)} 4V${floor + 4}`);
      find("power-dot").setAttribute("cx", x(t));
      find("power-dot").setAttribute("cy", hasPower(t, open) ? 28 : 62);
      find("opening-dot").setAttribute("cx", x(t));
      find("opening-dot").setAttribute("cy", floor - 40 * needleAt(t, open));
    };
  };

  // One drop for each millisecond the injector is open
  const fuelDrops = (svg) => {
    const drops = [...svg.querySelectorAll("path")];
    return (a) => {
      const open = openFor(svg), fuel = sprayed(msAt(a), open) / SPRAY.flow;
      drops.forEach((drop, i) => {
        drop.setAttribute("fill-opacity", clamp(fuel - i));
        drop.setAttribute("stroke-opacity", i < open ? 1 : 0.25);
      });
    };
  };

  const injectorPanel = (steps) => {
    const stage = steps.closest(".stage"), slider = stage.querySelector("[data-open-slider]"), presets = [...stage.querySelectorAll("[data-open-time]")];
    const out = (name, text) => stage.querySelectorAll(`[data-out="${name}"]`).forEach((el) => { if (el.textContent !== text) el.textContent = text; });
    const buttons = [...steps.querySelectorAll("[data-phase]")], { on, slow } = SPRAY;
    const phase = (t, open) => t < on || t >= on + open + slow ? "shut" : t < on + slow ? "pull" : t < on + open ? "spray" : "close";
    const middle = { shut: () => 1, pull: () => on + slow * 0.6, spray: (open) => on + (slow + open) / 2, close: (open) => on + open + slow * 0.5 };
    const setOpen = (ms) => {
      stage.dataset.open = slider.value = ms;
      out("open", `${ms} ms`);
      out("fuel", `${ms * SPRAY.flow} mm³`);
      presets.forEach((b) => b.setAttribute("aria-pressed", Number(b.dataset.openTime) === Number(ms)));
    };
    const change = (ms) => { setOpen(ms); stage.dispatchEvent(new Event("redraw")); };
    slider.addEventListener("input", () => change(slider.value));
    presets.forEach((b) => b.addEventListener("click", () => change(b.dataset.openTime)));
    buttons.forEach((b) => b.addEventListener("click", () =>
      stage.dispatchEvent(new CustomEvent("turn", { detail: middle[b.dataset.phase](openFor(stage)) / SPRAY.window * 720 }))));
    setOpen(stage.dataset.open);
    return (a) => {
      const now = phase(msAt(a), openFor(stage));
      buttons.forEach((b) => {
        const is = b.dataset.phase === now;
        if (is === b.hasAttribute("aria-current")) return;
        if (is) b.setAttribute("aria-current", "step"); else b.removeAttribute("aria-current");
      });
    };
  };

  /* ---------- Fuel injector page: carburetor against injection ---------- */
  // air: share of a full breath. throttle and choke: how far each flap is shut, in degrees.
  // need: how rich the mix should be. carb: how rich the carburetor makes it. 1 is the perfect mix.
  const DRIVES = {
    cruise: { air: 0.55, throttle: 42, choke: 0, need: 1, carb: 1 },
    idle: { air: 0.22, throttle: 76, choke: 0, need: 1, carb: 1.09, idle: true },
    sudden: { air: 1, throttle: 3, choke: 0, need: 1, carb: 0.72, pump: true },
    cold: { air: 0.3, throttle: 64, choke: 68, need: 1.5, carb: 1.78 },
    high: { air: 0.35, throttle: 42, choke: 0, need: 1, carb: 1.28 },
  };
  const driveOf = (el) => DRIVES[el.closest(".stage").dataset.case];
  const PUMP = { from: 25, to: 105 }; // crank angles of the squirt
  // How rich the carburetor's mix is right now. Only the sudden full throttle changes on the way.
  const carbMix = (drive, a) => drive.pump ? drive.carb + 0.42 * span(a, PUMP.from, PUMP.to) : drive.carb;

  const INTAKE = { half: 32, straight: 400, bend: 60, length: 624, valve: 562, venturi: 155 };
  const intake = (svg) => {
    const find = finder(svg), carb = svg.dataset.layout === "carb", { half, straight, bend, length } = INTAKE;
    const throttleAt = carb ? 290 : 175, chokeAt = 40, turnEnd = straight + bend * Math.PI / 2;
    const width = (s) => carb && Math.abs(s - INTAKE.venturi) < 58 ? half - 9 * (1 + Math.cos(Math.PI * (s - INTAKE.venturi) / 58)) : half;
    // s runs along the middle of the pipe. n is -1 at the top or outer wall and 1 at the other one.
    const place = (s, n) => {
      if (s < straight) return [10 + s, 110 + n * width(s)];
      const r = bend - n * half;
      if (s < turnEnd) return [410 + r * Math.sin((s - straight) / bend), 170 - r * Math.cos((s - straight) / bend)];
      return [470 - n * half, 170 + s - turnEnd];
    };
    // Air moves faster where the pipe is narrow: share of the air ahead of each point, and back again
    const passed = [0];
    for (let s = 1; s <= length; s++) passed.push(passed[s - 1] + width(s));
    const total = passed[length];
    const pointAt = (share) => { let lo = 0, hi = length; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (passed[m] <= share * total) lo = m; else hi = m; } return lo + (share * total - passed[lo]) / (passed[hi] - passed[lo]); };
    const squeeze = (n, s, at, reach, gap) => { // pushes the dots out to the edges to get around a flap
      const near = clamp(1 - Math.abs(s - at) / reach), size = Math.abs(n);
      return Math.sign(n) * (size + (1 - gap * (1 - size) - size) * near);
    };
    const gapAt = (deg) => 1 - Math.sin(rad(deg));
    const breath = (a) => 0.5 - 0.5 * Math.cos(Math.PI * clamp(a / 240));
    const air = makeDots(find("air"), 110), fuel = makeDots(find("fuel"), 66), shot = carb ? makeDots(find("shot"), 14) : [];
    const live = svg.querySelectorAll("[data-live]");
    [...air, ...fuel, ...shot].forEach((dot) => dot.el.setAttribute("r", 2.5));

    return (a) => {
      const drive = driveOf(svg), sucked = breath(a), pull = a < 240 ? Math.sin(Math.PI * a / 240) : 0;
      const turn = (a - VALVES.intake) / 2, open = 1.4 * Math.max(0, 18 * Math.cos(rad(turn)) - 9);
      put(find("valve"), `translate(470 ${236 + open})`);
      put(find("spring"), `translate(470 74) scale(1 ${(40 - open) / 25})`);
      put(find("cam"), `translate(470 4) rotate(${turn}) scale(1.4)`);
      find("throttle").style.transform = `rotate(${-drive.throttle}deg)`;
      const steer = (n, s) => {
        n = squeeze(n, s, throttleAt - 10, 34, gapAt(drive.throttle));
        if (carb) n = squeeze(n, s, chokeAt, 34, gapAt(drive.choke));
        return squeeze(n, s, INTAKE.valve, 24, 0.1);
      };
      const fade = (s) => span(s, 0, 12) * (1 - span(s, 590, 620));
      air.forEach((dot, i) => {
        const s = pointAt((sucked + i / air.length) % 1);
        placeDot(dot, place(s, steer(dot.v * 2 - 1, s)), COLOR.air, (i * 0.618) % 1 < drive.air ? fade(s) : 0);
      });
      if (carb) {
        find("choke").style.transform = `rotate(${-drive.choke}deg)`;
        find("low").setAttribute("opacity", drive.idle ? 0.08 : 0.6 * pull);
        const from = drive.idle ? 312 : INTAKE.venturi, edge = drive.idle ? 1 : 0;
        fuel.forEach((dot, i) => {
          const s = pointAt((sucked + i / fuel.length) % 1), spread = span(s, from, from + 80);
          const n = edge + (steer(dot.v * 2 - 1, s) - edge) * spread;
          placeDot(dot, place(s, n), COLOR.fuel, (i * 0.618) % 1 < 0.6 * drive.air * drive.carb && s > from ? fade(s) : 0);
        });
        // The accelerator pump's squirt flies into the air and is then carried along
        const press = drive.pump ? span(a, 10, PUMP.to) * (1 - span(a, 420, 640)) : 0;
        put(find("plunger"), `translate(0 ${34 * press})`);
        shot.forEach((dot, i) => {
          const born = PUMP.from + i * (PUMP.to - PUMP.from) / shot.length, joins = born + 25, t = (a - born) / 25;
          const s = a < joins ? 0 : pointAt(Math.min(1, passed[270] / total + sucked - breath(joins)));
          const n = 0.1 + (dot.v * 1.4 - 0.8) * span(s, 270, 340);
          const at = a < joins ? along([[240, 140], [262, 119], [280, 113]], t) : place(s, steer(n, s));
          placeDot(dot, at, COLOR.fuel, drive.pump && t > 0 ? (a < joins ? 1 : fade(s)) * (1 - span(a, 560, 660)) : 0);
        });
        return;
      }
      const pulse = 120 * drive.air * drive.need, first = 18;
      live.forEach((el) => el.classList.toggle("is-live", a >= first && a < first + pulse));
      fuel.forEach((dot, i) => {
        const born = first + i * 2.5, fly = (a - born) / 30, down = (a - born - 30) / 45, side = dot.v * 2 - 1;
        const edge = [470 + (side < 0 ? -32 : 32) + side, 240];
        const at = fly < 1 ? along([[426, 82], [458 + side * 12, 158], edge], fly) : mix(edge, [470 + side * 62, 298], clamp(down));
        placeDot(dot, at, COLOR.fuel, born < first + pulse && fly > 0 ? 1 - span(down, 0.7, 1) : 0);
      });
    };
  };

  const mixPanel = (panel) => {
    const stage = panel.closest(".stage"), chips = [...stage.querySelectorAll("[data-drive]")];
    const zones = [...stage.querySelectorAll(".mix-zone")], needles = Object.fromEntries([...stage.querySelectorAll("[data-needle]")].map((el) => [el.dataset.needle, el]));
    const spot = (rich) => `${(50 + Math.log2(rich) * 48).toFixed(1)}%`;
    const pick = (name) => {
      stage.dataset.case = name;
      chips.forEach((c) => c.setAttribute("aria-pressed", c.dataset.drive === name));
      stage.querySelectorAll("[data-about]").forEach((p) => p.classList.toggle("is-on", p.dataset.about === name));
    };
    chips.forEach((c) => c.addEventListener("click", () => { pick(c.dataset.drive); stage.dispatchEvent(new Event("redraw")); }));
    pick(stage.dataset.case);
    return (a) => {
      const drive = driveOf(stage);
      zones.forEach((z) => { z.style.left = spot(drive.need); });
      needles.carb.style.left = spot(carbMix(drive, a));
      needles.injected.style.left = spot(drive.need);
    };
  };

  /* ---------- Fuel injector page: the venturi ---------- */
  // Speeds in m/s, pressures in Pa, widths in mm. The drawing uses 3.5 units per mm across the pipe.
  const VENTURI = {
    pipe: 40, scale: 3.5, middle: 110, length: 640, nozzle: 250, tip: 147, level: 262,
    narrows: [120, 225], widens: [275, 530],
    air: 1.2, petrol: 730, lift: 57, lost: 0.15, cruise: 20, perfect: 14.7,
  };
  const ease = (t) => 0.5 - 0.5 * Math.cos(Math.PI * clamp(t));
  const venturiAt = (el) => {
    const { pipe, length, narrows, widens, air, lift, lost, cruise, perfect } = VENTURI;
    const stage = el.closest(".stage"), litres = Number(stage.dataset.air), throat = Number(stage.dataset.width);
    const area = (mm) => Math.PI * mm ** 2 / 400; // cm²
    const push = (v) => air * v ** 2 / 2;
    const speedIn = (mm, flow = litres) => flow * 10 / area(mm);
    const v1 = speedIn(pipe), v2 = speedIn(throat), drop = push(v2);
    const width = (x) => pipe - (pipe - throat) * (ease(span(x, ...narrows)) - ease(span(x, ...widens)));
    const speed = (x) => speedIn(width(x));
    const dropAt = (x) => push(speed(x)) + lost * (drop - push(v1)) * ease(span(x, ...widens));
    // How rich the mix is, 1 when cruising. The petrol flow follows the square root of what is left after lifting it.
    const flows = Math.sqrt(Math.max(0, drop - lift)), rich = flows / Math.sqrt(push(speedIn(throat, cruise)) - lift) * cruise / litres;
    return { litres, throat, v1, v2, drop, width, speed, dropAt, rich, ratio: rich ? perfect / rich : 0, area: area(throat), length };
  };

  const venturi = (svg) => {
    const find = finder(svg), { scale, middle, length, nozzle, tip, level, lift, pipe } = VENTURI;
    const air = makeDots(find("air"), 150), fuel = makeDots(find("fuel"), 90), rise = makeDots(find("rise"), 12);
    [...air, ...fuel, ...rise].forEach((dot) => dot.el.setAttribute("r", 2.6));
    let before = null, along1 = 0, along2 = 0; // how far the air and the petrol have come. Kept, so a new setting doesn't make them jump
    return (a) => {
      const now = venturiAt(svg), half = (x) => now.width(x) / 2 * scale;
      const xs = Array.from({ length: length / 10 + 1 }, (_, i) => i * 10);
      const side = (s) => `M0 ${middle + s * 71}` + xs.map((x) => `L${x} ${(middle + s * half(x)).toFixed(2)}`).join("") + `L${length} ${middle + s * 71}Z`;
      find("wall").setAttribute("d", side(-1) + side(1));
      find("throat").setAttribute("ry", half(nozzle));

      // Share of the air ahead of each point, and back again
      const passed = [0];
      for (let x = 1; x <= length; x++) passed.push(passed[x - 1] + (now.width(x) / pipe) ** 2);
      const total = passed[length];
      const pointAt = (share) => {
        let lo = 0, hi = length;
        while (hi - lo > 1) { const m = (lo + hi) >> 1; if (passed[m] <= share * total) lo = m; else hi = m; }
        return lo + (share * total - passed[lo]) / (passed[hi] - passed[lo]);
      };
      const step = before === null ? 0 : (a - before + 720) % 720, strong = (now.litres / 80) ** 0.6;
      before = a;
      along1 = (along1 + step * 4.2 * strong / total) % 1;
      along2 = (along2 + step * 0.012 * strong) % 1;
      const fade = (x) => span(x, 0, 12) * (1 - span(x, length - 14, length - 2));
      air.forEach((dot, i) => {
        const x = pointAt((along1 + i / air.length) % 1);
        placeDot(dot, [x, middle + (dot.v * 2 - 1) * (half(x) - 5)], COLOR.air, fade(x));
      });
      fuel.forEach((dot, i) => {
        const x = pointAt((along1 + i / fuel.length) % 1), spread = ease(span(x, nozzle, nozzle + 170));
        const y = mix([0, tip - 4 - 6 * dot.v], [0, middle + (dot.v * 2 - 1) * (half(x) - 5)], spread)[1];
        placeDot(dot, [x, y], COLOR.fuel, x > nozzle && (i * 0.618) % 1 < 0.7 * now.rich ? fade(x) : 0);
      });

      const top = level - (level - tip) * clamp(now.drop / lift);
      find("column").setAttribute("d", `M322 320H256V${top}H244V332H322Z`);
      rise.forEach((dot, i) => {
        const p = (along2 + i / rise.length) % 1;
        placeDot(dot, along([[322, 326], [250, 326], [250, 238], [250, tip]], p), COLOR.fuel, now.rich ? 1 : 0);
      });

      const long = 62 * (now.litres / 80) ** 0.4, fast = long * now.v2 / now.v1; // v₁ and v₂ keep their true proportion
      freeArrow(find, "v1", [60, middle], long, 0, Math.min(14, long * 0.6));
      label(find("v1-text"), 60 + long + 20, middle, true);
      freeArrow(find, "v2", [250, middle - 28], fast, 0, Math.min(14, fast * 0.6));
      label(find("v2-text"), 250 + fast + 20, middle - 28, true);
      freeArrow(find, "p0", [430, 216], 0, 42, 13);
      label(find("p0-text"), 458, 234, true);
      const left = 36 - 20 * Math.sqrt(clamp(now.drop / 19000));
      freeArrow(find, "p2", [250, tip - 6 - left], 0, left, Math.min(12, left * 0.6));
      label(find("p2-text"), 226, tip - 18, true);
    };
  };

  // The same pipe from left to right, so the curves line up with the drawing above
  const venturiGraph = (svg) => {
    const find = finder(svg), stage = svg.closest(".stage"), height = 252, { length, nozzle } = VENTURI;
    const lanes = { speed: [108, 28], drop: [152, 232] }; // where 0 and the end of each scale sit
    const out = (name, text) => stage.querySelectorAll(`[data-out="${name}"]`).forEach((el) => { if (el.textContent !== text) el.textContent = text; });
    const round = (n) => { const ten = 10 ** Math.floor(Math.log10(n)); return [1, 1.5, 2, 3, 4, 5, 6, 8, 10].find((k) => k * ten >= n) * ten; };
    let at = nozzle;
    const draw = () => {
      const now = venturiAt(svg), wide = svg.clientWidth || 640, x = (p) => p / length * wide;
      const most = { speed: round(now.v2 * 1.02), drop: round(now.drop * 1.02) };
      const y = (lane, n) => lanes[lane][0] + (lanes[lane][1] - lanes[lane][0]) * n / most[lane];
      const curve = (lane, of) => "M" + Array.from({ length: 129 }, (_, i) => `${x(i * 5).toFixed(1)} ${y(lane, of(i * 5)).toFixed(1)}`).join("L");
      svg.setAttribute("viewBox", `0 0 ${wide} ${height}`);
      find("grid").setAttribute("d", Object.values(lanes).flat().map((h) => `M0 ${h}H${wide}`).join(""));
      find("speed").setAttribute("d", curve("speed", now.speed));
      find("drop").setAttribute("d", curve("drop", now.dropAt));
      svg.querySelectorAll(".tick").forEach((t) => t.setAttribute("x", wide - 8));
      find("speed-top").textContent = `${most.speed} m/s`;
      find("drop-low").textContent = `−${most.drop.toLocaleString("en")} Pa`;
      find("now").setAttribute("d", `M${x(at)} 24V236`);
      for (const [lane, value] of [["speed", now.speed(at)], ["drop", now.dropAt(at)]]) {
        find(lane + "-dot").setAttribute("cx", x(at));
        find(lane + "-dot").setAttribute("cy", y(lane, value));
      }
      out("here-speed", metres(now.speed(at)));
      out("here-drop", `${pascals(now.dropAt(at))} below the outside air`);
    };
    const move = (e) => {
      const box = svg.getBoundingClientRect();
      at = Math.max(6, Math.min(length - 6, (e.clientX - box.left) / box.width * length));
      draw();
    };
    svg.addEventListener("pointerdown", move);
    svg.addEventListener("pointermove", move);
    new ResizeObserver(draw).observe(svg);
    stage.addEventListener("redraw", draw);
    draw();
    return () => {}; // the curves don't change as the air moves
  };
  const metres = (v) => `${v < 100 ? v.toFixed(1) : Math.round(v)} m/s`;
  const pascals = (p) => `${Math.round(p < 1000 ? p : p / 100) * (p < 1000 ? 1 : 100)}`.replace(/\B(?=(\d{3})+$)/g, ",") + " Pa";

  const venturiPanel = (panel) => {
    const stage = panel.closest(".stage"), chips = [...stage.querySelectorAll("[data-air-flow]")], sliders = [...stage.querySelectorAll("[data-set]")];
    const out = (name, text) => stage.querySelectorAll(`[data-out="${name}"]`).forEach((el) => { el.textContent = text; });
    const show = () => {
      const now = venturiAt(stage), { lift, air } = VENTURI, grams = now.litres * air;
      sliders.forEach((s) => { s.value = stage.dataset[s.dataset.set]; });
      chips.forEach((c) => c.setAttribute("aria-pressed", Number(c.dataset.airFlow) === now.litres));
      out("air", `${now.litres} litres/s`);
      out("width", `${now.throat} mm`);
      out("v1", metres(now.v1));
      out("v2", metres(now.v2));
      out("a2", `${now.area.toFixed(1)} cm²`);
      out("drop", pascals(now.drop));
      out("lift", now.rich ? `${pascals(now.drop)} is enough. Petrol flows.` : `${pascals(now.drop)} is too weak. No petrol comes out.`);
      out("mix", now.rich ? `${grams.toFixed(1)} g air ÷ ${(grams / now.ratio).toFixed(2)} g petrol = ${now.ratio.toFixed(1)} to 1` : `${grams.toFixed(1)} g air, no petrol`);
    };
    const set = (name, value) => { stage.dataset[name] = value; show(); stage.dispatchEvent(new Event("redraw")); };
    sliders.forEach((s) => s.addEventListener("input", () => set(s.dataset.set, s.value)));
    chips.forEach((c) => c.addEventListener("click", () => set("air", c.dataset.airFlow)));
    show();
    return () => {};
  };

  /* ---------- Engine layouts ---------- */
  // Engine layouts has many drawings on one long page, so only those on screen are moved
  const whenSeen = (svg, drawAt) => {
    let seen = true, last = 0;
    new IntersectionObserver((entries) => {
      seen = entries.at(-1).isIntersecting;
      if (seen) drawAt(last);
    }, { rootMargin: "100px" }).observe(svg);
    return (a) => { last = a; if (seen) drawAt(a); };
  };
  const glow = (since, lasts) => since < lasts ? 1 - since / lasts * 0.8 : 0;

  // Every cylinder is drawn upright inside a group turned to its bank angle. Crank angles are
  // counted from its own firing point, so one sum fits all layouts.
  const layout = (svg) => {
    const THROW = 20, ROD = 66, DECK = 103;
    const crank = svg.querySelector('[data-move="crank"]');
    const cylinders = [...svg.querySelectorAll("[data-fires]")].map((el) => {
      const find = finder(el);
      return { fires: Number(el.dataset.fires), piston: find("piston"), rod: find("rod"), gas: find("gas") };
    });
    const plan = [...svg.querySelectorAll("[data-plan]")].map((el) => ({ fires: Number(el.dataset.plan), gas: el.lastElementChild }));
    return whenSeen(svg, (a) => {
      put(crank, `rotate(${a % 360})`);
      for (const { fires, piston, rod, gas } of cylinders) {
        const since = (a - fires + 720) % 720, x = THROW * Math.sin(rad(since)), y = -THROW * Math.cos(rad(since));
        const wrist = y - Math.sqrt(ROD ** 2 - x ** 2);
        put(piston, `translate(0 ${wrist})`);
        rod.setAttribute("d", `M0 ${wrist}L${x} ${y}`);
        gas.setAttribute("d", since < 180 ? `M-19 ${-DECK}H19V${wrist - 11}H-19Z` : "");
        gas.setAttribute("opacity", glow(since, 180));
      }
      for (const { fires, gas } of plan) gas.setAttribute("opacity", glow((a - fires + 720) % 720, 180));
    });
  };

  // Drawings of the forced induction page, only loaded there
  const extra = typeof boostDrawings === "function"
    ? boostDrawings({ rad, clamp, span, mix, along, finder, put, makeDots, placeDot, whenSeen, COLOR }) : { kinds: {}, panels: {} };
  // And those of the flywheel page
  const flywheel = typeof flywheelDrawings === "function"
    ? flywheelDrawings({ rad, clamp, span, finder, put, crankType }) : { kinds: {}, panels: {} };

  /* ---------- Controls, one set per animation ---------- */
  document.querySelectorAll(".stage").forEach((stage) => {
    const chapter = stage.closest(".chapter");
    const svgs = [...stage.querySelectorAll("[data-engine]")];
    const kinds = {
      "two-stroke": twoStroke, "bore-stroke": boreStroke,
      "crank-circle": crankCircle, "rod-lean": rodLean, "real-engine": realEngine,
      "force-path": forcePath, "turn-graph": turnGraph, rocking,
      balance, firing, "crank-front": crankFront,
      valvetrain, "vtec-cylinder": vtecCylinder, "lift-graph": liftGraph, "pull-graph": pullGraph, "vtec-arms": vtecArms,
      "one-cam": oneCam, "cam-contact": camContact, "valve-areas": valveAreas, "area-bar": areaBar, "area-graph": areaGraph, counterweight, "balance-shafts": balanceShafts,
      injector, "pulse-graph": pulseGraph, "fuel-drops": fuelDrops, intake, venturi, "venturi-graph": venturiGraph,
      layout, "one-crank": oneCrank, "crank-3d": (canvas) => crankView(canvas), "crank-type": crankType,
      ...extra.kinds, ...flywheel.kinds,
    };
    const panels = { sources: sourcesText, rocking: rockingPanel, balance: balancePanel, valves: valvesPanel, injector: injectorPanel, mix: mixPanel, venturi: venturiPanel, ...extra.panels, ...flywheel.panels };
    const engines = svgs.map((svg) => (kinds[svg.dataset.engine] ?? fourStroke)(svg));
    const panel = stage.querySelector(".formula, [data-kind]");
    if (panel) engines.push((panels[panel.dataset.kind] ?? formulaPanel)(panel, svgs));
    if (stage.dataset.cylindersShown) pickEngine(stage, stage.dataset.cylindersShown);
    const slowPower = panel && !panel.dataset.kind; // oversquare vs undersquare slows the part its formula is about
    const steps = [...stage.querySelectorAll("[data-stop]")].map((button) => ({
      button,
      from: Number(button.dataset.from),
      to: Number(button.dataset.to),
      cycle: Number(button.dataset.cycle),
      stop: Number(button.dataset.stop),
    }));
    const playButton = stage.querySelector(".play"); // missing where nothing moves by itself
    const speed = stage.querySelector(".speed");
    const angleSlider = stage.querySelector(".angle"); // only where the crank can be turned by hand
    const graphs = stage.querySelectorAll("[data-scrub]");
    let angle = angleSlider ? Number(angleSlider.value) : 90, playing = false, onScreen = true, last = 0;

    const draw = () => {
      engines.forEach((drawAt) => drawAt(angle));
      if (angleSlider && playing) angleSlider.value = angle % 360;
      steps.forEach((s) => {
        const at = angle % s.cycle;
        const on = (at >= s.from && at < s.to) || at + s.cycle < s.to; // a range may run past the top
        if (on === s.button.hasAttribute("aria-current")) return;
        if (on) s.button.setAttribute("aria-current", "step");
        else s.button.removeAttribute("aria-current");
      });
    };

    const tick = (time) => {
      if (!playing) return;
      if (onScreen && !chapter.hidden) {
        const seconds = Math.max(0, Math.min(0.1, (time - last) / 1000)); // the first frame can carry a time from just before Play
        const slow = slowPower && angle > 340 && angle < 540 ? 0.35 : 1;
        angle = (angle + seconds * 90 * slow * (stage.dataset.pace ?? speed.value)) % 720;
        draw();
      }
      last = time;
      requestAnimationFrame(tick);
    };

    const play = (on) => {
      if (on && !playing) {
        last = performance.now();
        requestAnimationFrame(tick);
      }
      playing = on;
      stage.classList.toggle("is-playing", on);
      if (playButton) playButton.textContent = on ? "Pause" : "Play";
    };

    playButton?.addEventListener("click", () => play(!playing));
    const turnTo = (deg) => {
      play(false);
      angle = deg;
      if (angleSlider) angleSlider.value = deg;
      draw();
    };
    steps.forEach((s) => s.button.addEventListener("click", () => turnTo(s.stop)));
    if (angleSlider) {
      // 360 would jump back to the start of the graph
      angleSlider.addEventListener("input", () => turnTo(Math.min(359.9, angleSlider.value)));
      stage.querySelector(".rod").addEventListener("input", draw);
    }
    stage.querySelectorAll("[data-pick]").forEach((button) => button.addEventListener("click", () => {
      pickEngine(stage, button.dataset.pick);
      draw();
    }));
    graphs.forEach((graph) => {
      const range = Number(graph.dataset.scrub) || 360; // degrees across the graph
      const from = Number(graph.dataset.scrubFrom) || 0; // angle at its left edge
      const scrub = (e) => {
        const box = graph.getBoundingClientRect();
        turnTo((from + 720 + Math.max(0, Math.min(range - 0.1, (e.clientX - box.left - 8) / (box.width - 16) * range))) % 720);
      };
      graph.addEventListener("pointerdown", (e) => { graph.setPointerCapture(e.pointerId); scrub(e); });
      graph.addEventListener("pointermove", (e) => { if (e.buttons) scrub(e); });
      new ResizeObserver(draw).observe(graph); // the graph is drawn to fit its width
    });
    stage.addEventListener("redraw", draw);
    stage.addEventListener("turn", (e) => turnTo(e.detail));
    new IntersectionObserver((entries) => { onScreen = entries.at(-1).isIntersecting; })
      .observe(stage);

    draw();
    play(!matchMedia("(prefers-reduced-motion: reduce)").matches);
  });
})();
