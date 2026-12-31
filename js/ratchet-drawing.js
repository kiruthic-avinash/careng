// The shift ratchet of the sequential gearbox on transmission.html, as a flat drawing seen from the lever's end of the drum.
// The lever carries two pawls. Moving it away from the middle, one pawl pushes the drum round by one step. On the way back
// that pawl slips over the drum, and the fixed guide plate keeps the other one lifted, so nothing turns the drum back.
// js/transmission-drawings.js plays the steps, as for the 3D models. draw(svg) returns a view with paint().
// The state is L (the lever, in degrees, + is up a gear and turns to the left) and D (the drum). D follows from L while a pawl
// pushes. How far a pawl is lifted isn't drawn by hand either: pawl() turns it just far enough to clear the drum and the plate.
const RatchetDrawing = (() => {
  const { RAD, range, polar, span } = GearKit;
  const STEP = 40, PLAY = 2, SWING = STEP + PLAY; // one gear, the free way of the lever before a pawl touches, and its full way
  const REST = 20;                                // each pawl rests this far from the top
  const R = 150, DEEP = 16;                       // the drum and its notches
  const PLATE = { from: 28, full: 42, thick: 9 }; // the window of the guide plate ends in a ramp, in degrees from the top
  const DIP = { low: 80, high: 88, roller: 11 };  // the way of the roller's middle over the star wheel
  const FIRST = 3;                                // the gear at the start

  const build = () => {
    const state = { L: 0, D: 0, push: 0, base: 0 };
    const loop = [
      { title: "At rest", time: 3, set: { push: 0 }, to: () => ({}), text: "The lever stands in the middle. Both pawls lie in notches of the drum. The roller sits in a dip of the star wheel and holds the drum in 3rd gear." },
      { title: "Up a gear", time: 3, set: { push: 1, base: 0 }, to: () => ({ L: SWING }), text: "The lever moves away from the middle. One pawl pushes the drum round by one step, and 4th gear goes in. The other pawl slides up the ramp of the guide plate and out of its notch." },
      { title: "The lever comes back", time: 4, set: { push: 0, D: STEP }, to: () => ({ L: 0 }), text: "A spring brings the lever back. The first pawl has a sloping back, so it folds up and slips over the drum. The other one could pull the drum back, but the plate holds it up until the lever is in the middle." },
      { title: "The gear stays in", time: 3, set: { push: 0 }, to: () => ({}), text: "The lever is where it began, but the drum is one step further. Both pawls have dropped into the next notches, ready for either direction." },
      { title: "Down a gear", time: 3, set: { push: -1, base: STEP }, to: () => ({ L: -SWING }), text: "Now the lever moves to the other side of the middle, and the pawls swap jobs. The second one pushes the drum one step back to 3rd gear, and the plate lifts the first one." },
      { title: "Back again", time: 4, set: { push: 0, D: 0 }, to: () => ({ L: 0 }), text: "The lever comes back to the middle once more, and again the drum stays where it is." },
    ];
    const tie = (S) => { if (S.push) S.D = S.base + S.push * Math.max(0, S.push * S.L - PLAY); };
    return { state, loop, draw, angles: [], pose: () => {}, tie, says: (S) => ({ gear: String(FIRST + Math.round(S.D / STEP)), grip: S.push > 0 ? "Up pawl" : S.push < 0 ? "Down pawl" : "Nothing" }) };
  };

  /* ---------- The pawls ---------- */
  // Worked out for the up pawl, with u along the way it pushes and v outwards. The down pawl is its mirror image.
  // Its front is part of a circle round its pivot, so that it can swing out of the notch without catching.
  const PIVOT = [-77, 158], REACH = Math.hypot(7 - PIVOT[0], R - PIVOT[1]), front = (v) => PIVOT[0] + Math.sqrt(REACH ** 2 - (v - PIVOT[1]) ** 2);
  const FLOOR = R - DEEP + 1, line = (list, n = 8) => list.slice(1).flatMap((b, i) => range(n, (k) => [0, 1].map((c) => list[i][c] + (b[c] - list[i][c]) * k / n)));
  const under = [...line([[-60, 153], [-34, 156], [-10, 152.5], [-2, FLOOR], [front(FLOOR), FLOOR]]), [front(FLOOR), FLOOR]];
  const SHAPE = [...under, ...[140, 145, R, 156, 162].map((v) => [front(v), v]), [-4, 171], ...range(9, (i) => { const [a, b] = polar(11, 80 + i * 25); return [PIVOT[0] + a, PIVOT[1] + b]; })];
  const NOTCH = 12, wall = (v) => NOTCH - 7 + front(Math.min(R, v)); // half the width of a notch, at each depth
  const swing = ([u, v], by) => { const a = u - PIVOT[0], b = v - PIVOT[1], c = Math.cos(by), s = Math.sin(by); return [PIVOT[0] + a * c - b * s, PIVOT[1] + a * s + b * c]; };
  const near = (deg) => { const off = deg + REST; return off - STEP * Math.round(off / STEP); }; // from the middle of the nearest notch
  const plateAt = (deg) => { const a = Math.abs(((deg + 540) % 360) - 180); return a < PLATE.from ? 0 : R + 1 + PLATE.thick * span(a, PLATE.from, PLATE.full); };
  const hits = ([u, v], at, drum) => { // whether a point of the pawl is inside the drum or the plate
    const r = Math.hypot(u, v), a = at + Math.atan2(u, v) / RAD;
    if (r < plateAt(a) - 0.05) return true;
    const off = near(a - drum) * RAD, across = r * Math.sin(off), out = r * Math.cos(off);
    return r < R - 0.05 && !(out > R - DEEP && Math.abs(across) < wall(out) + 0.05);
  };
  // side: 1 for the up pawl, -1 for the down pawl. by: how far it is lifted. room: how far its front is from the notch wall
  // it pushes on, or null while its tip is above the drum.
  const pawl = (side, L, D) => {
    const at = side * L - REST, drum = side * D, free = (by) => !under.some((p) => hits(swing(p, by), at, drum));
    let by = 0;
    if (!free(0)) { let low = 0, high = 0.7; for (let i = 0; i < 16; i++) { by = (low + high) / 2; if (free(by)) high = by; else low = by; } by = high; }
    const tip = swing([front(FLOOR), FLOOR], by), r = Math.hypot(...tip), off = near(at + Math.atan2(...tip) / RAD - drum) * RAD;
    return { by, at, room: r < R - 0.5 ? wall(r * Math.cos(off)) - r * Math.sin(off) : null };
  };

  /* ---------- Shapes ---------- */
  const n1 = (v) => v.toFixed(1), closed = (points) => `M${points.map((p) => p.map(n1).join(" ")).join("L")}Z`;
  const up = (r, deg) => [-r * Math.sin(deg * RAD), -r * Math.cos(deg * RAD)]; // an angle from the top, + to the left
  const disc = (r, x = 0, y = 0) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
  const arc = (r, from, to, n = 60) => range(n + 1, (i) => up(r, from + (to - from) * i / n));
  const drumShape = () => closed(range(360 / STEP, (i) => {
    const deg = REST + i * STEP, half = Math.asin(NOTCH / R) / RAD, base = NOTCH - 7 + front(R - DEEP), c = Math.cos(deg * RAD), s = Math.sin(deg * RAD);
    const floor = [-base, base].map((u) => [-(u * c + (R - DEEP) * s), -((R - DEEP) * c - u * s)]);
    return [...arc(R, deg - STEP + half, deg - half, 12), ...floor];
  }).flat());
  // The roller's middle runs along way(). The edge of the star wheel lies one roller radius further in.
  const way = (deg) => DIP.low + (DIP.high - DIP.low) * (1 - Math.cos((deg - 180) / STEP * 2 * Math.PI)) / 2; // the roller sits at the bottom
  const starShape = () => closed(range(360, (deg) => {
    const [x, y] = up(way(deg), deg), [a, b] = up(way(deg - 0.5), deg - 0.5), [c, d] = up(way(deg + 0.5), deg + 0.5), long = Math.hypot(c - a, d - b);
    const nx = -(d - b) / long, ny = (c - a) / long, inwards = nx * x + ny * y < 0 ? 1 : -1;
    return [x + inwards * nx * DIP.roller, y + inwards * ny * DIP.roller];
  }));

  const draw = (svg) => {
    const make = (tag, attrs, into) => { const el = document.createElementNS("http://www.w3.org/2000/svg", tag); for (const k in attrs) el.setAttribute(k, attrs[k]); into.append(el); return el; };
    const groups = [], named = (name) => { const g = make("g", { "data-tag": name, role: "img", "aria-label": name }, svg); groups.push(g); return g; };
    const path = (into, cls, d = "") => make("path", { class: cls, d }, into);
    const lever = named("Shift lever");
    path(lever, "ratchet-lever", closed([...arc(192, -56, -4, 24), [9, -262], [-9, -262], ...arc(192, 4, 56, 24), ...arc(120, 56, -56, 30)]));
    path(lever, "ratchet-knob", disc(20, 0, -266));
    const drum = named("Shift drum");
    path(drum, "ratchet-floor", disc(R - 0.5));
    path(drum, "ratchet-drum", drumShape());
    const star = named("Star wheel");
    path(star, "ratchet-star", starShape());
    path(star, "ratchet-pin", disc(9, ...up(46, 0)));
    path(named("Guide plate"), "ratchet-plate", closed([...range(121, (i) => PLATE.from + (360 - 2 * PLATE.from) * i / 120).map((a) => up(plateAt(a), a)), ...arc(R + 1, 360 - PLATE.from, PLATE.from, 120)]));
    const spring = named("Detent spring"), coil = path(spring, "ratchet-coil");
    path(spring, "ratchet-base", "M-30 222H30V232H-30Z");
    const roller = named("Detent roller");
    path(roller, "ratchet-rod", "M-6 0H6V96H20V104H-20V96H-6Z");
    path(roller, "ratchet-roller", disc(DIP.roller));
    const pawls = [["Up pawl", 1], ["Down pawl", -1]].map(([name, side]) => { const g = named(name); return { g, side, body: path(g, "ratchet-pawl"), pivot: path(g, "ratchet-pivot") }; });
    svg.setAttribute("viewBox", "-290 -290 580 526");

    let S = null;
    const paint = () => {
      if (!S) return;
      const { L, D, push } = S;
      lever.setAttribute("transform", `rotate(${n1(-L)})`);
      for (const g of [drum, star]) g.setAttribute("transform", `rotate(${n1(-D)})`);
      const y = way(180 - D);
      roller.setAttribute("transform", `translate(0 ${n1(y)})`);
      coil.setAttribute("d", `M${range(9, (i) => `${i === 0 || i === 8 ? 0 : i % 2 ? 13 : -13} ${n1(y + 104 + (118 - y) * i / 8)}`).join("L")}`);
      pawls.forEach(({ g, side, body, pivot }) => {
        const { by, at } = pawl(side, L, D), place = (p) => up(Math.hypot(...p), side * (at + Math.atan2(...p) / RAD));
        body.setAttribute("d", closed(SHAPE.map((p) => place(swing(p, by)))));
        pivot.setAttribute("d", disc(4.5, ...place(PIVOT)));
        g.classList.toggle("is-pushing", push === side);
      });
    };
    explainDrawing(svg.closest(".has-parts"), [svg], groups, RIG_PARTS.ratchet);
    return { paint: (now) => { S = now ?? S; paint(); }, wake: () => {}, sleep: () => {} };
  };

  return { build, pawl, way, DIP, STEP, SWING };
})();
