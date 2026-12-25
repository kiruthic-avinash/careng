// The five turbochargers on forced-induction.html as 3D models, shown by the view in js/blowers.js (load that first).
// Centimetres: the turbine is at the front (+z) and the compressor at the back. Seen from the front, both wheels turn
// clockwise. Exhaust comes in at the bottom, from the right, and winds round the turbine. Its dots are moved step by
// step, because the wheel and the gas don't always speed up together.
Object.assign(Blowers.MODELS, (() => {
  const { extrude, lathe, rod, pipe, box, skin, move, join } = Solid;
  const { SNAIL, SKINS, channel, cover, windAir, wheelShape, snailShape, polar, range, scatter, mix, ease, span, wrap } = Blowers;
  const RAD = Math.PI / 180, HOT = { inside: "#4c3933", glass: "#e0a184", wheel: "#c97f52", metal: "#b0785c" };
  const color = (hex) => Flat3D.rgb(hex), GAS = color("#f79a4b"), SECOND = color("#ff7f8a"), AIR = color("#9fd4f5");

  /* ---------- Turbine. Lengths along the shaft are counted from the back of its wheel ---------- */
  const TIP = 5.4, EXIT = 5.5, MID = 1, BLADES = 10, PIPE = 15, FROM = 270, ROUND = 330, END = 10;
  const hub = (u) => [1.3 + 4.1 * (1 - Math.sin(u * Math.PI / 2)), EXIT * (1 - Math.cos(u * Math.PI / 2))];
  const shroud = (u) => [4.2 + 1.2 * (1 - Math.sin(u * Math.PI / 2)), 2 + (EXIT - 2) * (1 - Math.cos(u * Math.PI / 2))];
  const bend = (u) => 45 * u * u; // the blades curve back towards the outlet, in degrees
  // The channel round the wheel. mouth: radius of its inner edge. high and wide: half its size across and along the shaft
  const PLAIN = { mouth: 6, square: 2, high: (t) => 2.6 - 1.85 * t, wide: (t) => 2.6 - 1.85 * t };
  const VANED = { ...PLAIN, mouth: 8.4 };
  const SPLIT = { mouth: 6, square: 4, high: (t) => 2.2 - 1.45 * t, wide: (t) => 2.9 - 1.6 * t };
  const middleOf = (house, t) => house.mouth + house.high(t);

  const turbineWheel = join(
    lathe("z", [[0, -0.3], [TIP, -0.3], ...range(13, (i) => hub(i / 12)), [1.1, 6.3], [0, 6.6]], 48),
    range(BLADES, (n) => skin(range(13, (i) => range(4, (k) => {
      const u = i / 12, [r0, z0] = hub(u), [r1, z1] = shroud(u);
      return [...polar(mix(r0, r1, k / 3), n * 360 / BLADES + bend(u)), mix(z0, z1, k / 3)];
    })))),
  );
  // Where a point of the channel is: t along it (below 0 in the straight pipe, as centimetres), out and along from its middle
  const inChannel = (house, t, out, side) => {
    const r = middleOf(house, Math.max(0, t)) + out;
    return t < 0 ? [-t, -r, MID + side] : [...polar(r, FROM - ROUND * t), MID + side];
  };
  const steps = [-PIPE, -10, -5, ...range(61, (i) => i / 60)];
  const channelShape = (house) => skin(steps.map((t) => range(25, (i) => {
    const [c, s] = polar(1, i * 15), round = (v) => Math.sign(v) * Math.abs(v) ** (2 / house.square), at = Math.max(0, t);
    return inChannel(house, t, house.high(at) * round(c), house.wide(at) * round(s));
  })));
  const nose = (mouth) => lathe("z", [[mouth + 0.25, 2.15], [TIP + 0.3, 2.15], ...range(10, (i) => { const [r, z] = shroud(i / 9); return [r + 0.25, z + 0.15]; }), [4.45, END]], 48);
  // The wall that splits a housing into two channels. gap: a piece left out of it, where the gate swings
  const wall = (gap) => {
    const strip = (list) => skin(list.map((t) => { const h = SPLIT.high(Math.max(0, t)); return [inChannel(SPLIT, t, -h, 0), inChannel(SPLIT, t, h, 0)]; }));
    const rest = steps.filter((t) => t >= 0 && t < 0.97);
    return gap ? join(strip([-PIPE, -12, -gap[1]]), strip([-gap[0], -2, ...rest])) : strip([-PIPE, -10, -5, ...rest]);
  };
  const GATE = { at: 5.2, long: 3.6, shut: 53 };
  const shutBy = (rpm) => GATE.shut * (1 - span(rpm, 3200, 4200));
  const RING = 6.9, VANES = 12, lean = (rpm) => 12 + 42 * span(rpm, 1200, 5200); // how far the vanes point inwards

  /* ---------- How the exhaust moves ---------- */
  const exhaust = (kind, house, front) => {
    const split = house === SPLIT, COUNT = 280;
    let seed = 7, blown = 0;
    const any = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const enter = (dot) => Object.assign(dot, { phase: "pipe", x: PIPE, out: any() * 2 - 1, second: split && any() < 0.5, leaves: 0.03 + 0.85 * any(), hold: any(), waits: split, past: null });
    const dots = range(COUNT, () => { const dot = enter({}); dot.side = 0; dot.lane = 0; return dot; });
    dots.forEach((dot) => { dot.fresh = true; });
    // side: place along the shaft inside the channel, -1 to 1. The two channels lie on either side of the wall.
    const settle = (dot) => {
      dot.side = split ? (dot.second ? -1 : 1) * (0.14 + 0.7 * any()) : (any() * 2 - 1) * Math.sqrt(1 - dot.out ** 2);
      dot.color = dot.second ? SECOND : GAS;
      dot.moved = false;
      dot.fresh = false;
    };
    const place = (dot, spin) => {
      if (dot.phase === "pipe") {
        const wide = house.wide(0) * 0.85;
        let side = dot.side * wide;
        if (kind === "switched" && dot.second && dot.moved) side = dot.slide;
        dot.p = inChannel(house, -dot.x, dot.out * house.high(0) * 0.75, side);
      } else if (dot.phase === "round") {
        const wide = house.wide(dot.t) * 0.85, side = dot.moved ? mix(dot.slide, dot.side * wide, ease(span(dot.t, 0, 0.12))) : dot.side * wide;
        dot.p = inChannel(house, dot.t, dot.out * house.high(dot.t) * 0.75, side);
      } else if (dot.phase === "in") {
        dot.p = [...polar(dot.r, dot.deg), mix(dot.to, dot.z, span(dot.r, TIP, dot.start))];
      } else if (dot.phase === "wheel") {
        const [r0, z0] = hub(dot.u), [r1, z1] = shroud(dot.u), k = dot.across;
        dot.p = [...polar(mix(r0, r1, k), dot.rides + dot.off * (1 - ease(span(dot.u, 0, 0.3))) - spin + bend(dot.u)), mix(z0, z1, k)];
      } else dot.p = [...polar(dot.r, dot.deg), dot.z];
      dot.p[2] += front;
    };
    const move = (dot, far, rpm, spin) => {
      if (dot.fresh) settle(dot);
      if (dot.waits) { // the two channels take turns, because each gets the pulses of half the cylinders
        const now = wrap(blown / 14 - (dot.second ? 0.5 : 0), 1);
        dot.p = null;
        if (now > 0.5 || now < dot.hold * 0.45) return;
        dot.waits = false;
      }
      // Everything squeezed through one channel has to move faster
      const shut = kind === "switched" ? shutBy(rpm) : 0, rush = 1 + 0.9 * shut / GATE.shut;
      if (dot.phase === "pipe") {
        dot.x -= far * (dot.x < GATE.at ? rush : 1);
        if (shut && dot.second && dot.x < GATE.at + GATE.long * Math.cos(shut * RAD)) { // the gate leads it through the gap in the wall
          const along = Math.max(0, dot.x - GATE.at), face = 0.35 - along * Math.tan(shut * RAD), own = dot.moved ? dot.slide : dot.side * house.wide(0) * 0.85;
          dot.past ??= own < -GATE.long * Math.sin(shut * RAD); // slips by behind the tip of a half open gate
          if (!dot.past && (face > own || dot.moved)) { dot.slide = Math.max(own, face); dot.moved = true; }
        }
        if (dot.x < 0) {
          dot.phase = "round";
          dot.t = 0;
          if (dot.moved) dot.side = 0.14 + 0.7 * any();
        }
      } else if (dot.phase === "round") {
        const r = middleOf(house, dot.t) + dot.out * house.high(dot.t) * 0.75;
        dot.t += far * rush / (r * ROUND * RAD);
        const deg = FROM - ROUND * dot.t, tilt = kind === "vgt" ? lean(rpm) : 28;
        // Slip in between two vanes
        const gate = wrap((deg - Math.log(r / RING) / Math.tan(tilt * RAD) / RAD) / (360 / VANES), 1), clear = kind !== "vgt" || Math.abs(gate - 0.5) < 0.18;
        if ((dot.t > dot.leaves && clear) || dot.t > 0.94) {
          const side = dot.moved ? mix(dot.slide, dot.side * house.wide(dot.t) * 0.85, ease(span(dot.t, 0, 0.12))) : dot.side * house.wide(dot.t) * 0.85;
          Object.assign(dot, { phase: "in", r, start: r, deg, tilt, z: MID + side, to: MID + 0.8 * dot.side });
        }
      } else if (dot.phase === "in") {
        const go = far * (kind === "vgt" ? 2.1 - 0.9 * span(rpm, 1200, 5200) : 1.3) * rush;
        dot.r -= go * Math.sin(dot.tilt * RAD);
        dot.deg -= go * Math.cos(dot.tilt * RAD) / dot.r / RAD;
        if (dot.r < TIP) {
          const gap = 360 / BLADES, rides = (Math.floor((dot.deg + spin) / gap) + 0.5) * gap; // between two blades
          Object.assign(dot, { phase: "wheel", u: 0, across: (dot.to - 0) / 2, rides, off: dot.deg + spin - rides });
        }
      } else if (dot.phase === "wheel") {
        dot.u += far / 7;
        if (dot.u >= 1) { const [r0] = hub(1), [r1, z1] = shroud(1); Object.assign(dot, { phase: "out", r: mix(r0, r1, dot.across), deg: dot.rides - spin + bend(1), z: z1 }); }
      } else {
        dot.z += far * 1.1;
        dot.deg -= far * 1.5;
        if (dot.z > END + 1.5) { enter(dot); dot.fresh = true; return move(dot, 0, rpm, spin); }
      }
      place(dot, spin);
    };
    const advance = (by, spin, rpm) => {
      const far = Math.min(0.9, by * (0.06 + 0.17 * rpm / 6500));
      blown += far;
      dots.forEach((dot) => move(dot, far, rpm, spin));
    };
    // Starts with the pipes already full
    dots.forEach((dot, i) => { settle(dot); dot.waits = false; dot.x = -40 + 55 * scatter(i, 0.618); if (dot.x < 0) { dot.phase = "round"; dot.t = Math.min(0.9, -dot.x / 46); dot.leaves = Math.max(dot.leaves, dot.t); } place(dot, 0); });
    range(260, (i) => advance(2.5, i * 9, 2000));
    return { COUNT, advance, dot: (i) => (dots[i].p ? { p: dots[i].p, color: dots[i].color } : null) };
  };

  /* ---------- Compressor: the wheel and channel of the centrifugal supercharger, facing backwards ---------- */
  const facingBack = ({ fill, lines }, z) => {
    const out = [];
    for (let i = 0; i < fill.length; i += 18) for (const k of [0, 2, 1]) { // turned round, so the outside stays the outside
      const [x, y, w, nx, ny, nz] = fill.slice(i + k * 6, i + k * 6 + 6);
      out.push(x, y, z - w, nx, ny, -nz);
    }
    return { fill: out, lines: lines.map((v, i) => (i % 3 === 2 ? z - v : v)) };
  };
  const compressor = (z) => {
    const { q, r } = channel(1);
    const part = (shape) => facingBack(shape, z);
    return {
      parts: [
        { name: "Compressor wheel", color: SKINS.alloy, shape: part(wheelShape()), turn: (t) => -t },
        { name: "Back plate", color: SKINS.inside, shape: part(lathe("z", [[0, -2.4], [8.4, -2.4], [8.4, -1.8], [0, -1.8]], 48)) },
        { name: "Air inlet", color: SKINS.metal, shape: part(lathe("z", [[4.95, 9.4], [5.7, 9.4], [5.7, 10], [4.95, 10]], 48, true)) },
        { name: "Air outlet", color: SKINS.metal, shape: part(move(lathe("x", [[q + 0.05, SNAIL.pipe - 0.6], [q + 0.8, SNAIL.pipe - 0.6], [q + 0.8, SNAIL.pipe], [q + 0.05, SNAIL.pipe]], 40, true), 0, r, 0)) },
      ],
      shell: { name: "Compressor housing", shape: part(join(snailShape(), lathe("z", [[8.3, 0.7], [7.3, 0.55], ...range(10, (i) => { const [a, w] = cover(1 - i / 9); return [a + 0.3, w + 0.25]; }), [4.9, 4.6], [4.9, 9.4]], 48))) },
      points: [...range(16, (i) => { const c = channel(i / 16); return [...polar(c.r + c.q, SNAIL.from - SNAIL.round * i / 16), z]; }), [SNAIL.pipe, r + q + 1, z], [SNAIL.pipe, r, z - q - 1], [0, 5.7, z - 10], [0, -5.7, z - 10], [5.7, 0, z - 10], [-5.7, 0, z - 10]],
    };
  };

  /* ---------- Between the wheels ---------- */
  const helps = (rpm) => rpm < 2700; // the motor only pushes while there is too little exhaust
  const middle = (kind, back, front) => {
    const long = front - back, half = (front + back) / 2, electric = kind === "electric", waist = electric ? 5 : 2.9;
    const ring = (z) => pipe("z", 0.85, 1.7, z - 0.55, z + 0.55, 28);
    const parts = [
      { name: "Shaft", color: SKINS.alloy, shape: rod("z", 0.8, back, front), turn: (t) => -t },
      { name: "Bearing", color: SKINS.dark, shape: ring(back + 1.2) },
      { name: "Bearing", color: SKINS.dark, shape: ring(front - 1.2) },
    ];
    if (electric) {
      const coil = join(range(6, (i) => { const a = i * 60; return extrude("z", [...Solid.arc(0, 0, 4.3, a - 22, a + 22, 8), ...Solid.arc(0, 0, 2.7, a + 22, a - 22, 8)], half - 2.1, half + 2.1); }));
      parts.push(
        { name: "Motor coils", color: "#b8743a", tint: (rpm) => (helps(rpm) ? "#ffcb52" : "#b8743a"), shape: coil },
        { name: "Motor magnet", color: SKINS.shade, shape: extrude("z", range(6, (i) => polar(2.3, i * 60)), half - 2, half + 2), turn: (t) => -t },
        { name: "Power plug", color: SKINS.dark, shape: box(-1.4, 1.4, waist - 0.2, waist + 2.2, half - 1.1, half + 1.1, 0.4) },
      );
    } else parts.push({ name: "Oil inlet", color: SKINS.metal, shape: move(pipe("y", 0.5, 1, waist - 0.3, waist + 1.9, 20), 0, 0, half) });
    const edge = Math.min(1.1, long / 6);
    const shell = { name: electric ? "Motor housing" : "Bearing housing", shape: lathe("z", [[5.6, back], [5.6, back + edge], [waist, back + edge * 1.8], [waist, front - edge * 1.8], [5.6, front - edge], [5.6, front]], 40) };
    return { parts, shell };
  };

  /* ---------- The five models ---------- */
  const turbo = (kind) => () => {
    const house = kind === "vgt" ? VANED : kind === "twin" || kind === "switched" ? SPLIT : PLAIN;
    const front = kind === "electric" ? 6.4 : 4.8, rear = kind === "electric" ? -7.4 : -5.8;
    const at = (shape) => move(shape, 0, 0, front), gas = exhaust(kind, house, front), cold = compressor(rear), core = middle(kind, rear + 2.4, front - 0.5);
    const { high, wide } = house, far = middleOf(house, 0), size = high(0);
    const edge = (d) => range(24, (i) => { const [c, s] = polar(1, i * 15), round = (v) => Math.sign(v) * Math.abs(v) ** (2 / house.square); return [MID + front + (wide(0) + d) * round(s), -far + (size + d) * round(c)]; });
    const bits = range(150, (i) => ({ u: scatter(i, 0.7549), v: scatter(i, 0.5698), w: scatter(i, 0.4142), starts: scatter(i, 0.618) * 1080 }));
    const parts = [
      { name: "Turbine wheel", color: HOT.wheel, shape: at(turbineWheel), turn: (t) => -t },
      { name: "Heat shield", color: HOT.inside, shape: at(lathe("z", [[0, -0.75], [house.mouth + 0.6, -0.75], [house.mouth + 0.6, -0.4], [0, -0.4]], 48)) },
      { name: "Exhaust inlet", color: HOT.metal, shape: extrude("x", edge(0.9), PIPE - 0.7, PIPE, [edge(0.05)]) },
      { name: "Exhaust outlet", color: HOT.metal, shape: at(lathe("z", [[4.5, END - 0.6], [5.4, END - 0.6], [5.4, END], [4.5, END]], 48, true)) },
      ...core.parts, ...cold.parts,
    ];
    if (house === SPLIT) parts.push({ name: "Dividing wall", color: "#e8b59a", alpha: 0.5, shape: move(wall(kind === "switched" && [GATE.at, GATE.at + GATE.long]), 0, 0, front) });
    if (kind === "switched") parts.push({ name: "Scroll gate", color: "#f2ae1c", at: [GATE.at, -far, front + MID], axis: [0, 1, 0], turn: (t, rpm) => shutBy(rpm),
      shape: join(box(0, GATE.long, -size * 0.94, size * 0.94, -0.12, 0.12), rod("y", 0.3, -size - 0.7, size + 0.7, 16)) });
    if (kind === "vgt") {
      const blade = extrude("z", [[-1.6, 0], [-0.7, 0.24], [0.3, 0.3], [1.2, 0.2], [1.6, 0], [1.2, -0.14], [0, -0.16]], 0.1, 1.95);
      range(VANES, (i) => i * 360 / VANES).forEach((a) => parts.push({ name: "Vane", color: "#f2ae1c", shape: blade, at: [...polar(RING, a), front], turn: (t, rpm) => a - 90 - lean(rpm) }));
      parts.push({ name: "Vane ring", color: HOT.metal, shape: at(pipe("z", TIP + 0.4, 8.2, -0.38, 0, 48)) });
    }
    return {
      look: { yaw: kind === "electric" ? 1.05 : 0.72, pitch: 0.24 }, turns: 1080, parts, dot: 0.29,
      shells: [core.shell, cold.shell, { name: "Turbine housing", inside: HOT.inside, glass: HOT.glass, shape: at(join(channelShape(house), nose(house.mouth))) }],
      points: [...cold.points, ...range(16, (i) => [...polar(middleOf(house, i / 16) + high(i / 16), FROM - ROUND * i / 16), front + MID]), ...[1, -1].flatMap((s) => [1, -1].map((k) => [PIPE, -far + k * (size + 0.9), front + MID + s * (wide(0) + 0.9)])), [0, 5.4, front + END], [0, -5.4, front + END], [5.4, 0, front + END], [-5.4, 0, front + END]],
      count: gas.COUNT + bits.length,
      advance: gas.advance,
      air: (i, spin) => {
        if (i < gas.COUNT) return gas.dot(i);
        const air = windAir(spin, bits[i - gas.COUNT]);
        return air && { p: [air.p[0], air.p[1], rear - air.p[2]], color: AIR };
      },
    };
  };
  return Object.fromEntries(["fixed", "twin", "vgt", "switched", "electric"].map((kind) => [kind, turbo(kind)]));
})());
