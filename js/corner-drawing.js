// The flat drawings on differential.html. Load js/gear-kit.js, js/clutch-parts.js, js/gear-parts.js and js/differential.js first.
// js/transmission-drawings.js runs them, as for the 3D models. draw(svg) returns a view with paint().
// - corner: a car in a 90 degree bend, seen from above, and the ways of its two rear wheels laid out straight.
// - ramps: the cross pin between the two pressure rings of a limited-slip differential, seen from outside along the pin.
// - chain: the gears of a geared limited-slip differential, rolled out flat and laid one under the other.
// - shear: the plates of a viscous one from the side, with the oil between them.
// - balance: a spider gear between the two side gears, rolled out flat, with the push it gets and the push it gives.
// Blue is always the left wheel and green the right one, as on the 3D models in js/differential.js.
const CornerDrawing = (() => {
  const { RAD, clamp, range, polar, toothed } = GearKit, SVG = "http://www.w3.org/2000/svg";
  const make = (tag, attrs, into) => { const el = document.createElementNS(SVG, tag); for (const k in attrs) el.setAttribute(k, attrs[k]); into?.append(el); return el; };
  const n1 = (v) => v.toFixed(1), path = (points) => points.map(([x, y], i) => `${i ? "L" : "M"}${n1(x)} ${n1(y)}`).join("");
  const still = { wake: () => {}, sleep: () => {} };
  const naming = (svg, groups) => (name, into = svg) => { const g = make("g", { "data-tag": name, role: "img", "aria-label": name }, into); groups.push(g); return g; };

  /* ---------- A bend, seen from above ---------- */
  // In metres. track: between the two rear wheels, base: from the rear axle to the front one
  const CAR = { track: 1.5, base: 2.7, tire: 0.32 }, BEND = 90 * RAD, AROUND = 2 * Math.PI * CAR.tire;
  const PACE = 4, BEFORE = 5, AFTER = 10, REST = 1.5; // metres a second as drawn, metres before and after the bend, and seconds of rest
  // How far each rear wheel rolls in the bend. radius is that of the middle of the axle.
  const ways = (radius) => { const inside = (radius - CAR.track / 2) * BEND, outside = (radius + CAR.track / 2) * BEND; return { inside, outside, turnsIn: inside / AROUND, turnsOut: outside / AROUND }; };

  const corner = () => {
    const state = { radius: 6, at: 7 }, m = (v) => `${v.toFixed(1)} m`, m2 = (v) => `${v.toFixed(2)} m`;
    const says = ({ radius }) => {
      const now = ways(radius);
      return { radius: `${radius} m`, rIn: m2(radius - CAR.track / 2), rOut: m2(radius + CAR.track / 2), wayIn: m(now.inside), wayOut: m(now.outside), turnsIn: now.turnsIn.toFixed(1), turnsOut: now.turnsOut.toFixed(1), moreWay: m(now.outside - now.inside), moreTurns: (now.turnsOut - now.turnsIn).toFixed(1) };
    };
    // at: how far the middle of the rear axle has come, from 0 at the start of the bend
    const run = (S, dt) => { S.at += PACE * dt; if (S.at > S.radius * BEND + AFTER + REST * PACE) S.at = -BEFORE; };
    return { state, angles: [], pose: () => {}, tie: () => {}, says, run, draw: drawCorner };
  };
  const drawCorner = (svg) => {
    const U = 40, TOP = 112, MID = 500, LOW = 400, ROAD = 2.2, BARS = [438, 492], FROM = MID - 14.75 * BEND * U / 2, half = CAR.track / 2, groups = [], named = naming(svg, groups);
    make("path", { class: "bay-floor", d: `M0 0H1000V530H0Z` }, svg);
    make("path", { d: `M0 0H1000V${LOW}H0Z` }, make("clipPath", { id: "corner-clip" }, svg));
    const scene = make("g", { "clip-path": "url(#corner-clip)" }, svg), group = (name) => named(name, scene);
    const road = make("path", { class: "corner-road" }, group("Road"));
    const trails = [["Outside wheel path", "is-left"], ["Inside wheel path", "is-right"]].map(([name, cls], i) => { const g = group(name); return { side: i ? 1 : -1, line: make("path", { class: `corner-way ${cls}` }, g), dots: make("path", { class: "corner-dots" }, g) }; });
    const car = make("g", {}, scene), inCar = (name) => named(name, car), P = (x, y) => `${n1(x * U)} ${n1(y * U)}`;
    const body = inCar("Car");
    make("path", { class: "paint", d: `M${P(-0.8, -0.86)}Q${P(-1, -0.84)} ${P(-1, -0.6)}V${n1(0.6 * U)}Q${P(-1, 0.84)} ${P(-0.8, 0.86)}H${n1(3 * U)}Q${P(3.55, 0.8)} ${P(3.6, 0.45)}V${n1(-0.45 * U)}Q${P(3.55, -0.8)} ${P(3, -0.86)}Z` }, body);
    make("path", { class: "corner-glass", d: `M${P(-0.35, -0.55)}L${P(-0.1, -0.68)}H${n1(1.75 * U)}L${P(2.35, -0.66)}Q${P(2.5, 0)} ${P(2.35, 0.66)}L${P(1.75, 0.68)}H${n1(-0.1 * U)}L${P(-0.35, 0.55)}Q${P(-0.45, 0)} ${P(-0.35, -0.55)}Z` }, body);
    make("path", { class: "corner-roof", d: `M${P(0.15, -0.6)}H${n1(1.55 * U)}V${n1(0.6 * U)}H${n1(0.15 * U)}Z` }, body);
    make("path", { class: "corner-axle", d: `M0 ${n1(-half * U)}V${n1(half * U)}` }, inCar("Rear axle"));
    const wheel = (name, cls) => { const g = inCar(name); make("rect", { class: cls, x: -CAR.tire * U, y: -5.5, width: 2 * CAR.tire * U, height: 11, rx: 3 }, g); return { g, tread: make("path", { class: "corner-tread" }, g) }; };
    const fronts = [-1, 1].map((side) => ({ side, ...wheel("Front wheel", "corner-tire") }));
    const rears = [[-1, "Outside rear wheel", "is-left"], [1, "Inside rear wheel", "is-right"]].map(([side, name, cls]) => ({ side, ...wheel(name, `corner-rear ${cls}`) }));
    rears.forEach(({ g, side }) => g.setAttribute("transform", `translate(0 ${side * half * U})`));
    const bars = [["Outside wheel path", "is-left", -1], ["Inside wheel path", "is-right", 1]].map(([name, cls, side], i) => { const g = named(name), y = BARS[i]; return { side, y, whole: make("path", { class: `corner-way is-faint ${cls}` }, g), line: make("path", { class: `corner-way ${cls}` }, g), dots: make("path", { class: "corner-dots" }, g) }; });
    explainDrawing(svg.closest(".has-parts"), [svg], groups, RIG_PARTS.corner);
    const tread = (rolled) => range(4, (i) => { const x = ((i * 8 + rolled * U) % 32 + 32) % 32 - 16; return Math.abs(x) < 11 ? `M${n1(x)} -4.5V4.5` : ""; }).join("");
    return { ...still, paint: ({ radius, at } = { radius: 6, at: 7 }) => {
      const long = radius * BEND, cy = TOP + radius * U;
      // A place beside the way of the axle: s metres along it, side metres to the right. Straight, then the bend, then straight.
      const place = (s, side) => {
        const a = clamp(s / radius, 0, BEND) - BEND / 2, over = s < 0 ? s : Math.max(0, s - long), r = radius - side;
        return [MID + (r * Math.sin(a) + over * Math.cos(a)) * U, cy + (-r * Math.cos(a) + over * Math.sin(a)) * U];
      };
      const along = (from, to, side) => { const n = Math.max(2, Math.ceil((to - from) * 4)); return range(n + 1, (i) => place(from + (to - from) * i / n, side)); };
      road.setAttribute("d", `${path(along(-20, long + 20, -ROAD))}${path(along(-20, long + 20, ROAD).reverse()).replace("M", "L")}Z`);
      const now = Math.min(at, long + AFTER), done = clamp(now, 0, long), dot = ([x, y]) => `M${n1(x)} ${n1(y)}h0`;
      const marks = (side) => { const r = radius - side * half; return range(Math.floor(done / radius * r / AROUND + 1e-6), (i) => (i + 1) * AROUND / r * radius); }; // where each full turn of the wheel ends
      trails.forEach(({ side, line, dots }) => { line.setAttribute("d", done > 0 ? path(along(0, done, side * half)) : ""); dots.setAttribute("d", marks(side).map((s) => dot(place(s, side * half))).join("")); });
      bars.forEach(({ side, y, whole, line, dots }) => {
        const r = (radius - side * half) * U;
        whole.setAttribute("d", `M${n1(FROM)} ${y}h${n1(r * BEND)}`);
        line.setAttribute("d", done > 0 ? `M${n1(FROM)} ${y}h${n1(done / radius * r)}` : "");
        dots.setAttribute("d", marks(side).map((s) => dot([FROM + s / radius * r, y])).join(""));
      });
      const [x, y] = place(now, 0), heading = clamp(now / radius, 0, BEND) / RAD - 45, bent = clamp((now + 0.8) / 1.6) * clamp((long + 0.8 - now) / 1.6); // the front wheels turn in just before the bend
      car.setAttribute("transform", `translate(${n1(x)} ${n1(y)}) rotate(${heading.toFixed(2)})`);
      fronts.forEach(({ g, side, tread: t }) => { g.setAttribute("transform", `translate(${CAR.base * U} ${side * half * U}) rotate(${(Math.atan(CAR.base / (radius - side * half)) / RAD * bent).toFixed(2)})`); t.setAttribute("d", tread(now)); });
      rears.forEach(({ side, tread: t }) => t.setAttribute("d", tread(now - side * half * done / radius)));
    } };
  };

  /* ---------- The spider gear as a balance ---------- */
  const COG = { teeth: 10, side: 16, r: 60 }, PITCH = 2 * Math.PI * COG.r / COG.teeth, APART = PITCH * COG.side / 2, SPEED = 70; // drawing units, and how far the pins come in a second when both wheels turn at 300 rpm. Two spider gears share the 16 teeth of a side gear.
  const balance = () => ({ // left and right are the speeds of the two wheels, the same as in the 3D model above it
    state: Differential.sharing({ x: 0, more: 0 }), angles: [], pose: () => {}, tie: () => {}, says: (S) => ({ left: S.left * 100, right: S.right * 100 }),
    // x: how far the pins have come. more: how much further the left side gear is, and how much less far the right one
    run: (S, dt) => { const by = SPEED / Differential.CRUISE * dt; S.x += (S.left + S.right) / 2 * by; S.more += (S.left - S.right) / 2 * by; }, draw: drawBalance,
  });
  const drawBalance = (svg) => {
    const W = 1000, H = 340, MID = H / 2, size = 2 * COG.r / COG.teeth, groups = [], named = naming(svg, groups);
    make("path", { class: "bay-floor", d: `M0 0H${W}V${H}H0Z` }, svg);
    const racks = [["Left side gear", "is-left", -1], ["Right side gear", "is-right", 1]].map(([name, cls, side]) => ({ side, shape: make("path", { class: `rack ${cls}` }, named(name)) }));
    const teeth = range(32, (i) => [[-1.2, -0.35], [0.95, -0.13], [0.95, 0.13], [-1.2, 0.35]].map(([d, k]) => [(i - 1 + k) * PITCH, d * size])).flat();
    racks.forEach(({ side, shape }) => { const y = MID + side * COG.r, back = y + side * 62; shape.setAttribute("d", `M${n1(-2 * PITCH)} ${back}${path(teeth.map(([x, d]) => [x, y - side * d])).replace("M", "L")}V${back}Z`); });
    const outline = path(toothed(COG.teeth, COG.r)) + "Z", cogs = range(5, () => ({ gear: make("path", { class: "spider-cog", d: `${outline}M0 -40a7 7 0 1 0 0.1 0Z`, "fill-rule": "evenodd" }, named("Spider gear")), pin: make("circle", { class: "alloy", r: 19 }, named("Cross pin")) }));
    const arrow = (x, y, long, wide) => `M${x} ${y - wide}H${x + long - wide * 2.6}V${y - wide * 2.6}L${x + long} ${y}L${x + long - wide * 2.6} ${y + wide * 2.6}V${y + wide}H${x}Z`;
    const pushes = range(5, () => {
      const pin = make("path", { class: "push-arrow", d: arrow(0, 0, 120, 7) }, named("Push of pin")), gives = [-1, 1].map((side) => make("path", { class: "push-arrow", d: arrow(10, side * (COG.r + 32), 60, 7) }, named("Half the push")));
      const texts = [["F", 138, 0], ["½ F", 92, -(COG.r + 32)], ["½ F", 92, COG.r + 32]].map(([text, x, y]) => { const el = make("text", { class: "push-letter", x, y, "aria-hidden": "true" }, svg); el.textContent = text; return el; });
      return [pin, ...gives, ...texts];
    });
    explainDrawing(svg.closest(".has-parts"), [svg], groups, RIG_PARTS.balance);
    return { ...still, paint: ({ x, more } = { x: 0, more: 0 }) => {
      racks.forEach(({ side, shape }) => shape.setAttribute("transform", `translate(${n1((((x - side * more) % PITCH) + PITCH) % PITCH)} 0)`));
      const first = ((x % APART) + APART) % APART - APART;
      cogs.forEach(({ gear, pin }, i) => {
        const at = first + i * APART;
        gear.setAttribute("transform", `translate(${n1(at)} ${MID}) rotate(${(more / COG.r / RAD).toFixed(2)})`);
        pin.setAttribute("transform", `translate(${n1(at)} ${MID})`);
        pushes[i].forEach((el) => el.setAttribute("transform", `translate(${n1(at)} ${MID})`));
      });
    } };
  };

  /* ---------- The ramps of a limited-slip differential ---------- */
  // Seen along the cross pin, with the front of the car at the top. Sizes and movement come from LSD and packAt in js/differential.js.
  const ramps = () => ({ state: { gas: 0.5 }, angles: [], pose: () => {}, tie: () => {}, says: () => ({}), draw: drawRamps });
  const drawRamps = (svg) => {
    const { LSD, packAt } = Differential, U = 60, MID = 500, CY = 235, HIGH = 2.75, groups = [], named = naming(svg, groups), edge = LSD.pin * Math.SQRT2;
    make("path", { class: "bay-floor", d: "M0 0H1000V470H0Z" }, svg);
    const box = (x0, x1, high) => `M${n1(x0 * U)} ${n1(-high * U)}H${n1(x1 * U)}V${n1(high * U)}H${n1(x0 * U)}Z`;
    const sides = [["left", -1], ["right", 1]].map(([side, s]) => { // the car's left is on the left
      const all = make("g", { transform: `translate(${MID} ${CY}) scale(${s} 1)` }, svg), inside = (name) => named(name, all), part = (name, cls, d, tag = "path") => make(tag, { class: cls, ...(d && { d }) }, inside(name));
      part("Case", "lsd-case", `${box(LSD.wall, 7.75, 3.5)}M0 ${-3.5 * U}H${7.75 * U}V${-3.15 * U}H0ZM0 ${3.15 * U}H${7.75 * U}V${3.5 * U}H0Z`);
      const spring = part("Disc spring", "lsd-spring");
      const plates = packAt(0).plates.map(([, , steel]) => part(steel ? "Steel plate" : "Friction plate", steel ? "lsd-steel" : `rack is-${side}`));
      const notch = (edge - LSD.gap) * U, ring = part("Pressure ring", "lsd-ring", `M${n1(LSD.gap * U)} ${n1(-HIGH * U)}H${n1(LSD.back * U)}V${n1(HIGH * U)}H${n1(LSD.gap * U)}V${n1(notch)}L${n1(edge * U)} 0L${n1(LSD.gap * U)} ${n1(-notch)}Z`);
      return { spring, plates, ring, drive: part("Drive force", "push-arrow"), spread: part("Spreading force", "push-arrow is-spread") };
    });
    const pin = make("circle", { class: "alloy", r: LSD.pin * U }, named("Cross pin")), load = make("path", { class: "push-arrow" }, named("Load on pin"));
    explainDrawing(svg.closest(".has-parts"), [svg], groups, RIG_PARTS.ramps);
    const arrow = (long, wide) => { const head = Math.min(wide * 2.4, long * 0.6); return [[0, -wide], [long - head, -wide], [long - head, -wide * 2.3], [long, 0], [long - head, wide * 2.3], [long - head, wide], [0, wide]]; };
    const draw = (el, long, place) => { el.style.display = long < 8 ? "none" : ""; el.setAttribute("d", `${path(arrow(long, 8).map(place))}Z`); };
    return { ...still, paint: ({ gas } = { gas: 0.5 }) => {
      const now = packAt(gas), out = LSD.slide * gas * U;
      sides.forEach(({ spring, plates, ring, drive, spread }) => {
        ring.setAttribute("transform", `translate(${n1(out)} 0)`);
        plates.forEach((el, i) => el.setAttribute("d", box(now.plates[i][0], now.plates[i][1], now.plates[i][2] ? 2.95 : 2.75)));
        const [a, b] = [now.spring * U + 4, LSD.wall * U - 4];
        spring.setAttribute("d", `M${n1(b)} ${n1(-2.6 * U)}Q${n1(2 * a - b)} 0 ${n1(b)} ${n1(2.6 * U)}`);
        draw(drive, gas * 105, ([x, y]) => [3 * U + out + y, 2.35 * U - x]);
        draw(spread, 22 + gas * 90, ([x, y]) => [1.75 * U + out + x, y]);
      });
      pin.setAttribute("transform", `translate(${MID} ${n1(CY + out)})`);
      draw(load, gas * 105, ([x, y]) => [MID + y, CY + out + x]);
    } };
  };

  const block = (x, y, wide, high) => `M${n1(x)} ${n1(y)}h${n1(wide)}v${n1(high)}h${n1(-wide)}Z`;
  const pointer = (long, wide) => { const head = Math.min(wide * 2.4, long * 0.6); return [[0, -wide], [long - head, -wide], [long - head, -wide * 2.3], [long, 0], [long - head, wide * 2.3], [long - head, wide], [0, wide]]; };

  /* ---------- The chain of gears in a geared limited-slip differential ---------- */
  // Seen from above, with the front of the car at the top and its left on the left. Left side gear, its planet, the planet of the right side
  // gear, and the right side gear: in the differential they lie around the axle, here they are rolled out one under the other. The places
  // along the axle and the slant of the teeth are those of GEARED in js/differential.js. Two gears that mesh turn opposite ways.
  const chain = () => ({ state: { gas: 0.5, more: 0.3, slid: 0 }, angles: [], pose: () => {}, tie: () => {}, advance: (S, dt) => { S.slid += S.more * 70 * dt; }, draw: drawChain,
    says: (S) => ({ left: 100 * (1 + S.more), right: 100 * (1 - S.more), ring: 100 }) });
  const drawChain = (svg) => {
    const { near, far, neck, meet, end, wall, slant } = Differential.GEARED, U = 100, MID = 500, TOP = 67, HIGH = 84, STEP = 28, WIDE = 13, groups = [], named = naming(svg, groups), teeth = [];
    make("path", { class: "bay-floor", d: "M0 0H1000V470H0Z" }, svg);
    const span = (a, b) => { const [p, q] = [MID - a * U, MID - b * U].sort((m, n) => m - n); return [p, q - p]; };
    const OUT = wall + 0.55, inner = [MID - wall * U, 2 * wall * U];
    make("path", { class: "lsd-case", "fill-rule": "evenodd", d: block(MID - OUT * U, 28, 2 * OUT * U, 414) + block(inner[0], 58, inner[1], 354) }, named("Case"));
    [["left", 1, 0, 1], ["right", -1, 3, 2]].forEach(([side, s, row, next]) => {
      const Side = side === "left" ? "Left" : "Right", y = TOP + row * HIGH, y2 = TOP + next * HIGH;
      const bar = (into, cls, a, b, top, high) => { const [x, wide] = span(a * s, b * s); make("path", { class: cls, d: block(x, top, wide, high) }, into); return [x, wide]; };
      const toothed = (into, cls, a, b, n) => {
        const [x, wide] = bar(into, cls, a, b, TOP + n * HIGH, HIGH), id = `chain-${n}-${Math.round(x)}`;
        make("path", { d: block(x, TOP + n * HIGH, wide, HIGH) }, make("clipPath", { id }, svg));
        teeth.push({ el: make("path", { class: "chain-tooth", "clip-path": `url(#${id})` }, into), x, wide, n });
      };
      bar(named(`${Side} axle shaft`), "chain-shaft", far + 0.5, 4.95, y + 24, 36);
      const sun = named(`${Side} side gear`), planet = named(`${Side} planet gear`);
      bar(sun, `rack is-${side}`, far, 3.92, y + 14, 56);
      toothed(sun, `rack is-${side}`, near, far, row);
      bar(named("Friction washer"), "lsd-ring", 3.93, wall, y + 6, 72);
      bar(planet, `chain-planet is-${side}`, -meet, neck, y2 + 24, 36);
      toothed(planet, `chain-planet is-${side}`, neck, end, next);
      toothed(planet, `chain-planet is-${side}`, -end, -meet, next);
    });
    const thrust = [1, -1].map((s) => ({ s, el: make("path", { class: "push-arrow is-spread" }, named("Sideways push")) }));
    explainDrawing(svg.closest(".has-parts"), [svg], groups, RIG_PARTS.chain);
    return { ...still, paint: ({ gas, slid } = { gas: 0.5, slid: 0 }) => {
      for (const { el, x, wide, n } of teeth) { // every second gear leans and moves the other way, and its teeth stand in the gaps of the one before
        const way = n % 2 ? -1 : 1, base = TOP + n * HIGH, at = (px) => way * (slant * (px - MID) - slid) + (n % 2 ? STEP / 2 : 0), first = Math.ceil((-WIDE - Math.max(at(x), at(x + wide))) / STEP);
        el.setAttribute("d", range(Math.ceil((HIGH + Math.abs(slant) * wide) / STEP) + 2, (i) => { const y = base + (first + i) * STEP - WIDE / 2; return `M${n1(x)} ${n1(y + at(x))}L${n1(x + wide)} ${n1(y + at(x + wide))}v${WIDE}L${n1(x)} ${n1(y + at(x) + WIDE)}Z`; }).join(""));
      }
      thrust.forEach(({ s, el }) => {
        const long = gas * 130, y = TOP + (s > 0 ? 0.5 : 3.5) * HIGH;
        el.style.display = long < 8 ? "none" : "";
        el.setAttribute("d", `${path(pointer(long, 9).map(([a, b]) => [MID - s * ((near + far) / 2 * U - 40 + a), y + b]))}Z`);
      });
    } };
  };

  /* ---------- The oil between the plates of a viscous limited-slip differential ---------- */
  // A few plates from the side, drawn as if the case stood still. diff: the difference between the two wheels, in 100 rpm. The oil sticks to
  // both plates, so its speed grows evenly from one to the other. The gaps are far wider than in a real one.
  const shear = () => ({ state: { diff: 1, slid: 0 }, angles: [], pose: () => {}, tie: () => {}, advance: (S, dt) => { S.slid += S.diff * 45 * dt; }, draw: drawShear,
    says: (S) => ({ oil: `${(Math.round(Differential.oilPush(S.diff * 100) / 10) * 10).toLocaleString("en-US")} N`, diff: `${Math.round(S.diff * 100)} rpm`, share: Differential.oilPush(S.diff * 100) / Differential.oilPush(700) }) });
  const drawShear = (svg) => {
    const THICK = 34, GAP = 65, TOP = 20, EVERY = 200, SLOT = 46, groups = [], named = naming(svg, groups), rows = range(5, (i) => TOP + i * (THICK + GAP));
    make("path", { class: "shear-oil", d: block(0, 0, 1000, 470) }, named("Silicone oil"));
    const plates = rows.map((y, i) => ({ y, moves: i % 2 === 1, el: make("path", { class: i % 2 ? "rack is-right" : "lsd-steel" }, named(i % 2 ? "Wheel plate" : "Case plate")) }));
    const oil = make("path", { class: "shear-arrow" }, named("Speed of oil"));
    explainDrawing(svg.closest(".has-parts"), [svg], groups, RIG_PARTS.shear);
    return { ...still, paint: ({ diff, slid } = { diff: 1, slid: 0 }) => {
      plates.forEach(({ el, y, moves }) => { const off = moves ? slid % EVERY : 0; el.setAttribute("d", range(7, (i) => { const a = Math.max(0, (i - 1) * EVERY + SLOT / 2 + off), b = Math.min(1000, i * EVERY - SLOT / 2 + off); return b > a ? block(a, y, b - a, THICK) : ""; }).join("")); });
      oil.setAttribute("d", range(4, (gap) => range(4, (k) => { // four arrows in each gap, longer the nearer they are to the plate that moves
        const near = (k + 0.5) / 4, long = diff / 7 * 150 * near, y = rows[gap] + THICK + GAP * (gap % 2 ? 1 - near : near);
        return long < 3 ? "" : range(4, (n) => `${path(pointer(long, 2.6).map(([a, b]) => [75 + n * 250 + a, y + b]))}Z`).join("");
      }).join("")).join(""));
    } };
  };

  return { corner, balance, ramps, chain, shear, ways, CAR, AROUND, COG, PITCH, APART };
})();
