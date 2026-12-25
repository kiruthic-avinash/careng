// Drawings for forced-induction.html. js/engine-animation.js runs them like all its other
// drawings and hands over its helpers, so load this file first. The superchargers need js/blowers.js before it.
const boostDrawings = ({ rad, clamp, span, mix, along, finder, put, makeDots, placeDot, whenSeen, COLOR }) => {
  const EXHAUST = "#f79a4b", SECOND = "#ff8577", HOT = "#ff6a5c";
  const SVG = "http://www.w3.org/2000/svg";
  const blend = (p, q, t) => "#" + [1, 3, 5].map((i) => {
    const from = parseInt(p.slice(i, i + 2), 16), to = parseInt(q.slice(i, i + 2), 16);
    return Math.round(from + (to - from) * clamp(t)).toString(16).padStart(2, "0");
  }).join("");
  const stageOf = (el) => el.closest(".stage");
  const rpmOf = (el) => Number(stageOf(el).dataset.rpm);

  /* ---------- What each kind of boost does, in bar at an engine speed. Typical shapes, not measurements ---------- */
  const rise = (rpm, middle, width) => 1 / (1 + Math.exp((middle - rpm) / width));
  const BOOST = {
    fixed: (r) => rise(r, 2700, 330) * (1 - 0.12 * span(r, 5000, 6500)),
    twin: (r) => rise(r, 2100, 260) * (1 - 0.2 * span(r, 4800, 6500)),
    vgt: (r) => rise(r, 1700, 210) * (1 - 0.06 * span(r, 5500, 6500)),
    switched: (r) => rise(r, 2050, 250) * (1 - 0.04 * span(r, 5500, 6500)),
    electric: (r) => rise(r, 1250, 110) * (1 - 0.1 * span(r, 5000, 6500)),
    ungated: (r) => rise(r, 2700, 330) * (1 + 1.6 * span(r, 2700, 6500)),
    roots: (r) => 0.72 * rise(r, 900, 260) * (1 - 0.14 * span(r, 3500, 6500)),
    screw: (r) => 0.8 * rise(r, 950, 240),
    centrifugal: (r) => (r / 6500) ** 2,
    parallel: (r) => rise(r, 2350, 300),
    sequential: (r) => rise(r, 1900, 250),
  };

  /* ---------- Turbo setups with valves. Shares go from 0 (shut, still) to 1 (open, full speed) ---------- */
  // The exhaust valve opens a crack to warm the second turbo up. The air valve waits until it is fast.
  const takeTurns = (r) => ({
    exhaust: 0.22 * span(r, 2600, 3000) + 0.78 * span(r, 3600, 4000),
    air: span(r, 3800, 4200),
    second: 0.5 * span(r, 2600, 3500) + 0.5 * span(r, 3600, 4200),
  });
  // Both bypass valves close together. The two pressures multiply.
  const inSeries = (r) => {
    const bypass = 1 - span(r, 2000, 2800), small = 1 + rise(r, 1600, 180), big = 1 + rise(r, 2900, 220) * (1 - bypass);
    return { bypass, small, big, after: [1, big, big * small] };
  };
  BOOST.series = (r) => inSeries(r).after[2] - 1;

  // Degrees passed since the last picture. A jump made by hand doesn't count.
  const clock = () => {
    let before = null;
    return (a) => {
      const step = before === null ? 0 : (a - before + 720) % 720;
      before = a;
      return step > 90 ? 0 : step;
    };
  };
  // Only draws what is on screen, and never in a hidden chapter, where paths can't be measured
  const seen = (svg, drawAt) => whenSeen(svg, (a) => { if (svg.getClientRects().length) drawAt(a); });

  // Dots that follow a pipe. paint is a colour, or gives one for each share of the way.
  const stream = (svg, el, nth) => {
    const parent = finder(svg)("dots").appendChild(document.createElementNS(SVG, "g"));
    const dots = makeDots(parent, Number(el.dataset.count)), spread = Number(el.dataset.spread ?? 6);
    dots.forEach((dot) => { dot.el.setAttribute("r", 2.6); dot.v = (dot.v + nth * 0.37) % 1; });
    let points = null, long = 0, at = Number(el.dataset.start ?? (nth * 0.29) % 1 / dots.length * 7);
    const measure = () => {
      long = el.getTotalLength();
      const count = Math.ceil(long / 4);
      points = Array.from({ length: count + 1 }, (_, i) => { const p = el.getPointAtLength(long * i / count); return [p.x, p.y]; });
    };
    return (move, show, paint) => {
      if (!points) measure();
      at = (at + move / long) % 1;
      const loop = "loop" in el.dataset || "through" in el.dataset, last = points.length - 1;
      dots.forEach((dot, i) => {
        const p = (at + i / dots.length) % 1, here = along(points, p), k = Math.min(last - 1, Math.floor(p * last));
        const [dx, dy] = [points[k + 1][0] - points[k][0], points[k + 1][1] - points[k][1]], size = Math.hypot(dx, dy) || 1;
        const side = (dot.v * 2 - 1) * spread, ends = loop ? 1 : span(p * long, 0, 8) * span((1 - p) * long, 0, 8);
        placeDot(dot, [here[0] - dy / size * side, here[1] + dx / size * side], typeof paint === "function" ? paint(p) : paint, (i * 0.618) % 1 < show ? ends : 0);
      });
    };
  };
  const streams = (svg) => {
    const lanes = {};
    svg.querySelectorAll("[data-flow]").forEach((el) => { const lane = (lanes[el.dataset.flow] ??= []); lane.push(stream(svg, el, lane.length)); });
    return (lane, move, show, paint) => lanes[lane]?.forEach((flow) => flow(move, show, paint));
  };
  // Exhaust that leaves a cylinder in one strong pulse and fades out. data-pulse is the angle it fires at.
  const pulses = (svg) => {
    const SPEED = 0.7, LASTS = 200, LEFT = 44; // units per degree, degrees, and the way from the junction to the wheel
    let pipes = null;
    const measure = () => {
      pipes = [...svg.querySelectorAll("[data-pulse]")].map((el) => {
        const long = el.getTotalLength(), count = Number(el.dataset.count), rounds = Math.ceil(long / 720 / SPEED);
        const points = Array.from({ length: 201 }, (_, i) => { const p = el.getPointAtLength(long * i / 200); return [p.x, p.y]; });
        const dots = makeDots(finder(svg)("dots").appendChild(document.createElementNS(SVG, "g")), count * rounds);
        dots.forEach((dot) => dot.el.setAttribute("r", 2.6));
        return { fires: Number(el.dataset.pulse), long, points, dots, count };
      });
      // A pulse collides if it reaches the junction while the one before it is still strong
      const comes = pipes.map((p) => (p.fires + (p.long - LEFT) / SPEED) % 720);
      run.hits = comes.filter((at) => comes.some((other) => { const gap = (at - other + 720) % 720; return gap > 0 && gap < 110; }));
    };
    const run = (crank, load) => {
      if (!pipes) measure();
      pipes.forEach(({ fires, long, points, dots, count }) => dots.forEach((dot, i) => {
        const part = i % count, way = ((crank - fires - LASTS * (part / count) ** 1.6 + 1440) % 720 + 720 * Math.floor(i / count)) * SPEED;
        const share = way / long, k = Math.min(199, Math.floor(clamp(share) * 200)), here = along(points, share);
        const [dx, dy] = [points[k + 1][0] - points[k][0], points[k + 1][1] - points[k][1]], size = Math.hypot(dx, dy) || 1, side = (dot.v * 2 - 1) * 4.5;
        placeDot(dot, [here[0] - dy / size * side, here[1] + dx / size * side], EXHAUST, share < 1 && (part * 0.618) % 1 < 0.4 + 0.6 * load ? span(way, 0, 8) * span(long - way, 0, 8) : 0);
      }));
    };
    run.hits = [];
    return run;
  };
  const spinners = (svg) => {
    const turned = {};
    return (name, by) => {
      turned[name] = ((turned[name] ?? 0) + by) % 360;
      svg.querySelectorAll(`[data-spin="${name}"]`).forEach((el) => put(el, `rotate(${turned[name].toFixed(2)})`));
    };
  };

  /* ---------- How warm boosted air gets, and how much of it fits ---------- */
  const ROOM = 20; // degrees Celsius of the outside air
  const gramsIn = (bar, celsius) => bar * 1e5 * 0.0005 / 287 / (celsius + 273) * 1000; // half a litre of air
  const squeezedTo = (boost) => ROOM + (ROOM + 273) * ((1 + boost) ** 0.286 - 1) / 0.7; // a compressor that is 70% efficient
  const cooledTo = (celsius) => celsius - 0.75 * (celsius - ROOM);
  const boostOf = (el) => Number(stageOf(el).dataset.boost);

  /* ---------- One press of the accelerator, worked out step by step ---------- */
  // 720 degrees are 8 seconds. Both start cruising at 2,000 rpm with the throttle nearly shut.
  const PRESS = { seconds: 8, down: 1.2, up: 6 };
  const press = (() => {
    const { seconds, down, up } = PRESS, list = [];
    let turbo = 0, blower = 0;
    for (let round = 0; round < 2; round++) {
      for (let i = 0; i <= 720; i++) {
        const t = i / 720 * seconds, open = t >= down && t < up, dt = seconds / 720;
        const rpm = t < up ? 2000 + 4000 * span(t, down, up) ** 0.9 : 6000 - 4000 * (0.5 - 0.5 * Math.cos(Math.PI * span(t, up, 7.9)));
        const reach = open ? rise(rpm, 2150, 330) : 0;
        turbo += (reach - turbo) * dt / (open ? 0.75 : 0.16);
        blower += ((open ? 0.72 : 0) - blower) * dt / 0.09;
        if (round) list[i] = { rpm, open, turbo, blower };
      }
    }
    return list;
  })();
  const pressAt = (a) => press[Math.round(clamp(a / 720) * 720)];

  /* ---------- Engines seen from above, with pipes, turbos and moving gas ---------- */
  const boostMap = (svg) => {
    const flow = streams(svg), spin = spinners(svg), step = clock(), plan = svg.dataset.plan, find = finder(svg);
    const bores = [...svg.querySelectorAll("[data-fires]")], pulse = pulses(svg), pressed = "press" in stageOf(svg).dataset;
    let crank = 0, belt = 0;
    return seen(svg, (a) => {
      const by = step(a), now = pressed ? pressAt(a) : null, rpm = now ? now.rpm : rpmOf(svg), revs = rpm / 6500;
      const load = now ? (now.open ? 1 : 0.35) : 1, pace = by * (0.5 + 2.6 * revs) * (0.5 + 0.5 * load);
      const boost = now ? now[plan === "blower" ? "blower" : "turbo"] : (BOOST[plan] ?? BOOST.fixed)(rpm);
      crank = (crank + by * (1 + 3.5 * revs)) % 720;
      bores.forEach((el) => {
        const since = (crank - Number(el.dataset.fires) + 720) % 720;
        el.setAttribute("opacity", since < 200 ? ((1 - since / 200) * (0.35 + 0.65 * load)).toFixed(3) : 0);
      });
      const charge = 0.3 + 0.62 * Math.min(1, boost), turned = (id, share) => put(find(id), `rotate(${(90 - 90 * share).toFixed(1)})`);
      flow("in", pace, charge, COLOR.air);
      flow("charge", pace, charge, COLOR.air);
      flow("exhaust", pace, 0.35 + 0.6 * load, EXHAUST);
      flow("tail", pace, 0.35 + 0.6 * load, EXHAUST);
      const whirl = (share) => by * (1 + 10.5 * share);
      if (plan === "blower") {
        belt = (belt + by * 0.9 * (0.6 + 2.4 * revs)) % 16;
        find("belt").setAttribute("stroke-dashoffset", -belt);
        put(find("stripes"), `translate(${(belt * 14 / 16).toFixed(2)} 0)`);
      } else if (plan === "sequential") {
        const { exhaust, air, second } = takeTurns(rpm);
        spin("one", whirl(boost));
        spin("two", by * 11.5 * second);
        flow("in-two", pace, air * charge, COLOR.air);
        flow("charge-two", pace, air * charge, COLOR.air);
        flow("exhaust-two", pace, exhaust * 0.95, EXHAUST);
        flow("tail-two", pace, exhaust * 0.95, EXHAUST);
        turned("flap-exhaust", exhaust);
        turned("flap-air", air);
      } else if (plan === "series") {
        const { bypass, small, big } = inSeries(rpm), dense = (p) => clamp(0.22 + 0.2 * p);
        spin("small", whirl(small - 1));
        spin("big", by * 9 * (big - 1));
        flow("in", pace, (1 - bypass) * 0.75, COLOR.air);
        flow("link", pace, (1 - bypass) * dense(2 * big - 1), COLOR.air);
        flow("past", pace, bypass * 0.75, COLOR.air);
        flow("exhaust-link", pace, (1 - bypass) * 0.95, EXHAUST);
        flow("tail", pace, (1 - bypass) * 0.95, EXHAUST);
        flow("exhaust-past", pace, bypass * 0.95, EXHAUST);
        turned("flap-air", bypass);
        turned("flap-exhaust", bypass);
      } else if (plan === "crossed") {
        spin("one", whirl(0.7 * boost));
        pulse(crank, load);
        const hit = pulse.hits.reduce((most, since) => Math.max(most, span((crank - since + 720) % 720, 0, 8) * (1 - span((crank - since + 720) % 720, 24, 55))), 0);
        find("burst").setAttribute("opacity", hit.toFixed(3));
        find("burst").style.display = hit ? "" : "none"; // no name tag while it is not there
        put(find("burst"), `scale(${(0.6 + 0.6 * hit).toFixed(2)})`);
      } else if (plan === "parallel") {
        spin("one", whirl(boost));
        pulse(crank, load);
      } else spin("one", whirl(boost));
    });
  };

  /* ---------- Rev counter that can be dragged. The slider below it does the same for the keyboard ---------- */
  const revMeter = (svg) => {
    const find = finder(svg), slider = stageOf(svg).querySelector('[data-set="rpm"]');
    const move = (e) => {
      const box = svg.getBoundingClientRect(), x = (e.clientX - box.left) / box.width * 240 - 120, y = (e.clientY - box.top) / box.height * 206 - 112;
      const deg = (Math.atan2(x, -y) * 180 / Math.PI + 135 + 360) % 360; // 0 at the first mark, 270 at the last
      slider.value = deg > 315 ? 0 : Math.min(270, deg) / 270 * 7000;
      slider.dispatchEvent(new Event("input", { bubbles: true }));
    };
    svg.addEventListener("pointerdown", (e) => { svg.setPointerCapture(e.pointerId); move(e); });
    svg.addEventListener("pointermove", (e) => { if (e.buttons) move(e); });
    return () => put(find("needle"), `translate(120 112) rotate(${(rpmOf(svg) / 7000 * 270 - 135).toFixed(1)})`);
  };

  // What the readings next to each rev counter say
  const SETUPS = {
    sequential: (r) => {
      const { exhaust, air, second } = takeTurns(r);
      return {
        "exhaust-valve": exhaust === 0 ? "Shut" : exhaust === 1 ? "Open" : exhaust < 0.23 ? "Open a little" : "Opening",
        "air-valve": air === 0 ? "Shut" : air === 1 ? "Open" : "Opening",
        first: BOOST.sequential(r) < 0.8 ? "Spinning up" : "Working",
        second: second === 0 ? "Standing still" : air > 0 ? "Working" : "Warming up",
      };
    },
    series: (r) => {
      const { bypass, small, big, after } = inSeries(r), times = (n) => `× ${n.toFixed(1)}`, bar = (n) => `${n.toFixed(1)} bar`;
      return {
        "bypass-valves": bypass === 1 ? "Open" : bypass === 0 ? "Shut" : "Closing",
        small: small < 1.8 ? "Spinning up" : "Working",
        big: bypass === 1 ? "Standing still" : big < 1.8 ? "Spinning up" : "Working",
        p0: bar(after[0]), p1: bar(after[1]), p2: bar(after[2]), "ratio-big": times(big), "ratio-small": times(small),
      };
    },
  };

  // The same amount of air before, between and after two turbos in series, and the wheels that squeeze it
  const parcel = (svg) => {
    const spin = spinners(svg), step = clock(), find = finder(svg), box = svg.dataset.after;
    const dots = box ? makeDots(find("dots"), 36) : [];
    let time = 0;
    return seen(svg, (a) => {
      const by = step(a), { small, big, after } = inSeries(rpmOf(svg));
      spin("small", by * (1 + 10.5 * (small - 1)));
      spin("big", by * 9 * (big - 1));
      if (!box) return;
      const half = 54 / Math.sqrt(after[box]), square = (r) => `M${60 - r} ${60 - r}H${60 + r}V${60 + r}H${60 - r}Z`, room = half - 5;
      find("wall").setAttribute("d", square(half + 5));
      find("room").setAttribute("d", square(half));
      time += by / 60;
      dots.forEach((dot, i) => placeDot(dot, [60 + room * ((i % 6 - 2.5) / 2.9 + 0.13 * Math.sin(time * 2 + i * 2.4)), 60 + room * ((Math.floor(i / 6) - 2.5) / 2.9 + 0.13 * Math.cos(time * 1.7 + i * 4.1))], COLOR.air, 1));
    });
  };

  /* ---------- Anti-lag, worked out step by step ---------- */
  // 720 degrees are 8 seconds. The driver lifts off at 225 and is back on the accelerator at 450.
  const LAG = { lift: 225, back: 450 };
  const lagging = (() => {
    const list = [], speed = { without: 1, with: 1 }, boost = { without: 1, with: 1 };
    for (let round = 0; round < 2; round++) {
      for (let i = 0; i <= 720; i++) {
        const on = i < LAG.lift || i >= LAG.back, dt = 8 / 720;
        for (const name in speed) {
          const goal = on ? 1 : name === "with" ? 0.86 : 0.12, slow = on ? 0.62 : name === "with" ? 0.7 : 1.05;
          speed[name] += (goal - speed[name]) * dt / slow;
          boost[name] += ((on ? speed[name] ** 2 : 0) - boost[name]) * dt / 0.09;
        }
        if (round) list[i] = { on, speed: { ...speed }, boost: { ...boost } };
      }
    }
    return list;
  })();
  const lagAt = (a) => lagging[Math.round(clamp(a / 720) * 720)];

  const antiLag = (svg) => {
    const flow = streams(svg), spin = spinners(svg), step = clock(), find = finder(svg), name = svg.dataset.lag;
    const bores = [...svg.querySelectorAll("[data-fires]")], flames = [...svg.querySelectorAll("[data-flame]")];
    let crank = 0;
    return seen(svg, (a) => {
      const by = step(a), { on, speed, boost } = lagAt(a), burns = !on && name === "with", load = on ? 1 : burns ? 0.55 : 0.08;
      crank = (crank + by * 2.4) % 720;
      bores.forEach((el) => {
        const since = (crank - Number(el.dataset.fires) + 720) % 720;
        el.setAttribute("opacity", since < 200 ? ((1 - since / 200) * (on ? 1 : burns ? 0.18 : 0)).toFixed(3) : 0);
      });
      const pace = by * (0.25 + 1.6 * load), charge = on ? 0.35 + 0.6 * boost[name] : load;
      flow("in", pace, charge, COLOR.air);
      flow("charge", pace, charge, COLOR.air);
      // Petrol and air leave the cylinder half burnt and catch fire on the way to the turbine
      flow("exhaust", pace, on ? 0.95 : load * 1.6, burns ? (p) => blend(COLOR.fuel, HOT, span(p, 0.3, 0.75)) : EXHAUST);
      flow("tail", pace, on ? 0.95 : load * 1.6, burns ? HOT : EXHAUST);
      flames.forEach((el, k) => {
        const since = (crank + k * 60) % 180;
        el.style.display = burns ? "" : "none"; // no name tag while it is not there
        el.setAttribute("opacity", (1 - 0.75 * span(since, 40, 150)).toFixed(3));
      });
      spin("one", by * (0.5 + 10.5 * speed[name]));
      put(find("throttle"), `rotate(${on ? 0 : burns ? 58 : 90})`);
    });
  };

  const lagGraph = (svg) => {
    const find = finder(svg), out = outputs(stageOf(svg)), lanes = { speed: [96, 26], boost: [236, 140] };
    const lines = Object.keys(lanes).flatMap((lane) => ["without", "with"].map((name) => [lane, name]));
    return (a) => {
      const wide = svg.clientWidth || 700, x = (i) => 8 + i / 720 * (wide - 16), now = lagAt(a);
      const y = ([lane, name], at) => lanes[lane][0] + (lanes[lane][1] - lanes[lane][0]) * at[lane][name];
      svg.setAttribute("viewBox", `0 0 ${wide} 262`);
      find("grid").setAttribute("d", [96, 26, 236, 140].map((h) => `M8 ${h}H${wide - 8}`).join(""));
      find("pedal").setAttribute("d", `M8 26H${x(LAG.lift)}V236H8ZM${x(LAG.back)} 26H${wide - 8}V236H${x(LAG.back)}Z`);
      lines.forEach((line) => {
        const id = line.join("-");
        find(id).setAttribute("d", "M" + lagging.filter((_, i) => i % 3 === 0).map((p, i) => `${x(i * 3).toFixed(1)} ${y(line, p).toFixed(1)}`).join("L"));
        find(id + "-dot").setAttribute("cx", x(a));
        find(id + "-dot").setAttribute("cy", y(line, now));
      });
      find("now").setAttribute("d", `M${x(a)} 22V240`);
      svg.querySelectorAll("[data-second]").forEach((t) => t.setAttribute("x", x(Number(t.dataset.second) * 90)));
      svg.querySelectorAll(".tick").forEach((t) => t.setAttribute("x", wide - 10));
      ["without", "with"].forEach((name) => out("lag-" + name, `${Math.round(now.speed[name] * 100)}%`));
    };
  };

  const pressGraph = (svg) => {
    const find = finder(svg), stage = stageOf(svg), height = 262;
    const out = outputs(stage), sides = { rpm: [96, 26], boost: [236, 140] };
    const y = (lane, share) => sides[lane][0] + (sides[lane][1] - sides[lane][0]) * share;
    const lines = { rpm: ["rpm", (p) => p.rpm / 6500], blower: ["boost", (p) => p.blower], turbo: ["boost", (p) => p.turbo] };
    return (a) => {
      const wide = svg.clientWidth || 700, x = (i) => 8 + i / 720 * (wide - 16), now = pressAt(a);
      svg.setAttribute("viewBox", `0 0 ${wide} ${height}`);
      find("grid").setAttribute("d", [96, 26, 236, 140].map((h) => `M8 ${h}H${wide - 8}`).join(""));
      find("pedal").setAttribute("d", `M${x(PRESS.down * 90)} 26H${x(PRESS.up * 90)}V236H${x(PRESS.down * 90)}Z`);
      for (const name in lines) {
        const [lane, of] = lines[name];
        find(name).setAttribute("d", "M" + press.filter((_, i) => i % 4 === 0).map((p, i) => `${x(i * 4).toFixed(1)} ${y(lane, of(p)).toFixed(1)}`).join("L"));
        find(name + "-dot").setAttribute("cx", x(a));
        find(name + "-dot").setAttribute("cy", y(lane, of(now)));
      }
      find("now").setAttribute("d", `M${x(a)} 22V240`);
      svg.querySelectorAll("[data-second]").forEach((t) => t.setAttribute("x", x(Number(t.dataset.second) * 90)));
      svg.querySelectorAll(".tick").forEach((t) => t.setAttribute("x", wide - 10));
      ["blower", "turbo"].forEach((name) => find(name + "-text").setAttribute("x", x(420)));
      out("blower", `${now.blower.toFixed(2)} bar`);
      out("turbo", `${now.turbo.toFixed(2)} bar`);
    };
  };

  /* ---------- Blow-off valve and bypass valve ---------- */
  // Angles: the throttle shuts at 200 and opens again at 520
  const dumpAt = (a) => {
    const shut = span(a, 200, 214) * (1 - span(a, 520, 534)), valve = span(a, 212, 232) * (1 - span(a, 470, 500));
    const pressure = a < 200 ? 1 : a < 520 ? 1.12 * span(a, 185, 212) - 0.97 * (0.5 - 0.5 * Math.cos(Math.PI * span(a, 222, 380))) : 0.15 + 0.85 * span(a, 530, 660);
    return { shut, valve, pressure: Math.min(1.12, pressure) };
  };
  const dumpValve = (svg) => {
    const find = finder(svg), flow = streams(svg), spin = spinners(svg), step = clock();
    return seen(svg, (a) => {
      const by = step(a), { shut, valve, pressure } = dumpAt(a), engine = 1 - shut, away = valve * clamp(pressure * 1.6);
      const dense = 0.2 + 0.72 * Math.min(1, pressure);
      spin("one", by * (6 + 5 * engine));
      flow("in", by * (0.12 + 2.6 * Math.max(engine, 0.7 * away)), 0.5, COLOR.air);
      flow("pipe", by * (0.05 + 2.2 * Math.max(engine, 0.8 * away)), dense, COLOR.air);
      flow("rest", by * (0.05 + 2.2 * engine), dense, COLOR.air);
      flow("engine", by * (0.25 + 2 * engine), engine * 0.9 + 0.08, COLOR.air);
      flow("vent", by * 3, valve * (0.12 + 0.88 * clamp(pressure)), COLOR.air);
      put(find("throttle"), `rotate(${(90 * shut).toFixed(1)})`);
      put(find("disc"), `translate(0 ${(16 * valve).toFixed(2)})`);
      put(find("spring"), `scale(1 ${((34 - 16 * valve) / 34).toFixed(4)})`);
    });
  };

  /* ---------- Intercoolers ---------- */
  const cooler = (svg) => {
    const flow = streams(svg), spin = spinners(svg), step = clock(), water = svg.dataset.cooler === "water";
    const tint = (celsius) => blend(COLOR.air, HOT, (celsius - ROOM) / 95);
    return seen(svg, (a) => {
      const by = step(a), hot = squeezedTo(boostOf(svg)), cold = cooledTo(hot), warm = (hot - ROOM) / 95;
      flow("charge", by * 1.5, 0.9, (p) => tint(hot + (cold - hot) * span(p, 0.3, 0.7)));
      flow("outside", by * 2, 0.75, (p) => blend(COLOR.air, HOT, 0.45 * warm * span(p, 0.3, 0.7)));
      if (!water) return;
      // Once round: warmed in the core, cooled in the radiator
      flow("water", by * 1.2, 1, (p) => blend("#4fa3e0", HOT, 0.75 * warm * (span(p, 0.02, 0.26) - span(p, 0.5, 0.76))));
      spin("pump", by * 5);
    });
  };

  /* ---------- Five kinds of turbine, seen from the end of the shaft ---------- */
  const SCROLL = { x: 200, y: 150, wheel: 60, inner: 78, outer: 138, shrinks: 54, turn: 330 };
  const polar = (r, deg) => [SCROLL.x + r * Math.cos(rad(deg)), SCROLL.y + r * Math.sin(rad(deg))];
  const outerAt = (t) => SCROLL.outer - SCROLL.shrinks * t;
  const wallAt = (t) => 108 - 29 * clamp(t * 2); // the wall between two scrolls. It meets the wheel half way round
  const turbine = (svg) => {
    const find = finder(svg), step = clock(), spin = spinners(svg), stage = stageOf(svg);
    const dots = makeDots(find("dots"), 170), far = 700, vanes = [...svg.querySelectorAll("[data-vane]")];
    dots.forEach((dot) => dot.el.setAttribute("r", 2.7));
    let at = 0;
    return seen(svg, (a) => {
      const by = step(a), type = stage.dataset.type, rpm = rpmOf(svg), revs = rpm / 6500;
      const split = type === "twin" || type === "switched", joined = type === "switched" ? span(rpm, 3200, 4200) : 0;
      const share = BOOST[type](rpm);
      at = (at + by * (0.5 + 2.8 * revs)) % far;
      spin("wheel", -by * (0.8 + 10 * share));
      const shut = 34 * (1 - joined); // the gate swings down onto the outer wall and closes the outer scroll
      put(find("switch"), `rotate(${(-shut).toFixed(1)})`);
      const drop = 52 * Math.sin(rad(shut));
      vanes.forEach((el) => put(el, `rotate(${(-12 - 42 * span(rpm, 1200, 5200)).toFixed(1)})`));
      const helps = type === "electric" && rpm < 2700;
      find("motor").classList.toggle("is-live", helps);
      dots.forEach((dot, i) => {
        const start = i / dots.length * far, gone = (at + start) % far;
        // Half the dots come in below the dividing wall. The gate turns those above its tip into the inner scroll
        const below = split && i % 2 === 1, came = 112 + 22 * dot.v, second = below && (type !== "switched" || came > 106 + drop);
        // All the gas squeezed through one scroll has to move faster
        const s = type === "switched" && gone > 122 ? 122 + (gone - 122) * (1.9 - 0.9 * joined) : gone;
        // Two scrolls: one feeds the first half of the wheel, the other the second half
        const leave = !split ? 0.03 + 0.92 * dot.u : second ? 0.5 + 0.45 * dot.u : 0.04 + 0.42 * dot.u;
        const low = (t) => split && second && t < 0.5 ? wallAt(t) + 4 : SCROLL.inner;
        const high = (t) => split && !second && t < 0.5 ? wallAt(t) - 4 : outerAt(t);
        const lane = (t) => low(t) + 4 + (high(t) - low(t) - 8) * dot.v;
        const inPipe = below && !second ? came + (lane(0) - came) * span(s, 122, 174) : lane(0);
        const round = 2 * Math.PI * 100 * SCROLL.turn / 360, leaves = SCROLL.x + leave * round;
        // Pulses come from the two halves of the engine in turn
        const wave = (start / 100) % 1, pulse = !split || (below ? wave >= 0.5 : wave < 0.5);
        const color = below ? SECOND : EXHAUST;
        let point, shows = 1;
        if (s < SCROLL.x) point = [s, SCROLL.y + inPipe];
        else if (s < leaves) { const t = (s - SCROLL.x) / round; point = polar(lane(t), 90 - SCROLL.turn * t); }
        else {
          const q = (s - leaves) / 120, r = lane(leave) + (12 - lane(leave)) * q;
          point = polar(r, 90 - SCROLL.turn * leave - 110 * q);
          shows = q < 1 ? 1 - span(q, 0.75, 1) : 0;
        }
        placeDot(dot, point, color, pulse ? shows * span(s, 0, 10) : 0);
      });
    });
  };

  /* ---------- Exhaust manifold: one shared pipe, or one pipe for each scroll ---------- */
  // Angles are degrees since a cylinder's exhaust valve opened. It shuts at 275, but the next
  // cylinder opens at 180. In a shared pipe that pulse runs into the last gas of the first one.
  const manifold = (svg) => {
    const find = finder(svg), step = clock(), spin = spinners(svg), divided = "divided" in svg.dataset;
    const X = [182, 248, 314, 380], ORDER = [0, 2, 3, 1], TOP = 74, END = 86, COUNT = 40;
    const SHUTS = 275, NEXT = 180, QUICK = 6, SLOW = 2.4, BACK = 4, PUSHED = "#ffffff";
    const depth = (c) => (divided ? (c === 1 || c === 2 ? 184 : 236) : 210), run = (c) => depth(c) - TOP;
    // d is the way gone from the middle of the cylinder: through its own runner, then along the pipe
    const spot = (c, d, home, side) => d < 34 ? mix(home, [X[c] + side, TOP + 34], clamp(d / 34))
      : d < run(c) ? [X[c] + side, TOP + d] : [X[c] - (d - run(c)), depth(c) + side];
    const cylinders = ORDER.map((c, k) => {
      const next = ORDER[(k + 1) % 4], before = ORDER[(k + 3) % 4], ahead = X[next] - X[c];
      return { c, starts: k * 180, next, before,
        meetsAt: NEXT + (run(c) + Math.max(0, ahead)) / QUICK, // when the next pulse reaches this cylinder's gas
        meets: run(c) + Math.max(0, -ahead), // and where
        dots: makeDots(find("dots"), COUNT) };
    });
    cylinders.forEach(({ dots }) => dots.forEach((dot) => dot.el.setAttribute("r", 2.7)));
    let angle = 20;
    const place = (one, dot, i, now) => {
      const { c, before } = one, side = (dot.v * 2 - 1) * 6, turn = dot.u * 360, wide = 20 * Math.sqrt(dot.v), hash = (i * 0.618) % 1;
      const around = (n) => [X[n] + wide * Math.cos(rad(turn)), TOP + wide * Math.sin(rad(turn))], home = around(c);
      const out = 235 * (i / COUNT) ** 2, speed = SLOW + (QUICK - SLOW) * clamp(1 - i / COUNT * 1.6);
      const color = divided && (c === 1 || c === 2) ? SECOND : EXHAUST;
      if (now > 640) return [home, color, span(now, 640, 690)];
      if (now < out) return [home, color, 1];
      const total = run(c) + X[c] - END, show = (d) => 1 - span(d, total - 12, total);
      if (!divided) {
        // The front of a pulse also runs up into the cylinder that is still open
        const across = Math.abs(X[c] - X[before]), far = run(c) + across + run(before);
        if (hash < 0.6 && out + far / QUICK < SHUTS - NEXT - 4) {
          const d = QUICK * (now - out);
          if (d < run(c)) return [spot(c, d, home, side), color, 1];
          if (d < run(c) + across) return [[X[c] + Math.sign(X[before] - X[c]) * (d - run(c)), depth(c) + side], color, 1];
          return [spot(before, Math.max(0, far - d), around(before), side), PUSHED, 1 - span(now, 190, 260)];
        }
        const met = (one.meets + QUICK * one.meetsAt + speed * out) / (QUICK + speed), at = speed * (met - out);
        if (now > met && met >= one.meetsAt && met < SHUTS && at > 0) {
          const d = at - BACK * (Math.min(now, SHUTS) - met);
          if (d <= 0) return [home, PUSHED, 1 - span(now, 370, 440)];
          const on = d + SLOW * Math.max(0, now - SHUTS);
          return [spot(c, on, home, side), PUSHED, show(on)];
        }
      }
      const d = speed * (now - out);
      return [spot(c, d, home, side), color, show(d)];
    };
    return seen(svg, (a) => {
      const by = step(a);
      angle = (angle + by * 0.45) % 720; // slower than the turbine, so the pulses can be followed
      let clash = 0;
      cylinders.forEach((one) => {
        const now = (angle - one.starts + 720) % 720, open = span(now, 0, 14) * (1 - span(now, SHUTS - 14, SHUTS));
        put(find(`valve-${one.c}`), `rotate(${(90 * open).toFixed(1)})`);
        find(`glow-${one.c}`).setAttribute("opacity", (0.6 * (now > 640 ? span(now, 640, 715) : 1 - span(now, 0, 150))).toFixed(3));
        one.dots.forEach((dot, i) => {
          const [point, color, shows] = place(one, dot, i, now);
          // The inner pipe passes under the runner of cylinder 1
          const under = divided && depth(one.c) === 184 && point[1] > 170 && Math.abs(point[0] - X[0]) < 14;
          placeDot(dot, point, color, under ? 0 : shows);
        });
        if (divided) return;
        const since = now - one.meetsAt;
        if (since < -3 || since > 48) return;
        clash = span(since, -3, 6) * (1 - span(since, 24, 48));
        put(find("burst"), `translate(${Math.min(X[one.c], X[one.next])} ${depth(one.c)}) scale(${(0.6 + 0.6 * span(since, -3, 20)).toFixed(2)})`);
      });
      if (!divided) {
        find("burst").setAttribute("opacity", clash.toFixed(3));
        find("burst").style.display = clash ? "" : "none"; // no name tag while it is not there
      }
      spin("wheel", -by * (divided ? 5 : 3 - 1.8 * clash));
    });
  };

  /* ---------- Wastegate ---------- */
  const wastegate = (svg) => {
    const find = finder(svg), flow = streams(svg), spin = spinners(svg), step = clock(), stage = stageOf(svg);
    return seen(svg, (a) => {
      const by = step(a), rpm = rpmOf(svg), works = stage.dataset.gate === "works", revs = rpm / 6500;
      const open = works ? span(BOOST.ungated(rpm), 0.93, 2.6) ** 0.7 : 0, boost = works ? BOOST.fixed(rpm) : BOOST.ungated(rpm);
      const pace = by * (0.5 + 2.6 * revs);
      flow("exhaust", pace, 0.95, EXHAUST);
      flow("drive", pace, 0.95 - 0.55 * open, EXHAUST);
      flow("tail", pace, 0.95, EXHAUST);
      flow("around", pace, open > 0.02 ? 0.2 + 0.75 * open : 0, EXHAUST);
      flow("in", pace, 0.3 + 0.26 * boost, COLOR.air);
      flow("charge", pace, 0.3 + 0.26 * boost, COLOR.air);
      spin("one", by * (0.8 + 7.5 * Math.min(1.45, boost)));
      const down = 26 * open;
      put(find("valve"), `translate(0 ${down.toFixed(2)})`);
      put(find("spring"), `translate(140 ${(388 + down).toFixed(2)}) scale(1 ${((44 - down) / 44).toFixed(4)})`);
      find("pressed").setAttribute("d", `M104 362H176V${(382 + down).toFixed(2)}H104Z`);
      find("pressed").setAttribute("fill", blend("#14222a", COLOR.air, 0.75 * clamp(boost)));
    });
  };

  /* ---------- Superchargers. Their shapes and air come from js/blowers.js ---------- */
  // Degrees the rotors have turned, one count for all drawings of a stage. 37800 is a whole number
  // of rounds for every pattern that repeats.
  const counts = new WeakMap();
  const turnsOf = (el) => {
    const stage = stageOf(el), step = clock();
    if (!counts.has(stage)) {
      let last = null, turned = 0;
      counts.set(stage, (a) => {
        if (a !== last) turned = (turned + step(a) * (0.3 + 1.9 * rpmOf(stage) / 6500) * Number(stage.dataset.spin ?? 1)) % 37800;
        last = a;
        return turned;
      });
    }
    return counts.get(stage);
  };
  const machine = (canvas) => seen(canvas, Blowers.view3d(canvas, rpmOf, turnsOf(canvas)));
  const outline = (points, scale) => "M" + points.map(([x, y]) => `${(x * scale).toFixed(2)} ${(-y * scale).toFixed(2)}`).join("L") + "Z";

  // Both cut open and seen from the front. All sums use the 3D models' angles: 0 where the rotors meet, over the
  // top and round the outside. Each entry gives the middle of a pocket, how far it has come and how it is squeezed.
  // Journey: 0 to 1 takes air in, 1 to 2 sealed, 2 to 3 open to the engine.
  const SLICE = 70; // the twin-screw is cut a third of the way back, so its pockets are 70 degrees ahead there
  const JOURNEY = {
    roots: (t) => { const m = (t + 330) % 360 + 30; return { m, share: span(m, 30, 134) + span(m, 134, 226) + span(m, 226, 330) }; },
    screw: (t) => {
      const m = (t + SLICE + 350) % 360 + 10, at = m - SLICE, { seals, opens } = Blowers.SCREW;
      return { m, share: span(at, SLICE - 130, seals) + span(at, seals, opens) + span(at, opens, 360 - SLICE) };
    },
  };
  const PRESSED = { cold: "#2f6f9f", hot: "#b85a38" };
  const frontView = (svg) => {
    const find = finder(svg), turns = turnsOf(svg), twin = svg.dataset.blower === "screw", { ROOTS, SCREW } = Blowers;
    const scale = twin ? 11.5 : 10, apart = twin ? SCREW.apart : ROOTS.pitch, radius = [twin ? SCREW.leftBore : ROOTS.bore, twin ? SCREW.bore : ROOTS.bore];
    const room = outline(Blowers.bores(twin ? { apart, bore: SCREW.bore, leftBore: SCREW.leftBore } : { apart, bore: ROOTS.bore }, ROOTS.slot, !twin, !twin, 15).points, scale);
    svg.querySelectorAll('[data-move="room"]').forEach((el) => el.setAttribute("d", room));
    find("left").querySelector("path").setAttribute("d", outline(twin ? Blowers.maleOutline : Blowers.rootsOutline, scale));
    find("right").querySelector("path").setAttribute("d", outline(twin ? Blowers.femaleOutline : Blowers.rootsOutline, scale));
    const sectors = [0, 1].map((side) => Array.from({ length: twin ? 7 : 3 }, () => find(`pockets-${side}`).appendChild(document.createElementNS(SVG, "path"))));
    // side: 0 left, 1 right
    const point = (side, r, deg) => [(side ? 1 : -1) * (apart - r * Math.cos(rad(deg))) * scale, -r * Math.sin(rad(deg)) * scale];
    const sector = (el, side, middle, half, hot, followed) => {
      const from = Math.max(0, middle - half), to = Math.min(360, middle + half);
      el.style.display = to > from ? "" : "none";
      if (to <= from) return;
      const arc = Array.from({ length: 21 }, (_, i) => point(side, radius[side], from + (to - from) * i / 20));
      el.setAttribute("d", "M" + [[(side ? 1 : -1) * apart * scale, 0], ...arc].map((p) => p.map((v) => v.toFixed(1)).join(" ")).join("L") + "Z");
      el.setAttribute("fill", blend(PRESSED.cold, PRESSED.hot, hot));
      el.setAttribute("opacity", followed ? 1 : 0.3);
    };
    const PER = twin ? 16 : 20, dots = makeDots(find("dots"), twin ? 12 * PER : 10 * PER), hash = (i, k) => ((i + 0.5) * k) % 1;
    dots.forEach((dot) => dot.el.setAttribute("r", 2.7));
    const warm = (hot) => blend(COLOR.air, "#ff9a5c", hot);
    const squeezed = (at) => (Blowers.squeeze(at) - 1) / (Blowers.squeeze(SCREW.opens) - 1);
    const own = (m) => 360 - (360 - m) * 2 / 3; // the female rotor turns slower
    return seen(svg, (a) => {
      const t = turns(a), { m } = JOURNEY[twin ? "screw" : "roots"](t);
      if (!twin) {
        put(find("left"), `translate(${-apart * scale} 0) rotate(${-(t + 30)})`);
        put(find("right"), `translate(${apart * scale} 0) rotate(${t - 30})`);
        [0, 1].forEach((side) => sectors[side].forEach((el, k) => {
          const middle = (t + 120 * k + 60 * side) % 360;
          sector(el, side, middle, 60, span(middle, 226, 250), !side && Math.abs(middle - m % 360) < 1);
        }));
        dots.forEach((dot, i) => {
          const n = Math.floor(i / 10), bit = Blowers.rootsAir(t, { side: i % 2 ? 1 : -1, pocket: Math.floor(i / 2) % 5, off: (hash(n, 0.7549) - 0.5) * 50, r: 4.75 + 1.15 * hash(n, 0.5698), s: 0, lane: hash(i, 0.4142) * 2 - 1, back: n >= PER - 6 }, 0);
          if (!bit) return placeDot(dot, [0, 0], COLOR.air, 0);
          placeDot(dot, [bit.p[0] * scale, -bit.p[1] * scale], bit.back ? "#ffffff" : warm(bit.hot), bit.show ?? 1);
        });
        return;
      }
      put(find("left"), `translate(${-apart * scale} 0) rotate(${-(t + 45 + SLICE)})`);
      put(find("right"), `translate(${apart * scale} 0) rotate(${(t + SLICE) * 2 / 3 - 90})`);
      const places = [
        Array.from({ length: 5 }, (_, k) => (t + SLICE + 20 + 90 * k) % 450 - 20),
        Array.from({ length: 7 }, (_, k) => (t + SLICE - 45 + 200 + 90 * k) % 630 - 200),
      ];
      sectors.forEach((list, side) => list.forEach((el, k) => {
        const middle = places[side][k];
        if (middle === undefined) return sector(el, side, 400, 0);
        sector(el, side, side ? own(middle) : middle, side ? 30 : 45, squeezed(middle - SLICE), Math.abs(middle - (side ? m - 45 : m)) < 1);
      }));
      // Air comes in from behind and leaves towards you, so the dots grow on their way
      dots.forEach((dot, i) => {
        const side = i % 12 < 5 ? 0 : 1, middle = places[side][side ? i % 12 - 5 : i % 12], n = Math.floor(i / 12), at = middle - SLICE;
        const deg = side ? own(middle) : middle, start = side ? own(-180) : 0, dense = 0.55 * Blowers.squeeze(at), gone = span(at, SCREW.opens + 25, 360 - SLICE);
        const off = (hash(n, 0.7549) * 2 - 1) * (side ? 14 : 18) * (1 - 0.7 * gone), r = 4.5 + (side ? 1.2 : 1.6) * hash(n, 0.5698);
        dot.el.setAttribute("r", 2 + 0.7 * span(deg, start + 15, start + 80) + 1.3 * gone);
        placeDot(dot, point(side, r, deg + off), warm(squeezed(at)), hash(n, 0.618) < dense ? span(deg, start + 15, start + 60) * (1 - span(at, 255, 288)) : 0);
      });
    });
  };

  // How big the followed pocket is and the pressure in it, on its way through
  const pocketGraph = (svg) => {
    const find = finder(svg), turns = turnsOf(svg), { seals, opens } = Blowers.SCREW, lanes = { size: [112, 34], press: [252, 172] };
    const at = (share) => seals + (share - 1) * (opens - seals), ease = (t) => t * t * (3 - 2 * t);
    const filled = (share) => ease(clamp(share)), left = Blowers.screwSize(opens);
    const LINES = {
      size: { roots: (u) => filled(u) * (1 - filled(u - 2)), screw: (u) => u < 1 ? filled(u) : u < 2 ? Blowers.screwSize(at(u)) : left * (1 - (u - 2)) },
      press: { roots: (u) => ease(span(u, 2, 2.23)), screw: (u) => u < 1 ? 0 : (Blowers.squeeze(at(Math.min(2, u))) - 1) / (Blowers.squeeze(opens) - 1) },
    };
    return seen(svg, (a) => {
      const t = turns(a), wide = svg.clientWidth || 700, x = (u) => 8 + u / 3 * (wide - 16), y = (lane, v) => lanes[lane][0] + (lanes[lane][1] - lanes[lane][0]) * v;
      svg.setAttribute("viewBox", `0 0 ${wide} 290`);
      find("grid").setAttribute("d", Object.values(lanes).flat().map((h) => `M8 ${h}H${wide - 8}`).join(""));
      find("split").setAttribute("d", [1, 2].map((u) => `M${x(u)} 26V258`).join(""));
      for (const lane in LINES) for (const name in LINES[lane]) {
        const { share } = JOURNEY[name](t), of = LINES[lane][name];
        find(`${lane}-${name}`).setAttribute("d", "M" + Array.from({ length: 151 }, (_, i) => `${x(i / 50).toFixed(1)} ${y(lane, of(i / 50)).toFixed(1)}`).join("L"));
        find(`${lane}-${name}-dot`).setAttribute("cx", x(share));
        find(`${lane}-${name}-dot`).setAttribute("cy", y(lane, of(share)));
      }
      svg.querySelectorAll("[data-share]").forEach((el) => { el.setAttribute("x", x(Number(el.dataset.share))); });
      svg.querySelectorAll(".tick").forEach((el) => el.setAttribute("x", wide - 10));
    });
  };

  // Air that leaves a Roots supercharger during one turn, with straight and with twisted lobes
  const outletGraph = (svg) => {
    const find = finder(svg), turns = turnsOf(svg), y = (v) => 138 - v * 94;
    return seen(svg, (a) => {
      const t = turns(a) % 360, wide = svg.clientWidth || 700, x = (deg) => 8 + deg / 360 * (wide - 16);
      svg.setAttribute("viewBox", `0 0 ${wide} 250`);
      find("grid").setAttribute("d", `M8 ${y(0)}H${wide - 8}`);
      for (const [name, twist] of [["straight", 0], ["twisted", 60]]) {
        const { flow } = Blowers.FLOWS[twist];
        find(name).setAttribute("d", "M" + Array.from({ length: 361 }, (_, i) => `${x(i).toFixed(1)} ${y(flow(i)).toFixed(1)}`).join("L"));
        find(name + "-dot").setAttribute("cx", x(t));
        find(name + "-dot").setAttribute("cy", y(flow(t)));
      }
      find("now").setAttribute("d", `M${x(t)} 22V228`);
      svg.querySelectorAll("[data-turned]").forEach((el) => el.setAttribute("x", x(Number(el.dataset.turned))));
    });
  };

  /* ---------- Foot down at 1,500 rpm ---------- */
  // Angles are time, 90 a second. While the driver cruises, a bypass valve lets the air go round, so there is no boost.
  const FLOOR = { down: 100, up: 640, from: 1500, to: 6500, there: 560 };
  const floored = (() => {
    const now = { fixed: 0, centrifugal: 0 }, list = [];
    for (let i = 0; i <= 720; i++) {
      const on = i >= FLOOR.down && i < FLOOR.up, rpm = FLOOR.from + (FLOOR.to - FLOOR.from) * span(i, FLOOR.down + 8, FLOOR.there) * (1 - span(i, FLOOR.up, 718));
      now.fixed += ((on ? BOOST.screw(rpm) : 0) - now.fixed) / 9;
      now.centrifugal += ((on ? BOOST.centrifugal(rpm) : 0) - now.centrifugal) / 9;
      list.push({ rpm, ...now });
    }
    return list;
  })();
  const flooredAt = (a) => floored[Math.round(a) % 720];
  const charge = (svg) => {
    const find = finder(svg), flow = streams(svg), step = clock(), spin = spinners(svg), out = outputs(stageOf(svg)), name = svg.dataset.blower, wheel = name === "centrifugal";
    if (!wheel) {
      const { pitch, bore, slot } = Blowers.ROOTS;
      svg.querySelectorAll('[data-move="room"]').forEach((el) => el.setAttribute("d", outline(Blowers.bores({ apart: pitch, bore }, slot, true, true, 14).points, 5.6)));
      ["left", "right"].forEach((side) => find(side).querySelector("path").setAttribute("d", outline(Blowers.rootsOutline, 5.6)));
    }
    let turned = 0;
    return (a) => {
      const by = step(a), now = flooredAt(a), revs = now.rpm / 6500, boost = now[name];
      out("boost-" + name, `${boost.toFixed(2)} bar`);
      if (!svg.getClientRects().length) return;
      turned = (turned + by * (0.4 + 3.4 * revs)) % 360;
      if (wheel) spin("wheel", by * (1 + 11 * revs));
      else {
        const { pitch } = Blowers.ROOTS;
        put(find("left"), `translate(${-pitch * 5.6} 0) rotate(${-(turned + 30)})`);
        put(find("right"), `translate(${pitch * 5.6} 0) rotate(${turned - 30})`);
      }
      const dense = 0.3 + 0.68 * clamp(boost), warm = blend(COLOR.air, "#ff9a5c", 0.8 * clamp(boost));
      flow("in", by * (0.3 + 1.6 * revs), 0.5, COLOR.air);
      flow("out", by * (0.3 + 1.6 * revs), dense, warm);
      flow("store", by * (0.15 + 0.6 * revs), dense, warm);
      find("store").setAttribute("fill", blend("#14222a", "#8a4a35", 0.85 * clamp(boost)));
    };
  };
  const floorGraph = (svg) => {
    const find = finder(svg), stage = stageOf(svg), out = outputs(stage), lanes = { rpm: [96, 26], boost: [250, 140] };
    const lines = { rpm: ["rpm", (p) => p.rpm / 6500], fixed: ["boost", (p) => p.fixed], centrifugal: ["boost", (p) => p.centrifugal] };
    const y = (lane, share) => lanes[lane][0] + (lanes[lane][1] - lanes[lane][0]) * share;
    return (a) => {
      const now = flooredAt(a);
      out("revs-now", `${(Math.round(now.rpm / 50) * 50).toLocaleString("en")} rpm`);
      if (!svg.getClientRects().length) return;
      const wide = svg.clientWidth || 700, x = (i) => 8 + i / 720 * (wide - 16);
      svg.setAttribute("viewBox", `0 0 ${wide} 276`);
      find("grid").setAttribute("d", Object.values(lanes).flat().map((h) => `M8 ${h}H${wide - 8}`).join(""));
      find("pedal").setAttribute("d", `M${x(FLOOR.down)} 26H${x(FLOOR.up)}V250H${x(FLOOR.down)}Z`);
      for (const name in lines) {
        const [lane, of] = lines[name];
        find(name).setAttribute("d", "M" + floored.filter((_, i) => i % 3 === 0).map((p, i) => `${x(i * 3).toFixed(1)} ${y(lane, of(p)).toFixed(1)}`).join("L"));
        find(name + "-dot").setAttribute("cx", x(a));
        find(name + "-dot").setAttribute("cy", y(lane, of(now)));
      }
      find("now").setAttribute("d", `M${x(a)} 22V254`);
      svg.querySelectorAll("[data-second]").forEach((t) => t.setAttribute("x", x(FLOOR.down + Number(t.dataset.second) * 90)));
      svg.querySelectorAll(".tick").forEach((t) => t.setAttribute("x", wide - 10));
      svg.querySelectorAll("[data-from-left]").forEach((t) => t.setAttribute("x", x(Number(t.dataset.fromLeft))));
    };
  };

  // Litres of outside air for each turn of a 2-litre engine. It swallows 1 litre without boost.
  const perTurn = (list) => {
    const stage = stageOf(list), out = outputs(stage), bars = [...list.querySelectorAll("[data-litres]")], MOST = 2.1;
    const draw = () => bars.forEach((bar) => {
      const { litres: name } = bar.dataset, litres = name === "engine" ? 1 : 1 + BOOST[name](rpmOf(list));
      bar.style.setProperty("--full", `${(litres / MOST * 100).toFixed(1)}%`);
      bar.style.setProperty("--one", `${(100 / MOST).toFixed(1)}%`);
      out("litres-" + name, `${litres.toFixed(2)} L`);
    });
    stage.addEventListener("redraw", draw);
    draw();
    return () => {};
  };

  /* ---------- Boost against engine speed ---------- */
  const boostGraph = (svg) => {
    const find = finder(svg), stage = stageOf(svg), names = svg.dataset.lines.split(" "), top = Number(svg.dataset.top), height = 250;
    const FROM = 1000, TO = 6500, out = outputs(stage), slider = stage.querySelector('[data-set="rpm"]');
    const lines = Object.fromEntries(names.map((n) => [n, find(n)])), dots = Object.fromEntries(names.map((n) => [n, find(n + "-dot")]));
    const draw = () => {
      const wide = svg.clientWidth || 600, left = 46, x = (r) => left + (r - FROM) / (TO - FROM) * (wide - left - 14), y = (b) => 214 - b / top * 190;
      const rpm = rpmOf(svg), chosen = svg.dataset.by && stage.dataset[svg.dataset.by];
      svg.setAttribute("viewBox", `0 0 ${wide} ${height}`);
      const marks = [...svg.querySelectorAll("[data-bar]")];
      find("grid").setAttribute("d", marks.map((t) => `M${left} ${y(t.dataset.bar)}H${wide - 14}`).join(""));
      marks.forEach((t) => { t.setAttribute("x", 2); t.setAttribute("y", y(t.dataset.bar) + 5); });
      svg.querySelectorAll("[data-rev]").forEach((t) => { t.setAttribute("x", x(t.dataset.rev)); t.setAttribute("y", 240); });
      names.forEach((name) => {
        const on = !chosen || name === chosen;
        lines[name].setAttribute("d", "M" + Array.from({ length: 111 }, (_, i) => FROM + i * 50).map((r) => `${x(r).toFixed(1)} ${y(BOOST[name](r)).toFixed(1)}`).join("L"));
        lines[name].classList.toggle("is-faint", !on);
        dots[name].setAttribute("cx", x(rpm));
        dots[name].setAttribute("cy", y(BOOST[name](rpm)));
        dots[name].style.display = on ? "" : "none";
        out(name, `${BOOST[name](rpm).toFixed(2)} bar`);
        if (on && chosen) out("chosen", `${BOOST[name](rpm).toFixed(2)} bar`);
      });
      if (chosen) lines[chosen].parentNode.append(lines[chosen]); // on top of the others
      svg.querySelectorAll("[data-beside]").forEach((t) => {
        const [name, r, up] = t.dataset.beside.split(" ");
        t.setAttribute("x", x(Number(r)));
        t.setAttribute("y", y(BOOST[name](Number(r))) - Number(up));
      });
      find("now").setAttribute("d", `M${x(rpm)} 20V218`);
    };
    const move = (e) => {
      const box = svg.getBoundingClientRect();
      slider.value = FROM + clamp((e.clientX - box.left - 46) / (box.width - 60)) * (TO - FROM);
      slider.dispatchEvent(new Event("input", { bubbles: true }));
    };
    svg.addEventListener("pointerdown", (e) => { svg.setPointerCapture(e.pointerId); move(e); });
    svg.addEventListener("pointermove", (e) => { if (e.buttons) move(e); });
    new ResizeObserver(draw).observe(svg);
    stage.addEventListener("redraw", draw);
    draw();
    return () => {}; // the curves only change with the settings
  };

  /* ---------- Sliders and buttons that change a drawing ---------- */
  // A slider [data-set="rpm"] and buttons [data-choose="rpm:2000"] write to the stage's data-rpm.
  // [data-when="type:twin switched"] shows only for those values, and [data-about] swaps the text.
  function outputs(stage) {
    const found = {};
    return (name, text) => (found[name] ??= [...stage.querySelectorAll(`[data-out="${name}"]`)]).forEach((el) => { if (el.textContent !== text) el.textContent = text; });
  }
  const settings = (panel) => {
    const stage = stageOf(panel), sliders = [...stage.querySelectorAll("[data-set]")], chips = [...stage.querySelectorAll("[data-choose]")], out = outputs(stage);
    const matches = (el, name) => { const [key, values] = el.dataset[name].split(":"); return values.split(" ").includes(stage.dataset[key]); };
    const show = () => {
      sliders.forEach((s) => { s.value = stage.dataset[s.dataset.set]; });
      chips.forEach((c) => { if (!c.dataset.range) c.setAttribute("aria-pressed", matches(c, "choose")); });
      stage.querySelectorAll("[data-when]").forEach((el) => { el.style.display = matches(el, "when") ? "" : "none"; });
      stage.querySelectorAll("[data-about]").forEach((el) => el.classList.toggle("is-on", matches(el, "about")));
      if (stage.dataset.rpm) out("rpm", `${Number(stage.dataset.rpm).toLocaleString("en")} rpm`);
      stage.querySelectorAll("[data-range]").forEach((el) => {
        const [from, to] = el.dataset.range.split(" "), on = stage.dataset.rpm >= Number(from) && stage.dataset.rpm < Number(to);
        if (on) el.setAttribute("aria-current", "step");
        else el.removeAttribute("aria-current");
      });
      const { setup } = stage.dataset;
      if (setup) {
        const rpm = Number(stage.dataset.rpm), says = SETUPS[setup]?.(rpm) ?? {};
        out("total", `${(BOOST[setup] ?? BOOST.fixed)(rpm).toFixed(1)} bar`);
        for (const name in says) out(name, says[name]);
      }
      if (!stage.dataset.boost) return;
      const boost = Number(stage.dataset.boost), hot = squeezedTo(boost), cold = cooledTo(hot);
      const full = gramsIn(1 + boost, cold), warm = gramsIn(1 + boost, hot);
      out("boost", `${boost.toFixed(1)} bar`);
      out("hot", `${Math.round(hot)} °C`);
      out("cold", `${Math.round(cold)} °C`);
      out("denser", `${Math.round((full / warm - 1) * 100)}% more air`);
    };
    const set = (name, value) => { stage.dataset[name] = value; show(); stage.dispatchEvent(new Event("redraw")); };
    sliders.forEach((s) => s.addEventListener("input", () => set(s.dataset.set, s.value)));
    chips.forEach((c) => c.addEventListener("click", () => set(...c.dataset.choose.split(":"))));
    show();
    return () => {};
  };

  return {
    kinds: {
      "boost-map": boostMap, "press-graph": pressGraph, "dump-valve": dumpValve, cooler,
      "rev-meter": revMeter, parcel, "anti-lag": antiLag, "lag-graph": lagGraph,
      turbine, manifold, wastegate, "boost-graph": boostGraph,
      machine, "front-view": frontView, "pocket-graph": pocketGraph, "outlet-graph": outletGraph,
      charge, "floor-graph": floorGraph, "per-turn": perTurn,
    },
    panels: { settings },
  };
};
