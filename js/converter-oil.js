// The oil in the torque converter on transmission.html, simulated. Three things follow from one list of vane angles (WHEELS):
// - flow(): how fast the oil goes round. The pump puts energy into it, the turbine takes some out, and the rest is lost
//   where the oil hits the vanes and rubs along them. The turning force and the speed of the free stator follow from that.
// - Ring(): bits of oil carried along by that flow through the 3D model, each drawn as a dot.
// - Sheet(): the same for the vanes rolled out flat.
// - Side(): the same for the section seen from the side, where only the way round the ring shows.
// Inside a wheel the oil follows its vanes and turns with it. Between two wheels it keeps its swirl, until it meets the next vanes.
// Places in the ring: psi goes round its section the way the oil flows (0 at the outside, 180 at the inside), rho is how far
// from the middle of the section, alpha is round the shaft. Lengths are cm, speeds cm or degrees a second as drawn.
const ConverterOil = (() => {
  const { RAD, clamp, ease, mix, range, polar } = GearKit;
  const RING = { R: 8.4, flat: 0.82, shell: 4.1, core: 1.6 }, MID = (RING.shell + RING.core) / 2, DEEP = RING.shell - RING.core;
  // lean: how much the vanes lean where the oil enters and leaves, sideways per length. + is the way the wheels turn.
  const WHEELS = [
    { from: 222, to: 353, count: 26, lean: [-0.8, 0.2] },   // pump
    { from: 367, to: 498, count: 24, lean: [0.4, -1.8] },   // turbine: throws the oil out backwards
    { from: 506, to: 574, count: 15, lean: [-1, 0.8] },     // stator: turns it forwards again
  ];
  // Outlines of the parts round the ring, as [distance from the shaft, place along it]. The 3D model and the flat section share them.
  const SECTION = {
    cover: [[13.2, -0.6], [13.2, 6.2], [11.9, 7.4], [0.01, 7.4], [0.01, 6.9], [11.7, 6.9], [12.8, 5.9], [12.8, -0.6]],
    pump: [[2.5, -7.6], [2.9, -7.6], [2.9, -3], [5, -2.4], [5, -2.05], [2.5, -2.6]],
    turbine: [[1.35, 1.8], [2.3, 1.8], [2.3, 2.4], [5.3, 2.35], [5.3, 2.7], [2.3, 3], [2.3, 6.35], [1.35, 6.35]], // the lock-up plate slides on its long hub
    stator: [[3.6, -1.7], [4.4, -1.7], [4.4, 1.7], [3.6, 1.7]],
    tube: [[1.6, -11], [2.15, -11], [2.15, -1.6], [2.7, -1.6], [2.7, 1.6], [1.6, 1.6]],
    shaft: [[0.5, -11], [1.33, -11], [1.33, 6], [0.5, 6]], // hollow: oil for the lock-up clutch runs through it
    plate: [[2.35, 5], [2.75, 5], [2.75, 5.85], [11.2, 5.85], [11.2, 5.1], [11.5, 5.1], [11.5, 6.2], [2.35, 6.2]],
    flexplate: [[1.7, 8.3], [13.4, 8.3], [13.4, 8.5], [1.7, 8.5]],
    lining: [[9.4, 6.23], [11.3, 6.23], [11.3, 6.45], [9.4, 6.45]],
  };
  // The flexplate: six arms between its middle and its rim (half their width in degrees), the ring gear for the starter motor
  // round it, and two rings of bolts: to the lugs of the cover, and to the flange of the engine shaft. [from, to] are distances along the shaft.
  const FLEX = { arms: 6, half: 13, middle: 6, rim: 9, teeth: 100, gear: 14, gearAt: [8, 8.9], lug: { r: 10.4, wide: 0.75, at: [7.35, 8.26] }, bolt: { wide: 0.5, at: [8.54, 9] }, crank: { r: 3, wide: 0.45, at: [9.24, 9.7] }, flange: { r: 3.7, at: [8.54, 9.2] } };
  // The lock-up clutch. gap: how far the plate moves, drawn a few times larger than it is. The springs stand between tabs of the
  // plate (drive, two beside each other) and tabs of the turbine (driven, in between), which can pass each other. tab: half the width of a tab, in degrees.
  const LOCK = { gap: 0.4, LINING: [9.4, 11.3], SPRING: { count: 8, r: 9.8, z: 4.9, coil: 0.72, tab: 3.5, drive: [[8.95, 9.35], [10.25, 10.65]], driven: [9.45, 10.15] } };
  const RUB = 0.25; // the share of its energy that the oil loses by rubbing along the vanes
  const radius = (psi, rho = MID) => RING.R + rho * Math.cos(psi * RAD);
  const metric = (psi, rho) => rho * RAD * Math.hypot(Math.sin(psi * RAD), RING.flat * Math.cos(psi * RAD)); // cm for one degree of psi
  WHEELS.forEach((w) => { // how far the vanes have turned round the shaft, at 40 places along them
    let turn = 0;
    w.bend = [0];
    for (let i = 0; i < 40; i++) { const u = (i + 0.5) / 40, psi = mix(w.from, w.to, u); turn += mix(...w.lean, u) * metric(psi, MID) * (w.to - w.from) / 40 / radius(psi) / RAD; w.bend.push(turn); }
  });
  const bend = (w, u) => { const at = clamp(u) * 40, i = Math.min(39, Math.floor(at)); return mix(w.bend[i], w.bend[i + 1], at - i); };

  /* ---------- How fast the oil goes round ---------- */
  // q is the flow: the speed of the oil round the section, times the radius there. pump and turbine are in degrees a second.
  const ends = WHEELS.map((w) => [radius(w.from), radius(w.to)]);
  const LONG = range(360, (psi) => metric(psi, MID) / radius(psi)).reduce((a, b) => a + b);
  const flow = (q, pump, turbine) => {
    const P = pump * RAD, T = turbine * RAD, [[, p], [, t], [, s]] = ends;
    const afterPump = P * p * p + q * WHEELS[0].lean[1], afterTurbine = T * t * t + q * WHEELS[1].lean[1], bent = q * WHEELS[2].lean[1]; // the swirl, times the radius
    const free = afterTurbine > bent, spin = free ? (afterTurbine - bent) / (s * s) : 0, afterStator = free ? afterTurbine : bent; // the stator can't be pushed backwards
    const lost = [[afterStator, P], [afterPump, T], [afterTurbine, spin]].reduce((sum, [swirl, turn], i) => {
      const [a, b] = ends[i], [x, y] = WHEELS[i].lean, hit = swirl / a - (turn * a + q / a * x);
      return sum + hit * hit / 2 + RUB * ((q / a) ** 2 * (1 + x * x) + (q / b) ** 2 * (1 + y * y)) / 4;
    }, 0);
    const taken = afterPump - afterStator, given = afterPump - afterTurbine;
    return { stator: spin / RAD, more: taken > 1 && turbine < 0.98 * pump ? clamp(given / taken, 1, 3) : 1, gain: P * taken - T * given - lost };
  };
  const speedUp = (q, pump, turbine, dt) => { // the oil is heavy, so the flow takes a moment to change
    for (let left = dt; left > 1e-9; left -= 0.02) q = Math.max(0, q + flow(q, pump, turbine).gain / LONG * Math.min(left, 0.02));
    return q;
  };

  /* ---------- Bits of oil ---------- */
  const spread = (n, step) => (n * step) % 1; // a different step for each direction, or the bits stand in rows
  const squeeze = (f, u) => 0.5 + (f - 0.5) * (1 - 0.3 * ease(clamp(Math.min(u, 1 - u) / 0.15))); // keeps clear of the vanes themselves
  const TONES = ["#7d1c3a", "#c92f52", "#ff4f6d", "#ffb9c2"], BANDS = [0.5, 0.75, 1.05]; // from slow to fast, against the rim of the pump
  const toneOf = (v, rim) => { const n = BANDS.findIndex((b) => v < b * Math.max(rim, 0.5)); return n < 0 ? 3 : n; };

  const Ring = (count = 260) => {
    const bits = range(count, (n) => ({ psi: 222 + 360 * spread(n, 0.618034), rho: Math.sqrt(mix((RING.core + 0.3) ** 2, (RING.shell - 0.35) ** 2, spread(n, 0.754878))), alpha: 360 * spread(n, 0.569840), wheel: -2 }));
    const wheelAt = (psi) => WHEELS.findIndex((w) => psi >= w.from && psi < w.to);
    const move = (q, turned, speeds, dt) => {
      const rim = speeds[0] * RAD * ends[0][1];
      for (const bit of bits) {
        const r = radius(bit.psi, bit.rho), along = q / r;
        bit.psi += along * dt / metric(bit.psi, bit.rho);
        let now = wheelAt(bit.psi), swirl;
        if (bit.psi >= 582) { bit.psi -= 360; now = wheelAt(bit.psi); }
        if (now >= 0) {
          const w = WHEELS[now], u = (bit.psi - w.from) / (w.to - w.from), pitch = 360 / w.count;
          if (now !== bit.wheel) { const c = (bit.alpha - turned[now] - bend(w, bit.wheel === -2 ? u : 0)) / pitch; bit.cell = Math.floor(c); bit.part = c - bit.cell; }
          bit.alpha = turned[now] + bend(w, u) + pitch * (bit.cell + squeeze(bit.part, u));
          swirl = speeds[now] * RAD * r + along * mix(...w.lean, u) * MID / bit.rho;
        } else { // the oil already bends a little towards the vanes it is about to meet
          const last = bit.psi < 367 ? 0 : bit.psi < 506 ? 1 : 2, next = (last + 1) % 3, a = WHEELS[last].to, b = next ? WHEELS[next].from : 582;
          const out = speeds[last] * RAD * radius(a, bit.rho) ** 2 + q * WHEELS[last].lean[1], into = speeds[next] * RAD * radius(b, bit.rho) ** 2 + q * WHEELS[next].lean[0];
          swirl = mix(out, into, ease(clamp((bit.psi - a) / (b - a)))) / r;
          bit.alpha += swirl / r / RAD * dt;
        }
        bit.wheel = now;
        const far = radius(bit.psi, bit.rho);
        bit.spot = [...polar(far, bit.alpha), bit.rho * Math.sin(bit.psi * RAD) * RING.flat];
        bit.tone = toneOf(Math.hypot(swirl, along), rim);
      }
    };
    // turned and speeds are those of pump, turbine and stator
    const step = (q, turned, speeds, dt) => {
      const n = Math.max(1, Math.ceil(dt / 0.034));
      for (let i = 1; i <= n; i++) move(q, turned.map((a, k) => a - speeds[k] * dt * (1 - i / n)), speeds, dt / n);
    };
    return { bits, step };
  };

  /* ---------- Rolled out flat ---------- */
  // x runs along the way of the oil, up is the way the wheels turn. The picture repeats every HIGH, so a bit that leaves it comes back.
  const FLAT = { W: 600, HIGH: 200, PITCH: 50, edges: [[70, 240], [280, 450], [490, 580]], scale: 15 }; // scale: px a second for 1 cm a second
  const rise = (w, u) => { const [a, b] = WHEELS[w].lean, [from, to] = FLAT.edges[w]; return (to - from) * (a * u + (b - a) * u * u / 2); };
  const Sheet = (count = 80) => {
    const { W, HIGH, PITCH, edges, scale } = FLAT, bits = range(count, (n) => ({ x: W * spread(n, 0.618034), up: HIGH * spread(n, 0.754878), wheel: -2 })), turned = [0, 0, 0];
    const move = (q, speeds, dt) => {
      const along = q / RING.R, rims = speeds.map((w) => w * RAD * RING.R);
      rims.forEach((v, i) => { turned[i] += v * scale * dt; });
      for (const bit of bits) {
        bit.x += along * scale * dt;
        if (bit.x >= W) { bit.x -= W; bit.up = ((bit.up % HIGH) + HIGH) % HIGH; }
        const now = edges.findIndex(([a, b]) => bit.x >= a && bit.x < b);
        let swirl;
        if (now >= 0) {
          const [a, b] = edges[now], u = (bit.x - a) / (b - a);
          if (now !== bit.wheel) { const c = (bit.up - turned[now] - rise(now, bit.wheel === -2 ? u : 0)) / PITCH; bit.cell = Math.floor(c); bit.part = c - bit.cell; }
          bit.up = turned[now] + rise(now, u) + PITCH * (bit.cell + squeeze(bit.part, u));
          swirl = rims[now] + along * mix(...WHEELS[now].lean, u);
        } else {
          const next = bit.x < edges[0][0] || bit.x >= edges[2][1] ? 0 : bit.x < edges[1][0] ? 1 : 2, last = (next + 2) % 3, a = edges[last][1], gap = (edges[next][0] - a + W) % W;
          swirl = mix(rims[last] + along * WHEELS[last].lean[1], rims[next] + along * WHEELS[next].lean[0], ease(((bit.x - a + W) % W) / gap));
          bit.up += swirl * scale * dt;
        }
        bit.wheel = now;
        bit.tone = toneOf(Math.hypot(swirl, along), rims[0]);
      }
    };
    const step = (q, speeds, dt) => { const n = Math.ceil(dt / 0.034); for (let i = 0; i < n; i++) move(q, speeds, dt / n); };
    return { bits, turned, step };
  };

  /* ---------- Seen from the side ---------- */
  const place = (psi, rho) => [radius(psi, rho), rho * Math.sin(psi * RAD) * RING.flat];
  // The upper half cut through, as paths for an SVG. CM: px for one cm, LEFT: the place along the shaft at the left edge, H: the height of the shaft's middle.
  const outline = (CM, LEFT, H) => {
    const { shell, core } = RING, { SPRING } = LOCK;
    const point = ([r, z]) => `${((LEFT - z) * CM).toFixed(1)} ${(H - r * CM).toFixed(1)}`, line = (points) => `M${points.map(point).join("L")}`, closed = (points) => line(points) + "Z";
    const arc = (from, to, rho) => range(33, (i) => place(mix(from, to, i / 32), rho));
    const wall = (from, to, inner, outer) => closed([...arc(from, to, outer), ...arc(to, from, inner)]), bar = (r1, r2, z1, z2) => closed([[r1, z1], [r2, z1], [r2, z2], [r1, z2]]);
    const across = ({ r, wide, at }) => bar(r - wide, r + wide, ...at);
    const coil = (q, turn) => range(24, (i) => { const [x, y] = polar(q, turn * i * 15); return [SPRING.r + x, SPRING.z + y]; });
    return {
      point, line, closed, bar,
      parts: {
        "Engine shaft": [bar(0, FLEX.flange.r, ...FLEX.flange.at) , bar(0, 2.4, 9.2, 14)], "Cover": [closed(SECTION.cover), across(FLEX.lug)], "Flexplate": [closed(SECTION.flexplate)], "Starter ring gear": [bar(13.42, FLEX.gear + 0.25, ...FLEX.gearAt)],
        "Bolts": [across({ ...FLEX.bolt, r: FLEX.lug.r }), across(FLEX.crank)], "Gearbox input shaft": [closed(SECTION.shaft)], "Fixed tube": [closed(SECTION.tube)], "One-way clutch": [bar(2.76, 3.54, -1.4, 1.4)],
        "Pump": [wall(356, 218, shell, shell + 0.3), wall(350, 222, core - 0.18, core), closed(SECTION.pump)],
        "Turbine": [wall(142, 6, shell - 0.05, shell + 0.23), wall(138, 10, core - 0.18, core), closed(SECTION.turbine)],
        "Stator": [closed(SECTION.stator), wall(150, 210, core - 0.18, core)],
        "Lock-up plate": [closed(SECTION.plate)], "Friction ring": [closed(SECTION.lining)],
        "Damper spring": [closed(coil(SPRING.coil + 0.13, 1)) + closed(coil(SPRING.coil - 0.13, -1))],
      },
      rooms: { "Pump": wall(353, 222, core, shell), "Turbine": wall(138, 7, core, shell), "Stator": closed([...arc(146, 214, core), [4.4, -1.7], [4.4, 1.7]]) },
      inside: closed([[2.15, 6.9], [11.7, 6.9], [12.8, 5.9], [12.8, 0], ...arc(356, 218, shell + 0.1), [2.9, -2.6], [2.15, -2.6]]), // all the room inside the closed shell
    };
  };
  // Every bit stays in its own lane round the core. part is how much of its round is done, measured in time, so the bits
  // never gather in lumps. They are slower at the outside, where the ring is longer and has more room for the oil.
  const Side = (count = 45, arrows = 4) => {
    const lane = (rho) => { // the time to each degree of the round, for a flow of 1
      const times = [0];
      for (let i = 0; i < 360; i++) times.push(times[i] + metric(i + 0.5, rho) * radius(i + 0.5, rho));
      return times;
    };
    const at = ({ times, part }) => { // which degree the bit has come to
      const t = part * times[360];
      let low = 0, high = 360;
      while (high - low > 1) { const m = (low + high) >> 1; if (times[m] <= t) low = m; else high = m; }
      return low + (t - times[low]) / (times[high] - times[low]);
    };
    const make = (rho, part) => { const bit = { rho, part, times: lane(rho) }; bit.psi = at(bit); return bit; };
    const bits = range(count, (n) => make(Math.sqrt(mix((RING.core + 0.35) ** 2, (RING.shell - 0.35) ** 2, spread(n, 0.754878))), spread(n, 0.618034)));
    const heads = range(arrows, (n) => make(MID, n / arrows));
    const step = (q, dt) => { for (const bit of [...bits, ...heads]) { bit.part = (bit.part + q * dt / bit.times[360]) % 1; bit.psi = at(bit); } };
    return { bits, heads, step, place };
  };

  return { RING, WHEELS, SECTION, LOCK, FLEX, FLAT, outline, TONES, bend, rise, flow, speedUp, Ring, Sheet, Side };
})();
