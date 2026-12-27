// Drawings and sums for flywheel.html. js/engine-animation.js hands over its helpers and runs what this returns.
// The sums are for a small petrol engine, 0.4 litres a cylinder, at about half throttle and a steady load.
const flywheelDrawings = ({ rad, clamp, span, finder, put, crankType }) => {
  const stageOf = (el) => el.closest(".stage");
  const smooth = (t) => t * t * (3 - 2 * t);
  const whole = (n) => Math.round(n).toLocaleString("en");
  const outputs = (stage) => {
    const outs = {};
    stage.querySelectorAll("[data-out]").forEach((el) => { (outs[el.dataset.out] ??= []).push(el); });
    return (name, text) => outs[name]?.forEach((el) => { if (el.textContent !== text) el.textContent = text; });
  };

  /* ---------- The push of the pistons ---------- */
  const THROW = 0.04, ROD = THROW * 3.4, BORE = Math.PI * 0.04 ** 2, HEAD = BORE * 2 * THROW / 9.5; // metres
  const fallen = (a) => { const s = Math.sin(rad(a)); return THROW * (1 - Math.cos(rad(a))) + ROD - Math.sqrt(ROD ** 2 - (THROW * s) ** 2); };
  const roomAt = (a) => HEAD + BORE * fallen(a);
  const squeezed = (a) => 0.6 * (roomAt(180) / roomAt(a)) ** 1.3;
  const pressure = (a) => a < 180 ? squeezed(a) * (1 + 3.2 * smooth(span(a, -6, 26))) : a < 360 ? 1.05 : a < 540 ? 0.6 : squeezed(a);
  // Newton metres on the crank from one cylinder, per degree since it fired
  const single = Array.from({ length: 720 }, (_, a) => (pressure(a) - 1) * 1e5 * BORE * (fallen(a + 0.5) - fallen(a - 0.5)) / rad(1));
  const average = (list) => list.reduce((sum, v) => sum + v, 0) / list.length;
  const engineOf = (cylinders) => {
    const push = single.map((_, a) => Array.from({ length: cylinders }, (_, k) => single[(a + k * 720 / cylinders) % 720]).reduce((p, q) => p + q));
    const mean = average(push);
    let sum = 0;
    const extra = push.map((t) => sum += (t - mean) * rad(1)), middle = average(extra);
    return { push, mean, extra: extra.map((e) => e - middle) }; // extra: joules above or below the average
  };
  const ENGINES = { 1: engineOf(1), 4: engineOf(4) };
  const inertia = (cylinders, kg) => (cylinders === 1 ? 0.03 : 0.04) + 0.0118 * kg; // crank, then the flywheel

  // The speed through two turns, as a share of the average. Without enough stored energy the crank stops
  // on its way up to the next power stroke. at(a) turns even time, 0 to 720, into the crank angle.
  const runs = new Map();
  const runOf = (stage) => {
    const { cyl, kg, rpm } = stage.dataset, key = `${cyl} ${kg} ${rpm}`;
    if (runs.has(key)) return runs.get(key);
    const engine = ENGINES[cyl], turning = Number(rpm) * Math.PI / 30, J = inertia(Number(cyl), Number(kg));
    const energy = engine.extra.map((e) => 1 + 2 * e / J / turning ** 2), speed = energy.map((e) => Math.sqrt(Math.max(0, e)));
    const stalls = Math.min(...energy) <= 0;
    let start = 0, end = 720;
    if (stalls) {
      while (energy[start] <= 0) start++;
      end = start;
      while (end < 720 && energy[end] > 0) end++;
    }
    const time = [0];
    for (let a = start; a < end; a++) time.push(time.at(-1) + 1 / Math.max(0.06, speed[a]));
    const moving = stalls ? 520 : 720, all = time.at(-1); // a stalled crank stands still for the rest of the time
    const at = (even) => {
      const t = Math.min(1, even / moving) * all;
      let low = 0, high = time.length - 1;
      while (high - low > 1) { const half = (low + high) >> 1; if (time[half] <= t) low = half; else high = half; }
      return start + low + clamp((t - time[low]) / (time[high] - time[low]));
    };
    const evenAt = (angle) => {
      const i = Math.max(0, Math.min(time.length - 1.001, angle - start)), k = Math.floor(i);
      return (time[k] + (time[k + 1] - time[k]) * (i - k)) / all * moving;
    };
    const run = { ...engine, energy, speed, stalls, start, end, at, evenAt, moving };
    if (runs.size > 60) runs.clear();
    runs.set(key, run);
    return run;
  };
  const storing = (run, a) => run.push[Math.floor(a) % 720] > run.mean;

  // The engine from the side, with the flywheel on its back end
  const pulseEngine = (svg) => {
    const stage = stageOf(svg), pose = crankType(svg), find = finder(svg);
    return (even) => {
      if (svg.dataset.for !== stage.dataset.cyl) return;
      const kg = Number(stage.dataset.kg), wide = kg * 2;
      pose(runOf(stage).at(even % 720));
      find("disc").setAttribute("d", kg ? `M330 120h${wide}v192h-${wide}Z` : "");
      find("teeth").setAttribute("d", kg ? `M330 114h${Math.min(wide, 10)}v6h-${Math.min(wide, 10)}zM330 312h${Math.min(wide, 10)}v6h-${Math.min(wide, 10)}z` : "");
    };
  };

  const gear = (teeth, root, tip, wide = 0.13) => Array.from({ length: teeth * 4 }, (_, i) => {
    const r = i % 4 === 1 || i % 4 === 2 ? tip : root, a = ((i >> 2) + [-0.27, -wide, wide, 0.27][i % 4]) / teeth * 2 * Math.PI;
    return `${i ? "L" : "M"}${(r * Math.sin(a)).toFixed(2)} ${(-r * Math.cos(a)).toFixed(2)}`;
  }).join("") + "Z";
  const spot = (r, deg) => `${(r * Math.sin(rad(deg))).toFixed(2)} ${(-r * Math.cos(rad(deg))).toFixed(2)}`;
  const sweep = (r, from, to) => `M${spot(r, from)}A${r} ${r} 0 ${to - from > 180 ? 1 : 0} 1 ${spot(r, to)}`;
  const block = (inner, outer, from, to) => `${sweep(outer, from, to)}L${spot(inner, to)}A${inner} ${inner} 0 ${to - from > 180 ? 1 : 0} 0 ${spot(inner, from)}Z`;

  // The flywheel from behind the engine's front, and a ring that shows how much energy it holds
  const store = (svg) => {
    const stage = stageOf(svg), find = finder(svg);
    find("teeth").setAttribute("d", gear(120, 106, 111));
    return (even) => {
      const run = runOf(stage), a = run.at(even % 720), held = run.energy[Math.floor(a) % 720];
      const stopped = run.stalls && even % 720 >= run.moving, full = clamp(held / 1.6) * 340;
      put(find("wheel"), `translate(150 150) rotate(${a})`);
      find("disc").style.opacity = Number(stage.dataset.kg) ? 1 : 0.25;
      find("held").setAttribute("d", full > 0.5 && !stopped ? sweep(133, 10, 10 + full) : "");
      find("held").classList.toggle("is-giving", !storing(run, a));
    };
  };

  // Push and speed against crank angle, one above the other
  const pulseGraph = (svg) => {
    const stage = stageOf(svg), find = finder(svg), ticks = [...svg.querySelectorAll("[data-tick]")];
    const PUSH = { top: 34, low: 168, from: -90, to: 330 }, SPEED = { top: 214, low: 318, from: 0, to: 1.6 }, HEIGHT = 344;
    const yOf = (lane, v) => lane.low - (Math.max(lane.from, Math.min(lane.to, v)) - lane.from) / (lane.to - lane.from) * (lane.low - lane.top);
    let drawn = "";
    const width = () => svg.clientWidth || 900, x = (a) => 8 + a / 720 * (width() - 16);
    const line = (list, lane, from = 0, to = 720) => {
      const points = [];
      for (let a = from; a < to; a += 3) points.push(`${x(a).toFixed(1)} ${yOf(lane, list[a]).toFixed(1)}`);
      points.push(`${x(to).toFixed(1)} ${yOf(lane, list[to % 720]).toFixed(1)}`);
      return points.length > 1 ? "M" + points.join("L") : "";
    };
    const between = (list, level, pick) => { // the area between the push and its average, above or below
      const y = yOf(PUSH, level);
      return line(list.map((v) => pick(v, level)), PUSH) + `V${y}H${x(0)}Z`;
    };
    const scrub = (e) => {
      const box = svg.getBoundingClientRect();
      const a = clamp((e.clientX - box.left - 8) / (box.width - 16)) * 719;
      stage.dispatchEvent(new CustomEvent("turn", { detail: Math.min(719.9, runOf(stage).evenAt(a)) }));
    };
    svg.addEventListener("pointerdown", (e) => { svg.setPointerCapture(e.pointerId); scrub(e); });
    svg.addEventListener("pointermove", (e) => { if (e.buttons) scrub(e); });
    new ResizeObserver(() => stage.dispatchEvent(new Event("redraw"))).observe(svg);
    return (even) => {
      const run = runOf(stage), { cyl, kg, rpm } = stage.dataset, key = [width(), cyl, kg, rpm].join();
      if (drawn !== key) {
        drawn = key;
        svg.setAttribute("viewBox", `0 0 ${width()} ${HEIGHT}`);
        find("grid").setAttribute("d", ticks.map((t) => `M${x(t.dataset.tick)} ${PUSH.top}V${PUSH.low}M${x(t.dataset.tick)} ${SPEED.top}V${SPEED.low}`).join(""));
        ticks.forEach((t) => { t.setAttribute("x", x(t.dataset.tick)); t.setAttribute("y", HEIGHT - 4); });
        find("push").setAttribute("d", line(run.push, PUSH));
        find("above").setAttribute("d", between(run.push, run.mean, Math.max));
        find("below").setAttribute("d", between(run.push, run.mean, Math.min));
        find("mean").setAttribute("d", `M${x(0)} ${yOf(PUSH, run.mean)}H${x(720)}`);
        find("speed").setAttribute("d", run.stalls ? line(run.speed, SPEED, run.start, run.end) + `V${SPEED.low}` : line(run.speed, SPEED));
        find("steady").setAttribute("d", `M${x(0)} ${yOf(SPEED, 1)}H${x(720)}`);
        find("stopped").setAttribute("d", `M${x(0)} ${SPEED.low}H${x(720)}`);
      }
      const a = run.at(even % 720), i = Math.floor(a) % 720;
      find("now").setAttribute("d", `M${x(a)} ${PUSH.top}V${PUSH.low}M${x(a)} ${SPEED.top}V${SPEED.low}`);
      [["push-dot", PUSH, run.push[i]], ["speed-dot", SPEED, run.speed[i]]].forEach(([name, lane, v]) => {
        find(name).setAttribute("cx", x(a));
        find(name).setAttribute("cy", yOf(lane, v));
      });
    };
  };

  /* ---------- One disc against two ---------- */
  // Steady push plus six waves, the first one twice a turn. The springs and the discs answer each wave separately.
  const WAVES = [1, 2, 3, 4, 5, 6].map((h) => {
    const part = (f) => average(ENGINES[4].push.map((t, a) => 2 * t * f(rad(2 * h * a))));
    return { h: 2 * h, push: [part(Math.cos), -part(Math.sin)] };
  });
  const SOLID = 0.165, FIRST = 0.1, SECOND = 0.08, SPRING = 200, GREASE = 2.5; // kg m², Nm per radian, Nm s
  const times = (p, q) => [p[0] * q[0] - p[1] * q[1], p[0] * q[1] + p[1] * q[0]];
  const over = (p, q) => { const d = q[0] ** 2 + q[1] ** 2; return [(p[0] * q[0] + p[1] * q[1]) / d, (p[1] * q[0] - p[0] * q[1]) / d]; };
  const TWIST = ENGINES[4].mean / SPRING * 180 / Math.PI; // how far the steady push squeezes the springs, in degrees
  const wobbles = new Map();
  const wobbleAt = (rpm) => {
    if (wobbles.has(rpm)) return wobbles.get(rpm);
    const turning = rpm * Math.PI / 30, parts = { solid: [], first: [], second: [] };
    WAVES.forEach(({ h, push }) => {
      const w = h * turning, joint = [SPRING, w * GREASE], passed = over(joint, [SPRING - SECOND * w * w, w * GREASE]);
      const back = times(joint, passed), first = over(push, [SPRING - FIRST * w * w - back[0], w * GREASE - back[1]]);
      parts.solid.push([h, [-push[0] / (SOLID * w * w), -push[1] / (SOLID * w * w)]]);
      parts.first.push([h, first]);
      parts.second.push([h, times(first, passed)]);
    });
    const result = {};
    for (const [name, waves] of Object.entries(parts)) {
      // Degrees ahead of or behind a steady turn
      const lead = (a) => waves.reduce((sum, [h, [p, q]]) => sum + p * Math.cos(rad(h * a)) - q * Math.sin(rad(h * a)), 0) * 180 / Math.PI;
      const pace = Array.from({ length: 90 }, (_, i) => waves.reduce((sum, [h, [p, q]]) => sum - h * (p * Math.sin(rad(h * i * 2)) + q * Math.cos(rad(h * i * 2))), 0));
      result[name] = { lead, swing: (Math.max(...pace) - Math.min(...pace)) / 2 * 100 }; // percent either side of the average
    }
    wobbles.set(rpm, result);
    return result;
  };

  const oneDisc = (svg) => {
    const stage = stageOf(svg), find = finder(svg);
    find("teeth").setAttribute("d", gear(120, 134, 140));
    return (a) => {
      const base = stage.dataset.view === "spin" ? a % 360 : 0;
      put(find("disc"), `translate(150 150) rotate(${base + wobbleAt(Number(stage.dataset.rpm)).solid.lead(a)})`);
      put(find("steady"), `translate(150 150) rotate(${base})`);
    };
  };

  const twoDiscs = (svg) => {
    const stage = stageOf(svg), find = finder(svg), springs = [0, 180].map((side) => find("spring-" + side));
    find("teeth").setAttribute("d", gear(120, 134, 140));
    find("stops").setAttribute("d", [0, 180].map((at) => block(82, 121, at - 7, at + 7)).join(""));
    find("wings").setAttribute("d", [0, 180].map((at) => block(72, 113, at - 5, at + 5)).join(""));
    const coil = (from, to) => Array.from({ length: 45 }, (_, i) => `${i ? "L" : "M"}${spot(i === 0 || i === 44 ? 101 : i % 2 ? 113 : 89, from + (to - from) * i / 44)}`).join("");
    return (a) => {
      const base = stage.dataset.view === "spin" ? a % 360 : 0, { first, second } = wobbleAt(Number(stage.dataset.rpm));
      const one = base + first.lead(a), two = base - TWIST + second.lead(a);
      put(find("first"), `translate(150 150) rotate(${one})`);
      put(find("second"), `translate(150 150) rotate(${two})`);
      put(find("steady"), `translate(150 150) rotate(${base})`);
      put(find("steady-two"), `translate(150 150) rotate(${base - TWIST})`);
      // Each spring is held between a stop on the first disc and the next wing of the second one
      springs.forEach((spring, i) => spring.setAttribute("d", coil(one + i * 180 + 8, two + i * 180 + 173)));
    };
  };

  const shakeGraph = (svg) => {
    const stage = stageOf(svg), find = finder(svg), ticks = [...svg.querySelectorAll("[data-rpm]")], levels = [...svg.querySelectorAll("[data-level]")];
    const TOP = 34, LOW = 236, HEIGHT = 262, FROM = 300, TO = 3000, MOST = 45;
    const width = () => svg.clientWidth || 900, x = (rpm) => 48 + (rpm - FROM) / (TO - FROM) * (width() - 62);
    const y = (swing) => LOW - Math.min(MOST, swing) / MOST * (LOW - TOP);
    const line = (name) => {
      const points = [];
      for (let rpm = FROM; rpm <= TO; rpm += 25) {
        const { swing } = wobbleAt(rpm)[name];
        if (swing <= MOST) points.push(`${x(rpm).toFixed(1)} ${y(swing).toFixed(1)}`);
      }
      return "M" + points.join("L");
    };
    let drawn = 0;
    const scrub = (e) => {
      const box = svg.getBoundingClientRect(), slider = stage.querySelector("[data-set=rpm]");
      slider.value = FROM + clamp((e.clientX - box.left - 48) / (box.width - 62)) * (TO - FROM);
      slider.dispatchEvent(new Event("input"));
    };
    svg.addEventListener("pointerdown", (e) => { svg.setPointerCapture(e.pointerId); scrub(e); });
    svg.addEventListener("pointermove", (e) => { if (e.buttons) scrub(e); });
    new ResizeObserver(() => stage.dispatchEvent(new Event("redraw"))).observe(svg);
    return () => {
      if (drawn !== width()) {
        drawn = width();
        svg.setAttribute("viewBox", `0 0 ${drawn} ${HEIGHT}`);
        find("idle").setAttribute("d", `M${x(700)} ${TOP}H${x(900)}V${LOW}H${x(700)}Z`);
        find("idle-name").setAttribute("x", x(800));
        find("grid").setAttribute("d", levels.map((t) => `M${x(FROM)} ${y(t.dataset.level)}H${x(TO)}`).join(""));
        ticks.forEach((t) => { t.setAttribute("x", x(t.dataset.rpm)); t.setAttribute("y", HEIGHT - 6); });
        levels.forEach((t) => { t.setAttribute("x", 40); t.setAttribute("y", y(t.dataset.level) + 5); });
        find("solid").setAttribute("d", line("solid"));
        find("second").setAttribute("d", line("second"));
      }
      const rpm = Number(stage.dataset.rpm), all = wobbleAt(rpm);
      find("now").setAttribute("d", `M${x(rpm)} ${TOP}V${LOW}`);
      ["solid", "second"].forEach((name) => {
        const dot = find(name + "-dot");
        dot.setAttribute("cx", x(rpm));
        dot.setAttribute("cy", y(all[name].swing));
      });
    };
  };

  /* ---------- Starting the engine ---------- */
  // Even time, 0 to 720: the pinion slides in, turns the flywheel, the engine fires, the pinion slides out
  const START = { in: [20, 110], turn: 130, fire: 420, out: [560, 620] };
  const pace = (t) => t < START.turn ? 0 : t < START.fire ? 0.6 * smooth(span(t, START.turn, START.turn + 40)) : 0.6 + 1.1 * smooth(span(t, START.fire, 560));
  const turned = [0];
  for (let t = 0; t < 720; t++) turned.push(turned[t] + pace(t));
  const starting = (t) => {
    const i = Math.floor(t), wheel = turned[i] + (turned[i + 1] - turned[i]) * (t - i);
    const meshed = smooth(span(t, ...START.in)) * (1 - smooth(span(t, ...START.out)));
    // Out of the teeth, the pinion soon stands still
    const last = START.out[0] + 12, pinion = t < last ? wheel : turned[last] + 9 * smooth(span(t, last, 640));
    return { wheel, meshed, pinion: -12 * pinion };
  };
  const starterFace = (svg) => {
    const find = finder(svg);
    find("teeth").setAttribute("d", gear(120, 146, 153, 0.17));
    find("pinion").setAttribute("d", gear(10, 10, 16, 0.18));
    return (a) => {
      const { wheel, meshed, pinion } = starting(a % 720);
      put(find("wheel"), `translate(180 170) rotate(${wheel})`);
      // At the bottom, a tooth of the ring points down and a gap of the pinion points up
      put(find("small"), `translate(180 333) rotate(${pinion + 18})`);
      find("small").style.opacity = 0.35 + 0.65 * smooth(span(meshed, 0.4, 0.9));
    };
  };
  const starterSide = (svg) => {
    const find = finder(svg);
    find("ring").setAttribute("d", Array.from({ length: 41 }, (_, i) => `M250 ${(170 - 150 * Math.cos(Math.PI * i / 40)).toFixed(1)}h16`).join(""));
    return (a) => {
      const { meshed } = starting(a % 720), out = 32 * meshed, pulled = 14 * meshed;
      put(find("pinion"), `translate(${out} 0)`);
      put(find("plunger"), `translate(${-pulled} 0)`);
      find("lever").setAttribute("d", `M${160 - pulled} 284L${190 + out} 326`);
      find("solenoid").classList.toggle("is-live", a % 720 > 10 && a % 720 < START.out[0]);
      find("motor").classList.toggle("is-live", a % 720 > START.turn && a % 720 < START.out[0]);
    };
  };

  /* ---------- Buttons, sliders and the lines of text that follow them ---------- */
  const TELLS = {
    pulses: (stage, out, even) => {
      const run = runOf(stage), { kg, rpm } = stage.dataset, a = run.at(even % 720), i = Math.floor(a) % 720;
      out("kg", Number(kg) ? `${kg} kg` : "none");
      out("rpm", `${whole(rpm)} rpm`);
      const stopped = run.stalls && even % 720 >= run.moving, more = storing(run, a);
      out("speed", `${whole(stopped ? 0 : run.speed[i] * rpm)} rpm`);
      out("range", run.stalls ? "It stops" : `${whole(Math.min(...run.speed) * rpm)} to ${whole(Math.max(...run.speed) * rpm)} rpm`);
      out("now", stopped ? "The crank has stopped. There isn't enough energy left to squeeze the next charge. The engine stalls."
        : more ? "Pushing harder than the car needs. The flywheel speeds up and stores the extra."
          : "Pushing less than the car needs. The flywheel slows down and gives energy back.");
      stage.querySelector(".now-line").dataset.state = stopped ? "stopped" : more ? "storing" : "giving";
    },
    dual: (stage, out) => {
      const rpm = Number(stage.dataset.rpm), { solid, first, second } = wobbleAt(rpm), say = (n) => `±${n.toFixed(n < 0.1 ? 2 : 1)}%`;
      out("rpm", `${whole(rpm)} rpm`);
      out("solid", say(solid.swing));
      out("first", say(first.swing));
      out("second", say(second.swing));
      out("verdict", rpm < 425 ? "Down here the springs bounce in time with the pulses, so two discs shake more than one. The engine only passes through these speeds as it starts and stops."
        : `At this speed, the shake that reaches the gearbox is ${solid.swing / second.swing < 1.95 ? "a little smaller" : `about ${Math.round(solid.swing / second.swing)} times smaller`} with two discs.`);
    },
    start: (stage, out, even) => {
      const t = even % 720, { meshed } = starting(t), on = t > START.turn && t < START.out[0];
      const crank = t < START.fire ? 200 * smooth(span(t, START.turn, START.turn + 40)) : 200 + 700 * smooth(span(t, START.fire, 560));
      out("pinion", meshed > 0.97 ? "In the ring gear" : meshed < 0.03 ? "Out" : t < 300 ? "Sliding in" : "Sliding out");
      out("motor", `${whole(on ? 2400 * smooth(span(t, START.turn, START.turn + 40)) : 0)} rpm`);
      out("crank", `${whole(crank)} rpm`);
    },
  };
  const settings = (panel) => {
    const stage = stageOf(panel), sliders = [...stage.querySelectorAll("[data-set]")], chips = [...stage.querySelectorAll("[data-choose]")];
    const out = outputs(stage), tell = TELLS[stage.dataset.tells];
    const picked = (value) => { const [key, wanted] = value.split(":"); return stage.dataset[key] === wanted; };
    const show = () => {
      sliders.forEach((s) => { s.value = stage.dataset[s.dataset.set]; });
      chips.forEach((c) => c.setAttribute("aria-pressed", picked(c.dataset.choose)));
      stage.querySelectorAll("[data-when]").forEach((el) => { el.style.display = picked(el.dataset.when) ? "" : "none"; });
    };
    const set = (name, value) => { stage.dataset[name] = value; show(); stage.dispatchEvent(new Event("redraw")); };
    sliders.forEach((s) => s.addEventListener("input", () => set(s.dataset.set, s.value)));
    chips.forEach((c) => c.addEventListener("click", () => set(...c.dataset.choose.split(":"))));
    show();
    return (a) => tell?.(stage, out, a);
  };

  /* ---------- 3D: the crankshaft with its flywheel, and a dual mass flywheel that comes apart ---------- */
  // Engine side is +z, in centimetres, as in js/engine-model.js
  const crankWithFlywheel = () => ({
    camera: { yaw: 2.35, pitch: 0.3 }, middle: 0,
    rings: [[30, 1.7], [18.4, 7.2], [-22.7, 14.5], [-25.4, 14.5]],
    pieces: [crankPiece(), ...buildFlywheel().map(([id, color, shape]) => ({
      color, shape, name: id === "ring-gear" ? "Ring gear" : ([x, y, z]) => {
        const r = Math.hypot(x, y);
        return z < -24.5 && r > 7.3 && r < 12.3 ? "Clutch face" : r < 4.4 ? "Mounting bolts" : "Flywheel";
      },
    }))],
  });
  const dualMass = () => {
    const { arc, circle, teeth, hexagon, extrude, band, lathe, pipe, tube, move, join } = Solid;
    const sector = (inner, outer, at, half) => [...arc(0, 0, outer, at - half, at + half, 6), ...arc(0, 0, inner, at + half, at - half, 6)];
    const spring = (from, to) => tube(Array.from({ length: 22 * 10 + 1 }, (_, i) => {
      const at = rad(from + (to - from) * i / 220), round = i / 10 * 2 * Math.PI, r = 10.9 + 1.05 * Math.cos(round);
      return [r * Math.cos(at), r * Math.sin(at), -2.1 + 1.05 * Math.sin(round)];
    }), 0.24, 6);
    const bolts = (r, z) => join(circle(r, 6).map(([x, y]) => move(extrude("z", hexagon(0.6), z - 0.6, z), x, y, 0)));
    return {
      camera: { yaw: 2.3, pitch: 0.28 }, middle: -3,
      rings: [[0, 14.5, 24], [-3.4, 14.5, 24], [-4.2, 13.6, -9], [-7.2, 13.6, -22]],
      pieces: [
        { name: "First disc", color: "#96a6ab", travel: 24, shape: join(
          lathe("z", [[1.9, 0], [13.6, 0], [13.6, -3.6], [12.5, -3.6], [12.5, -0.7], [1.9, -0.7]], 72, true),
          [90, 270].map((at) => extrude("z", sector(9.3, 12.5, at, 6), -1.6, -0.6))) },
        { name: "Mounting bolts", color: "#34474f", travel: 24, shape: bolts(3.6, -0.7) },
        { name: "Ring gear", color: CRANK.color, travel: 24, shape: band("z", teeth(72, 14, 14.5), circle(13.62, 288), -2.4, -0.6) },
        { name: "Bearing", color: "#d3dcde", travel: 18, shape: pipe("z", 1.6, 2.4, -3.4, -0.8, 32) },
        { name: "Arc spring", color: "#d08a4e", travel: 11, shape: spring(-81, 81) },
        { name: "Arc spring", color: "#d08a4e", travel: 11, shape: spring(99, 261) },
        { name: "Drive plate", color: "#ffcb52", travel: 0, shape: join(
          extrude("z", circle(8.8, 72), -2.5, -1.8, [circle(2.6, 32)]),
          [90, 270].map((at) => extrude("z", sector(8.6, 12.2, at, 5), -2.5, -1.8))) },
        { name: "Cover plate", color: "#b4c2c6", travel: -9, shape: pipe("z", 8.9, 13.6, -4, -3.6, 72) },
        { name: "Second disc", color: "#f2ae1c", travel: -22, shape: join(
          lathe("z", [[2.5, -4.2], [13.2, -4.2], [13.2, -7.2], [12.3, -7.2], [12.1, -6.9], [7.4, -6.9], [7.2, -7.2], [5, -7.2], [4.6, -6], [2.5, -6]], 72, true)) },
      ],
    };
  };

  return {
    kinds: {
      "pulse-engine": pulseEngine, store, "power-graph": pulseGraph,
      "one-disc": oneDisc, "two-discs": twoDiscs, "shake-graph": shakeGraph,
      "starter-face": starterFace, "starter-side": starterSide,
      "crank-and-flywheel": (canvas) => crankView(canvas, crankWithFlywheel()),
      "dual-mass-3d": (canvas) => crankView(canvas, dualMass()),
    },
    panels: { flywheel: settings },
  };
};
