// The lock-up clutch of the torque converter on transmission.html, as two flat drawings that play the same steps:
// - from the side: the upper half, cut through, with the oil in front of the plate and behind it. The brighter the oil, the higher its pressure.
// - from the gearbox: the plate with its damper springs. The turbine is taken away, except for its hub and the tabs that the springs push on.
// The outlines come from ConverterOil.outline, so they are the same as in "The way of the oil" and on the 3D model.
// The state: front and behind are the oil pressures in bar, x is how far the plate has moved (1 touches the cover), flow is the
// way of the oil (1 comes in at the front, -1 comes in from behind), pulse is how strongly the engine jerks.
const LockupDrawing = (() => {
  const { range, clamp, span, mix, RAD } = GearKit, { LOCK, SECTION } = ConverterOil, { SPRING, LINING } = LOCK;
  /* ---------- What the clutch can pass on, worked out from the drawing's own sizes ---------- */
  const RUBBING = 0.12, STIFF = 25, ENGINE = 150;  // friction of the ring in oil, N·m to twist the springs by one degree, and the turning force of the engine
  const PLATE = Math.max(...SECTION.plate.map(([r]) => r)), HUB = Math.min(...SECTION.plate.map(([r]) => r)), AREA = Math.PI * (PLATE ** 2 - HUB ** 2); // cm²
  const holds = (S) => Math.max(0, S.behind - S.front) * 10 * AREA * RUBBING * (LINING[0] + LINING[1]) / 200 * span(S.x, 0.97, 1); // 1 bar pushes with 10 N on each cm²
  const engine = (S) => ENGINE * (1 + 0.3 * S.pulse * Math.sin(2 * S.aP * RAD)); // four cylinders push twice in one turn
  const passed = (S) => Math.min(holds(S), engine(S));
  const twist = (S) => passed(S) / STIFF;

  const build = () => {
    const state = { wP: 60, wT: 51, aP: 0, aT: 0, front: 4.5, behind: 3, x: 0, flow: 1, way: 0, pulse: 0 };
    const loop = [
      { title: "Open", time: 4, to: () => ({ wP: 60, front: 4.5, behind: 3, x: 0, flow: 1, pulse: 0 }), text: "Oil comes in through the hollow gearbox shaft, in front of the plate. It keeps the plate off the cover, runs round its edge and into the converter. The plate turns with the turbine, slower than the cover." },
      { title: "The oil turns round", time: 4, to: () => ({ front: [0.2, 0, 0.35], flow: [-1, 0, 0.35], x: [1, 0.35, 1] }), text: "A valve in the gearbox sends the oil the other way. Now it comes in behind the plate, and the oil in front drains through the shaft. The higher pressure behind the plate pushes it towards the cover." },
      { title: "The ring grips", time: 4, to: () => ({ flow: [0, 0, 0.1], behind: [5, 0.1, 1], wP: [51, 0, 0.9] }), text: "The friction ring touches the cover and slips for a moment. The pressure rises slowly, so that the car doesn't jerk. The engine slows down until it is as fast as the turbine." },
      { title: "Locked", time: 7, to: () => ({ pulse: [1, 0, 0.2] }), text: "Cover, plate and turbine now turn as one. The engine still pushes in jerks, one for each cylinder that fires. The damper springs squash and stretch a little each time, so the gearbox hardly feels them." },
      { title: "Letting go", time: 4, to: () => ({ pulse: [0, 0, 0.1], front: [4.5, 0, 0.3], behind: [3, 0, 0.3], flow: [1, 0, 0.3], x: [0, 0.25, 0.7], wP: [60, 0.35, 1] }), text: "The valve sends the oil to the front again, and the plate comes off the cover. The oil in the converter carries the force once more, and the engine turns a little faster than the turbine." },
    ];
    const run = (S, dt) => { S.way += S.flow * dt * 3; };
    const says = (S) => ({ front: S.front, behind: S.behind, holds: holds(S), pump: S.wP * 30, turbine: S.wT * 30 });
    return { state, loop, run, draw, says, angles: ["P", "T"], tie: () => {}, pose: () => {} };
  };

  const LOW = [51, 49, 64], HIGH = [176, 38, 78], tint = (bar) => `rgb(${LOW.map((v, i) => Math.round(mix(v, HIGH[i], clamp(bar / 5)))).join(" ")})`;
  // The two ways of the oil, as [distance from the shaft, place along it]: round the front of the plate, and between the shaft and the fixed tube
  const ways = (x) => {
    const gap = LOCK.gap * x, middle = (6.2 + gap + 6.9) / 2, narrow = (6.45 + gap + 6.9) / 2;
    return [
      [[0.25, -7], [0.25, 6.5], [0.7, 6.65], [2.3, 6.62], [3.2, middle], [9.2, middle], [9.5, narrow], [11.2, narrow], [11.8, 6.3], [12.15, 5.6], [12.2, 3.5], [12.35, 2], [12.72, 0.6], [12.3, 0]],
      [[5.4, 1.95], [3.2, 2.05], [2.55, 1.72], [1.47, 1.7], [1.47, -7]],
    ];
  };
  const EVERY = 1.3; // cm from one dot to the next
  const along = (line, way) => { // dots at equal distances along a line
    const dots = [];
    let at = ((way % EVERY) + EVERY) % EVERY;
    line.slice(1).forEach((b, i) => {
      const a = line[i], long = Math.hypot(b[0] - a[0], b[1] - a[1]);
      for (; at < long; at += EVERY) dots.push([mix(a[0], b[0], at / long), mix(a[1], b[1], at / long)]);
      at -= long;
    });
    return dots;
  };

  const draw = (svg) => {
    const make = (tag, attrs, into) => { const el = document.createElementNS("http://www.w3.org/2000/svg", tag); for (const k in attrs) el.setAttribute(k, attrs[k]); into.append(el); return el; };
    const groups = [], named = (into, name, kind) => { const g = make("g", { class: kind, "data-tag": name, role: "img", "aria-label": name }, into); groups.push(g); return g; };
    const path = (into, d = "", cls = "") => make("path", { d, class: cls }, into);

    /* ---------- From the side ---------- */
    const CM = 42, LEFT = 10.5, H = 616, { point, closed, bar, parts, rooms, inside } = ConverterOil.outline(CM, LEFT, H);
    svg.setAttribute("viewBox", `0 0 651 ${H}`);
    const behind = path(named(svg, "Oil behind", "lock-oil"), inside + bar(1.33, 1.6, -12, 1.8));
    const front = path(named(svg, "Oil in front", "lock-oil"));
    const dots = path(svg, "", "lock-dots");
    const add = (name, kind) => { const g = named(svg, name, kind); parts[name].forEach((d) => path(g, d)); return g; };
    ["Engine shaft", "Flexplate", "Starter ring gear", "Bolts", "Cover", "Gearbox input shaft", "Fixed tube", "One-way clutch"].forEach((name) => add(name, "round-rest"));
    add("Pump", "lock-pump"); add("Turbine", "lock-turbine"); path(add("Stator", "lock-stator"), rooms.Stator, "lock-vane");
    const moved = [add("Damper spring", "lock-spring"), add("Lock-up plate", "lock-plate"), add("Friction ring", "lock-lining")].slice(1);

    /* ---------- From the gearbox: turning right, as the 3D model does from there ---------- */
    const face = svg.closest(".has-parts").querySelector("[data-face]"), K = 21, spot = (r, deg) => [r * K * Math.sin(deg * RAD), -r * K * Math.cos(deg * RAD)];
    const at = (p) => p.map((v) => v.toFixed(1)).join(" "), disc = (r) => `M${-r * K} 0a${r * K} ${r * K} 0 1 0 ${2 * r * K} 0a${r * K} ${r * K} 0 1 0 ${-2 * r * K} 0Z`;
    const tab = (inner, outer, deg) => `M${[...range(5, (i) => spot(outer, deg + SPRING.tab * (i / 2 - 1))), ...range(5, (i) => spot(inner, deg - SPRING.tab * (i / 2 - 1)))].map(at).join("L")}Z`;
    face.setAttribute("viewBox", "-308 -308 616 616");
    const ring = (name, kind, shapes) => { const g = named(face, name, kind); shapes.forEach((d) => make("path", { d, "fill-rule": "evenodd" }, g)); return g; };
    const every = range(SPRING.count, (i) => i * 360 / SPRING.count);
    const starter = ring("Starter ring gear", "lock-starter", [`M${GearKit.toothed(ConverterOil.FLEX.teeth, ConverterOil.FLEX.gear * K).map(at).join("L")}Z${disc(13.4)}`]);
    const cover = ring("Cover", "round-rest", [disc(13.2) + disc(11.7)]);
    range(6, (i) => { const half = i ? 3 : 8, edge = (r, way) => range(7, (k) => spot(r, i * 60 + way * half * (k / 3 - 1))); make("path", { d: `M${[...edge(13, 1), ...edge(11.9, -1)].map(at).join("L")}Z`, class: "lock-mark" }, cover); }); // painted stripes, as on the 3D model
    const plate = ring("Lock-up plate", "lock-plate", [disc(11.5) + disc(2.35)]);
    every.forEach((deg) => SPRING.drive.forEach(([a, b]) => make("path", { d: tab(a, b, deg), class: "lock-tab" }, plate)));
    const coils = path(named(face, "Damper spring", "lock-coil"));
    const turbine = ring("Turbine", "lock-turbine", [disc(2.3) + disc(1.4), ...every.map((deg) => tab(...SPRING.driven, deg))]);
    const shaft = ring("Gearbox input shaft", "round-rest", [disc(1.33) + disc(0.5)]);
    explainDrawing(svg.closest(".has-parts"), [svg, face], groups, RIG_PARTS.lockup);

    let S = null;
    const paint = () => {
      if (!S) return;
      const { x } = S, z = 6.2 + LOCK.gap * x, by = twist(S), grips = passed(S) > 20;
      behind.style.fill = tint(S.behind);
      front.style.fill = tint(S.front);
      front.setAttribute("d", closed([[0, 6.9], [11.3, 6.9], [11.3, z], [2.3, z], [2.3, 6.35], [0.5, 6.35], [0.5, -12], [0, -12]]));
      dots.setAttribute("d", ways(x).flatMap((line) => along(line, S.way)).filter(([r, z]) => x < 0.9 || z < 6.5 || r < LINING[0] || r > LINING[1]).map( // no oil gets under the closed ring
        (p) => `M${point(p)}h0`).join(""));
      moved.forEach((g) => g.setAttribute("transform", `translate(${(-LOCK.gap * CM * x).toFixed(2)} 0)`));
      for (const g of [cover, starter]) g.setAttribute("transform", `rotate(${(S.aP % 360).toFixed(2)})`);
      plate.setAttribute("transform", `rotate(${((S.aT + by) % 360).toFixed(2)})`);
      for (const g of [turbine, shaft]) g.setAttribute("transform", `rotate(${(S.aT % 360).toFixed(2)})`);
      coils.setAttribute("d", every.map((deg) => { // from a tab of the plate to the next tab of the turbine
        const a = spot(SPRING.r, S.aT + deg + SPRING.tab + by), b = spot(SPRING.r, S.aT + deg + 360 / SPRING.count - SPRING.tab), long = Math.hypot(b[0] - a[0], b[1] - a[1]);
        const nx = -(b[1] - a[1]) / long * SPRING.coil * K, ny = (b[0] - a[0]) / long * SPRING.coil * K;
        return `M${range(17, (i) => { const side = i === 0 || i === 16 ? 0 : i % 2 ? 1 : -1; return at([mix(a[0], b[0], i / 16) + nx * side, mix(a[1], b[1], i / 16) + ny * side]); }).join("L")}`;
      }).join(""));
      groups.filter((g) => g.dataset.tag === "Lock-up plate").forEach((g) => g.classList.toggle("is-on", grips));
    };
    return { paint: (now) => { S = now ?? S; paint(); }, wake: () => {}, sleep: () => {} };
  };

  return { build, holds, passed, twist, ways, ENGINE };
})();
