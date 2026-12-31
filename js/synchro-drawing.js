// The synchronizer on transmission.html, as a flat drawing with three views: the output gear from the front, the input shaft
// from the side with everything on it, and the hub from the front. It is laid out as in a gearbox with two shafts: the hub is
// fixed to the input shaft (blue), and the output gear (yellow) spins freely on that same shaft. The output gear meshes with
// another gear on the output shaft, which is left out. So the rolling car holds its speed, and the input shaft is brought up
// to it, as when you change down. On a narrow screen the side view goes below the other two. js/transmission-drawings.js plays
// the steps, as for the 3D models. draw(svg) returns a view with paint(). Everything is worked out from the state: the angles
// aO (output gear) and aI (input shaft, hub and collar), the speeds wO and wI, x (collar, 0 in the middle and -1 locked),
// press (ring on the cone) and turn (the ring dragged round by the gear).
const SynchroDrawing = (() => {
  const { RAD, range, polar, toothed, splined } = GearKit, { wrap } = Gearboxes;
  const DOGS = 24, PITCH = 360 / DOGS, TEETH = 32;
  const RPM = 15;                        // drawn 1 degree a second stands for 15 rpm
  const OUTPUT = 140, ENGINE = 80;       // the output gear, and the input shaft before it is matched: 2,100 and 1,200 rpm
  const DRAG = 4.5;                      // how far the gear drags the ring round, in degrees. That puts its teeth in front of the collar's.
  // Sizes of the drawing. x runs along the shaft, with the hub starting at 0. The gear is on the left.
  const SIZE = { shaft: 34, gear: 130, dogs: 84, root: 76, collar: 108, groove: 95 };
  const AT = { shaft: [-235, 155], gear: [-176, -66], dogs: [-66, -42], cone: [-42, -6], ring: [-38, -8], teeth: [-38, -22], hub: [0, 84], collar: [-2, 88], throw: 62, loose: 5 };

  const build = () => {
    const state = { x: 0, press: 0, turn: 0, wO: OUTPUT, wI: ENGINE, aO: 0, aI: 0 };
    const loop = [
      { title: "Different speeds", time: 3.5, to: () => ({}), text: "You are changing down. The input shaft still turns as slowly as the engine did in the higher gear, but the lower gear needs it to spin faster. The clutch is open, so the input shaft is free to change its speed." },
      { title: "The ring touches", time: 2, to: () => ({ x: -0.36, press: [1, 0.4, 1], turn: [1, 0.4, 0.9] }), text: "The fork pushes the collar, and the collar presses the blocker ring onto the gear's cone. They start to rub. The gear drags the ring round a little, so the ring's teeth now stand in the collar's way." },
      { title: "The input shaft speeds up", time: 7, even: true, to: () => ({ wI: OUTPUT }), text: "The rubbing takes the ring along, and with it the hub and the input shaft. They spin faster and faster, until they match the output gear. That gear keeps its speed, because the rolling car turns it." },
      { title: "Same speed", time: 2, align: () => ["aI", -wrap(state.aI - state.aO, PITCH)], to: () => ({ turn: [0, 0.2, 0.8], x: [-0.46, 0.6, 1], press: [0.6, 0.2, 1] }), text: "Nothing drags the ring any more. The collar nudges it aside, and the teeth line up." },
      { title: "The collar locks", time: 2, to: () => ({ x: -1, press: [0, 0, 0.4] }), text: "The collar slides through the teeth of the ring and onto the small teeth of the gear. It goes in without a scrape." },
      { title: "One piece", time: 3.5, to: () => ({}), text: "The output gear and the input shaft now turn together. With the clutch closed again, the force goes from the input shaft through the hub and the collar into the output gear, and from there to the output shaft." },
      { title: "Back to neutral", time: 3, to: () => ({ x: 0, wI: [ENGINE, 0.5, 1] }), text: "The fork pulls the collar back. The input shaft is free, and the engine turns it at its own speed again." },
    ];
    return { state, loop, draw, angles: ["O", "I"], pose: () => {}, tie: (S) => { if (S.x < -0.6) S.wI = S.wO; }, says: (S) => ({ output: S.wO * RPM, input: S.wI * RPM }) };
  };

  /* ---------- Shapes ---------- */
  const n1 = (v) => v.toFixed(1), closed = (points) => `M${points.map((p) => p.map(n1).join(" ")).join("L")}Z`;
  const flip = (points) => points.map(([x, y]) => [x, -y]); // the sums have y pointing up
  const disc = (r) => `M${-r} 0a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
  const barrel = ([from, to], r, end = r) => `M${from} ${-r}L${to} ${-end}V${end}L${from} ${r}Z`;
  // Teeth on a wheel seen from the side: those on the near half, each as high as it looks from there. The front views look
  // from the hub to the gear, so the near side is their left half. point: how far the teeth are sharpened at each end.
  const rows = (list, r, half, [from, to], [left, right] = [0, 0]) => list.map((angle) => {
    const a = ((angle % 360) + 360) % 360, low = Math.max(90, a - half), high = Math.min(270, a + half);
    if (low >= high) return "";
    const top = -r * Math.sin(low * RAD), end = -r * Math.sin(high * RAD), middle = (top + end) / 2;
    return closed([[from + left, top], [to - right, top], [to, middle], [to - right, end], [from + left, end], [from, middle]]);
  }).join("");
  const every = (count, angle) => range(count, (i) => angle + i * 360 / count);

  const draw = (svg) => {
    const make = (tag, attrs, into) => { const el = document.createElementNS("http://www.w3.org/2000/svg", tag); for (const k in attrs) el.setAttribute(k, attrs[k]); into?.append(el); return el; };
    const groups = [], view = () => make("g", {}, svg), named = (name, into) => { const g = make("g", { "data-tag": name, role: "img", "aria-label": name }, into); groups.push(g); return g; };
    const path = (into, cls, d = "") => make("path", { class: cls, d }, into);

    /* The output gear from the front, with its small teeth and its cone */
    const gearView = view(), gearWheel = make("g", {}, gearView), gear = named("Output gear", gearWheel);
    path(gear, "synchro-gear", closed(flip(toothed(TEETH, SIZE.gear))));
    path(named("Dog teeth", gearWheel), "synchro-dogs", closed(flip(splined(DOGS, SIZE.root, SIZE.dogs))));
    path(named("Cone", gearWheel), "synchro-cone", disc(70));
    path(named("Input shaft", gearView), "synchro-shaft", disc(SIZE.shaft));
    /* The hub from the front, inside its collar */
    const hubView = view(), hubWheel = make("g", {}, hubView);
    const collarFront = named("Collar", hubWheel);
    path(collarFront, "synchro-collar", disc(SIZE.collar));
    const hubFront = named("Hub", hubWheel);
    path(hubFront, "synchro-hub", closed(flip(splined(DOGS, SIZE.root, SIZE.dogs))));
    path(named("Input shaft", hubView), "synchro-shaft", disc(SIZE.shaft));
    /* An arrow round each of them, longer the faster it turns */
    const arrows = [["Gear speed", gearView, "is-one", 154], ["Input speed", hubView, "is-two", 124]].map(([name, into, cls, r]) => { const g = named(name, into); g.classList.add(cls); return { r, line: path(g, "synchro-arrow"), tip: path(g, "synchro-tip") }; });

    // Everything from the side. The dark part of each row of teeth reaches almost to the tips: from the side, one tooth
    // stands behind the gap of the next, so the background must not show between them.
    const side = view();
    const behind = (along) => barrel(along, SIZE.dogs - 0.5);
    const inside = named("Collar", side); // the far wall of the collar, seen behind the teeth
    path(inside, "synchro-hub-dark", barrel(AT.collar, SIZE.dogs));
    path(named("Input shaft", side), "synchro-shaft", barrel(AT.shaft, SIZE.shaft));
    const wheel = named("Output gear", side);
    path(wheel, "synchro-gear-dark", barrel(AT.gear, 136.5));
    const wheelTeeth = path(wheel, "synchro-gear");
    const dogs = named("Dog teeth", side);
    path(dogs, "synchro-gear-dark", barrel(AT.dogs, SIZE.root) + behind(AT.dogs));
    const dogTeeth = path(dogs, "synchro-dogs");
    path(named("Cone", side), "synchro-cone", barrel(AT.cone, 74, 60));
    const ring = named("Blocker ring", side);
    path(ring, "synchro-ring", barrel(AT.ring, 78, 70) + behind(AT.teeth));
    const ringTeeth = path(ring, "synchro-ring-teeth");
    const hub = named("Hub", side);
    path(hub, "synchro-hub-dark", behind(AT.hub));
    const hubTeeth = path(hub, "synchro-hub");
    // The collar is cut open at the top and the bottom and see-through in front, so that its own teeth can be seen
    const collar = named("Collar", side), [c0, c1] = AT.collar, middle = (c0 + c1) / 2;
    const collarTeeth = path(collar, "synchro-collar-teeth");
    path(collar, "synchro-glass", barrel(AT.collar, SIZE.dogs));
    for (const s of [-1, 1]) path(collar, "synchro-collar", closed([[c0, 84], [c1, 84], [c1, 108], [middle + 14, 108], [middle + 14, 95], [middle - 14, 95], [middle - 14, 108], [c0, 108]].map(([x, y]) => [x, y * s])));
    const fork = named("Shift fork", side);
    path(fork, "synchro-fork", `M${middle - 11} -98H${middle + 11}V-150H${middle + 30}V-168H${middle - 30}V-150H${middle - 11}Z`);

    let S = null;
    const paint = () => {
      if (!S) return;
      const { aO, aI, x, press, turn, wO, wI } = S, spun = (a) => `rotate(${n1(-a)})`, slid = x * AT.throw;
      gearWheel.setAttribute("transform", spun(aO));
      hubWheel.setAttribute("transform", spun(aI));
      arrows.forEach(({ r, line, tip }, i) => {
        const half = (i ? wI : wO) * 0.45, [ax, ay] = polar(r, 90 - half), [bx, by] = polar(r, 90 + half);
        line.setAttribute("d", `M${n1(ax)} ${n1(-ay)}A${r} ${r} 0 0 0 ${n1(bx)} ${n1(-by)}`);
        tip.setAttribute("d", closed(flip([polar(r - 11, 90 + half), polar(r + 11, 90 + half), polar(r, 90 + half + 1200 / r)])));
      });
      wheelTeeth.setAttribute("d", rows(every(TEETH, aO), 137, 2.9, AT.gear));
      dogTeeth.setAttribute("d", rows(every(DOGS, aO), SIZE.dogs, 3.4, AT.dogs, [0, 7]));
      ring.setAttribute("transform", `translate(${n1(AT.loose * (1 - Math.min(1, press + (x < -0.6 ? 1 : 0))))} 0)`);
      ring.classList.toggle("is-hot", press > 0.3 && Math.abs(wO - wI) > 0.5);
      ringTeeth.setAttribute("d", rows(every(DOGS, aI + turn * DRAG), SIZE.dogs, 3.4, AT.teeth, [0, 7]));
      hubTeeth.setAttribute("d", rows(every(DOGS, aI), SIZE.dogs, 3.4, AT.hub));
      for (const g of [inside, collar]) g.setAttribute("transform", `translate(${n1(slid)} 0)`);
      fork.setAttribute("transform", `translate(${n1(slid)} 0)`);
      collarTeeth.setAttribute("d", rows(every(DOGS, aI + PITCH / 2), SIZE.dogs, 2.9, AT.collar, [7, 0]));
    };
    // Three views in a row, or the two front views above the side view
    const lay = () => {
      const wide = svg.clientWidth > 640, put = (g, x, y, by = 1) => g.setAttribute("transform", `translate(${x} ${y}) scale(${by})`);
      svg.setAttribute("viewBox", wide ? "0 0 1020 350" : "0 0 440 600");
      if (wide) { put(gearView, 171, 182); put(side, 579, 182); put(hubView, 878, 182); } else { put(gearView, 122, 130, 0.7); put(hubView, 338, 130, 0.7); put(side, 260, 425); }
    };
    lay();
    new ResizeObserver(lay).observe(svg);
    explainDrawing(svg.closest(".has-parts"), [svg], groups, RIG_PARTS.synchro);
    return { paint: (now) => { S = now ?? S; paint(); }, wake: () => {}, sleep: () => {} };
  };

  return { build, OUTPUT, ENGINE, DOGS, DRAG };
})();
