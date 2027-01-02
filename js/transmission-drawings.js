// Runs every drawing on transmission.html and differential.html. A .stage with data-rig="name" shows one model from js/gearboxes.js,
// js/clutches.js, js/automatics.js or js/differential.js, and this file gives it its controls. Each page loads only the models it shows:
// - data-steps: the list of steps. They light up as they play, and a click plays that one and waits there.
// - .play stops and starts all movement. data-resume goes on with the steps after a click on one, or after the pedal was used.
// - data-pick="3" picks a gear, data-shift="1" goes up one, data-tour runs through all gears. Without that button, and without tour and first in the
//   model, the gear only changes when one is picked. With explain in the
//   model, its steps don't play the change: they explain the picked gear and wait for a click.
// - data-set="key" (a slider) and data-choose="key:value" (a button) change a number of the model.
// - data-hand (the pedal) takes over from the steps. Sliders on two stages with the same data-share move together. data-out="key" shows a value, data-lamp and data-meter light up.
// The two gears of the basics chapter are a flat drawing, made by twoGears. The synchronizer and the shift ratchet are flat too
// (js/synchro-drawing.js, js/ratchet-drawing.js), and so are the sums of the planetary set (js/planet-sums.js), but they have steps, so they have a data-rig and an svg marked with data-picture in place of the canvas. Those of the clutch chapter are in js/clutch-drawings.js.
// - data-ways: the ways through the gearbox and the speed of each part (js/gear-ways.js).
// - data-only (a button) leaves only the parts with blade: true, not cut open, and the oil. A second click brings the others back.
// - data-pace makes a model play slower or faster than 1. The slider .speed sets it, and data-slower="180" is how much slower than in a car that is at 1.
// Where the drawing's box has the class has-parts, a click on a part explains it (js/clutch-parts.js, js/gear-parts.js).
// Models are built when they first come into view, and give their 3D picture back when their chapter closes.
(() => {
  const { clamp, span, ease, mix, range, polar, toothed, meshed, RAD } = GearKit;
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- The 3D models ---------- */
  const BUILD = {
    teeth: () => GearTeeth.pairs(),
    pedal: () => Clutches.dry(), disc: () => Clutches.disc(), plates: () => Clutches.multi(),
    manual: () => Gearboxes.manual(), synchro: () => SynchroDrawing.build(), sequential: () => Gearboxes.sequential(), ratchet: () => RatchetDrawing.build(), dogs: () => Gearboxes.dogBox(), amt: () => Gearboxes.manual(true), dct: () => Gearboxes.dualClutch(),
    converter: () => Automatics.converter(), planets: () => Automatics.planetary(), rolling: () => PlanetSums.rolling(), speeds: () => PlanetSums.speeds(), ratios: () => PlanetSums.ratios(), automatic: () => Automatics.sixSpeed(), cvt: () => Automatics.cvt(),
    corner: () => CornerDrawing.corner(), balance: () => CornerDrawing.balance(), open: () => Differential.open(), wheels: () => Differential.wheels(), ice: () => Differential.ice(),
    lsd: () => Differential.lsd(), ramps: () => CornerDrawing.ramps(), limited: () => Differential.iceLimited(),
    geared: () => Differential.geared(), chain: () => CornerDrawing.chain(), gearedIce: () => Differential.iceGeared(),
    viscous: () => Differential.viscous(), shear: () => CornerDrawing.shear(), viscousIce: () => Differential.iceViscous(),
  };

  /* ---------- Numbers as text ---------- */
  const rpm = (v) => `${(Math.round(Math.abs(v) / 10) * 10).toLocaleString("en-US")} rpm`;
  const SAY = {
    ratio: (v) => (v === null ? "None" : `${Math.abs(v).toFixed(2)} : 1${v < 0 ? ", backwards" : ""}`), clutch: (v) => (v > 0.98 ? "Closed" : v > 0.04 ? "Slipping" : "Open"),
    clamp: (v) => `${(Math.round(v / 50) * 50).toLocaleString("en-US")} N`, more: (v) => `${v.toFixed(1)} times`, loss: (v) => `${Math.round(v * 100)} %`,
    torque: (v) => `${Math.round(v)} N·m`, depth: (v) => `${v.toFixed(2)} mm`, faces: String, grip: String, stator: String, gear: (v) => (v === "N" ? "Neutral" : v === "R" ? "Reverse" : v === "P" ? "Park" : v),
    teeth: (v) => `${v} teeth`, force2: (v) => `${Math.round(v)} N`, way2: (v) => `${v.toFixed(2)} m`, work2: (v) => `${Math.round(v)} J`, turn2: (v) => `${Math.round(v)} N·m`, speed2: (v) => `${Math.round(v)} rpm`, times: (v) => `${v.toFixed(2)}`,
    r1: (v) => `${Math.round(v)} mm`, r2: (v) => `${Math.round(v)} mm`, push: (v) => (v < 0.05 ? "None" : v < 0.4 ? "Light" : v < 0.75 ? "Medium" : "Full"), next: (v) => (v ? `Gear ${v}` : "None"),
  };

  /* ---------- Plays a list of steps ---------- */
  const Player = (rig, changed) => {
    const S = rig.state;
    let steps = [], at = -1, t = 0, from, goal, lined, before, holding = false, looping = false;
    const read = (g) => (Array.isArray(g) ? g : [g, 0, 1]);
    const begin = (n) => {
      const step = steps[n];
      at = n; t = 0; lined = null;
      Object.assign(S, step.set);
      if (step.gear) S.gear = step.gear;
      from = { ...S };
      goal = step.to(S);
    };
    const line = (part) => { // turns a shaft a little so that the teeth meet
      const { align } = steps[at];
      if (!align) return;
      lined ??= { turn: align(S), done: 0 };
      S[lined.turn[0]] += lined.turn[1] * (part - lined.done);
      lined.done = part;
    };
    const finish = () => { // jumps to the end of the step
      for (const key in goal) S[key] = read(goal[key])[0];
      rig.tie(S);
      line(1);
    };
    return {
      get busy() { return at >= 0; }, get at() { return at; }, get steps() { return steps; }, get holding() { return holding; },
      get waiting() { return holding && t >= steps[at].time; },
      play: (list, { loop = false, quick = false } = {}) => {
        steps = list; before = { ...S }; looping = loop; holding = false;
        if (quick) { list.forEach((_, n) => { begin(n); finish(); }); at = -1; } else begin(0);
        changed();
      },
      jump: (n) => {
        Object.assign(S, before);
        for (let i = 0; i < n; i++) { begin(i); finish(); }
        begin(n); holding = true;
        changed();
      },
      end: () => { // goes straight to the end of the change
        if (at < 0) return;
        if (t < steps[at].time) finish();
        for (let i = at + 1; i < steps.length; i++) { begin(i); finish(); }
        at = -1; holding = false;
      },
      goOn: () => { holding = false; changed(); },
      stop: () => { at = -1; holding = false; changed(); },
      tick: (dt) => {
        if (at < 0) return;
        const step = steps[at];
        t += dt;
        const q = clamp(t / step.time);
        for (const key in goal) { const [to, a, b] = read(goal[key]); if (typeof to === "number") S[key] = mix(from[key], to, step.even ? span(q, a, b) : ease(span(q, a, b))); else if (q > 0.7) S[key] = to; }
        const [a, b] = step.alignAt ?? [0, 0.3];
        if (step.align && q >= a) line(ease(span(q, a, b)));
        if (t < step.time || holding) return;
        if (at + 1 < steps.length) begin(at + 1);
        else if (looping) { before = { ...S }; begin(0); } else at = -1;
        changed();
      },
    };
  };

  const SVG = "http://www.w3.org/2000/svg";
  const drawing = (tag, attrs, into) => { const el = document.createElementNS(SVG, tag); for (const k in attrs) el.setAttribute(k, attrs[k]); into?.append(el); return el; };

  /* ---------- Two gears, two ropes, two weights ---------- */
  // Flat, seen from the front. The first gear has 24 teeth. A drum on each gear winds a rope.
  const twoGears = (stage) => {
    const TOOTH = 4.4, FIRST = 24, X = 150, Y = 170, DRUM = 26, FALL = 130, TOP = 325, LASTS = 5, r = (teeth) => teeth * TOOTH / 2;
    const svg = stage.querySelector("[data-pair]"), slider = stage.querySelector("[data-set=teeth]"), button = stage.querySelector(".play"), outs = [...stage.querySelectorAll("[data-out]")];
    const groups = [], named = (name) => { const g = drawing("g", { "data-tag": name, role: "img", "aria-label": name }, svg); groups.push(g); return g; };
    const hole = (x, y, q) => `M${x - q} ${y}a${q} ${q} 0 1 0 ${2 * q} 0a${q} ${q} 0 1 0 ${-2 * q} 0Z`;
    const outline = (teeth) => { // small holes near the rim, so that you can see the gear turn
      const holes = r(teeth) > 45 ? range(6, (i) => hole(...polar(r(teeth) - 14, i * 60), 3.5)).join("") : "";
      return `M${toothed(teeth, r(teeth)).map((p) => p.map((v) => v.toFixed(2)).join(" ")).join("L")}Z${holes}`;
    };
    const sides = ["one", "two"].map((side, i) => {
      const gear = named(i ? "Second gear" : "First gear"), wheel = drawing("path", { class: "gear-" + side, "fill-rule": "evenodd" }, gear);
      return { side, wheel };
    });
    sides.forEach((s, i) => {
      s.rope = drawing("path", { class: "rope" }, named("Rope"));
      s.drum = drawing("g", {}, named("Drum"));
      drawing("circle", { class: "alloy", r: DRUM }, s.drum);
      drawing("path", { class: "drum-mark", d: `M0 ${7 - DRUM}V-9M0 ${DRUM - 7}V9M${7 - DRUM} 0H-9M${DRUM - 7} 0H9` }, s.drum);
      s.radius = drawing("path", { class: "radius" }, named("Radius"));
      const weight = named("Weight");
      s.hook = drawing("path", { class: "hook" }, weight);
      s.box = drawing("rect", { class: "gear-" + s.side, rx: 4 }, weight);
      s.way = drawing("path", { class: "way is-" + s.side }, named("Distance moved"));
      s.letters = Object.fromEntries(["r", "F", "s"].map((name) => { const text = drawing("text", { class: name === "s" ? "is-" + s.side : "", "aria-hidden": "true" }, svg); text.append(name); drawing("tspan", { dy: 5, class: "sub" }, text).append(i + 1); return [name, text]; }));
    });
    sides[0].wheel.setAttribute("d", outline(FIRST));
    const put = (text, x, y) => { text.setAttribute("x", x); text.setAttribute("y", y); };
    let teeth = 0, t = 0, last = 0, seen = false, playing = !calm;
    const draw = () => {
      const now = Number(slider.value), times = now / FIRST, done = t < LASTS ? ease(t / LASTS) : t < LASTS + 1 ? 1 : t < 2 * LASTS + 1 ? ease(1 - (t - LASTS - 1) / LASTS) : 0;
      if (now !== teeth) {
        teeth = now;
        sides[1].wheel.setAttribute("d", outline(teeth));
        const says = { teeth, times, force2: 100 * times, way2: 1 / times, work2: 100, turn2: 20 * times, speed2: 60 / times };
        outs.forEach((el) => { el.textContent = SAY[el.dataset.out](says[el.dataset.out]); });
        const right = X + r(FIRST) + 2 * r(teeth) + 5, left = X - r(FIRST) - 45, top = Y - r(Math.max(FIRST, teeth)) - 5, bottom = TOP + 10 + Math.max(FALL + 46, FALL / times + 46 * Math.sqrt(times)); // room for everything, with s1 at the left
        svg.setAttribute("viewBox", `${(left + right) / 2 - 250} ${(top + bottom) / 2 - 250} 500 500`);
      }
      const turn = done * FALL / DRUM / RAD, second = meshed(0, FIRST, turn, teeth);
      sides.forEach((s, i) => {
        const x = i ? X + r(FIRST) + r(teeth) : X, size = 46 * Math.sqrt(i ? times : 1), far = i ? FALL / times : FALL, y = TOP + (i ? far * (1 - done) : far * done), left = x - DRUM, long = r(i ? teeth : FIRST), away = i ? 1 : -1, beside = left + away * (size / 2 + 16);
        const spun = `translate(${x} ${Y}) rotate(${(-(i ? second : turn)).toFixed(2)})`;
        s.wheel.setAttribute("transform", spun);
        s.drum.setAttribute("transform", spun);
        s.rope.setAttribute("d", `M${left} ${Y}V${y}`);
        s.hook.setAttribute("d", `M${left} ${y - 2}v14`);
        for (const [key, v] of Object.entries({ x: left - size / 2, y: y + 10, width: size, height: size })) s.box.setAttribute(key, v);
        const [u, w] = polar(long, i ? 45 : 135);
        s.radius.setAttribute("d", `M${x} ${Y}L${x + u} ${Y - w}`);
        s.way.setAttribute("d", `M${beside - 6} ${TOP + 10}h12m-6 0v${far}m-6 0h12`);
        put(s.letters.r, x + u * 0.6 + (i ? -15 : 17), Y - w * 0.6 - 4);
        put(s.letters.F, left, y + 16 + size / 2);
        put(s.letters.s, beside + away * 18, TOP + 15 + far / 2);
      });
    };
    const frame = (now) => {
      if (!seen || !playing) { last = 0; return; }
      t = (t + (last ? Math.min((now - last) / 1000, 0.05) : 0)) % (2 * LASTS + 2);
      last = now;
      draw();
      requestAnimationFrame(frame);
    };
    const start = () => { if (seen && playing && !last) requestAnimationFrame(frame); };
    const label = () => { button.textContent = playing ? "Pause" : "Play"; };
    button.addEventListener("click", () => { playing = !playing; label(); start(); });
    slider.addEventListener("input", draw);
    label();
    draw();
    explainDrawing(svg.closest(".has-parts"), [svg], groups, PAIR_PARTS);
    new IntersectionObserver(([entry]) => { seen = entry.isIntersecting; start(); }).observe(svg);
  };

  /* ---------- One stage ---------- */
  const setUp = (stage) => {
    const canvas = stage.querySelector("canvas, svg[data-picture]"), all = (q) => [...stage.querySelectorAll(q)], one = (q) => stage.querySelector(q);
    const list = one("[data-steps]"), playButton = one(".play"), outs = all("[data-out]"), lamps = all("[data-lamp]"), meters = all("[data-meter]"), knob = one("[data-knob]"), chart = one("[data-chart]"), tourButton = one("[data-tour]"), resumeButton = one("[data-resume]"), picks = all("[data-pick]");
    let rig, S, view, player, playing = !calm, seen = false, last = 0, tour = !calm && !!tourButton, place = 0, rest = 0, wanted = null, toured = false, box = null, extra = [], clock = 0, stale = true, told = [];

    const tell = (gear, n) => { // for a model that explains its gears and not the change: picks one of its texts, or the last one
      if (told.gear !== gear) told = Object.assign(rig.explain(gear), { gear });
      told.at = n ?? told.length - 1;
      S.way = told.at < told.length - 1 ? told.at + 1 : 0;
      showSteps();
      refresh();
    };
    const showSteps = () => {
      if (!list || !player) return;
      const steps = rig.explain ? told : player.steps;
      if (list.made !== steps) {
        list.made = steps;
        list.replaceChildren(...steps.map((step, n) => {
          const li = document.createElement("li"), button = document.createElement("button"), title = document.createElement("strong"), text = document.createElement("span");
          button.type = "button"; title.textContent = step.title; text.textContent = step.text; text.dataset.title = step.title;
          button.append(title, text); li.append(button);
          button.addEventListener("click", () => { if (rig.explain) { tell(told.gear, n); return; } toured ||= tour; endTour(); player.jump(n); resume(); });
          return li;
        }));
        shorten();
      }
      [...list.children].forEach((li, n) => {
        const now = rig.explain ? n === told.at : n === player.at || (player.at < 0 && !rig.loop && n === player.steps.length - 1);
        li.firstChild.toggleAttribute("aria-current", now);
        if (now) li.firstChild.setAttribute("aria-current", "step");
      });
      label();
    };
    // If the titles of the steps don't fit in one row, only their numbers stay in it. The title that counts then stands above its text.
    // A list that never changes may take two rows, as nothing below it can jump. On a phone that would be too many rows.
    const shorten = () => {
      if (!list?.children.length || !list.clientWidth) return;
      list.classList.remove("is-short");
      if (!rig.loop || innerWidth <= 640) list.classList.toggle("is-short", list.lastChild.offsetTop > list.firstChild.offsetTop);
    };
    addEventListener("resize", shorten);
    const stopped = () => !!player && (player.holding || (!!rig.loop && !player.busy)); // the steps wait, though the parts may still turn
    const label = () => { if (playButton) playButton.textContent = playing ? "Pause" : "Play"; if (resumeButton) resumeButton.disabled = !stopped(); };
    const resume = () => { playing = true; label(); if (seen && !last) requestAnimationFrame(frame); };
    const endTour = () => { tour = false; tourButton?.setAttribute("aria-pressed", "false"); };

    const go = (to) => {
      if (rig.explain) { // a picked gear goes in at once, and so does its text
        player.end();
        S.gear = S.aim;
        S.aim = to;
        if (S.gear !== to) player.play(rig.plan(S.gear, to, S));
        tell(to);
        return;
      }
      if (player.busy) { wanted = to === S.aim ? null : to; return; }
      if (to === S.gear) return;
      const steps = rig.plan(S.gear, to, S);
      S.aim = to;
      player.play(steps);
    };
    const build = () => {
      rig = BUILD[stage.dataset.rig]();
      S = rig.state;
      player = Player(rig, () => { stale = true; showSteps(); });
      all("[data-set]").forEach((input) => { S[input.dataset.set] = Number(input.value); });
      all("[data-choose][aria-pressed=true]").forEach(choose);
      if (rig.plan) { // starts in neutral, picks its first gear and drives for a while, before anything is shown
        rig.apply(S, "N");
        S.gear = "N";
        if (rig.start !== "N") player.play(rig.plan("N", rig.start, S), { quick: true });
        S.gear = S.aim = rig.start;
        for (let i = 0; i < 300; i++) move(0.03, true);
        if (rig.first) {
          S.aim = rig.first[1];
          player.play(rig.plan(...rig.first, S));
          place = 1; // in rig.tour, which starts with the same two gears
        } else tell(rig.start); // changes gear only when one is picked
      } else if (rig.loop) player.play(rig.loop, { loop: true });
      if (chart) { extra.push(pullChart(chart, rig)); }
      const vanes = one("[data-vanes]"), revs = one("[data-revs]");
      const round = one("[data-round]");
      if (round) extra.push(roundChart(round, rig));
      if (vanes) extra.push(vaneChart(vanes, rig));
      if (revs) extra.push(revsChart(revs, S));
      if (one("[data-ways]")) extra.push(GearWays(stage, rig.ways, rig.names));
      if (one("[data-bite]")) extra.push(ClutchDrawings.bite(one("[data-bite]")));
      view = rig.draw ? rig.draw(canvas) : GearView(canvas, rig.model);
      S.camera = view.camera; // for a model that shows something at the side you look at
      if (rig.model && canvas.parentElement.matches(".has-parts")) {
        const names = () => [...new Set([...rig.model.parts, ...(rig.model.shells ?? [])].filter((p) => !p.hide).map((p) => p.name))];
        box = PartBox(canvas.parentElement, [canvas], names, RIG_PARTS[stage.dataset.rig], view.choose);
        canvas.addEventListener("chosen", (e) => box.show(e.detail));
      }
      showSteps();
    };
    const move = (dt, quiet) => {
      if (!quiet) player.tick(dt);
      rig.tie(S);
      for (const key of rig.angles) S["a" + key] += S["w" + key] * dt;
      rig.advance?.(S, dt);
      rig.run?.(S, dt);
      if (rig.settle && !player.busy) rig.settle(S, dt);
    };
    const choose = (button) => {
      const [key, value] = button.dataset.choose.split(":");
      S[key] = value;
      all(`[data-choose^="${key}:"]`).forEach((b) => b.setAttribute("aria-pressed", b === button));
      stage.dataset[key] = value;
      stale = true;
    };

    const show = () => {
      const says = { ...S, ...rig.says(S) };
      outs.forEach((el) => {
        const key = el.dataset.out, v = says[key], text = v === undefined ? "" : typeof v === "string" && !(key in SAY) ? v : key in SAY ? SAY[key](v) : rpm(v);
        if (el.textContent !== text) el.textContent = text;
      });
      lamps.forEach((el) => {
        const on = !!says.on?.includes(el.dataset.lamp), word = el.querySelector("small");
        el.classList.toggle("is-on", on);
        if (word && word.textContent !== (on ? "engaged" : "disengaged")) word.textContent = on ? "engaged" : "disengaged";
      });
      meters.forEach((el) => { el.style.width = `${Math.round(clamp(says[el.dataset.meter]) * 100)}%`; });
      if (knob) knob.style.translate = `${S.lx * 100}% ${-S.ly * 100}%`;
      const now = wanted ?? (rig.plan ? S.aim ?? S.gear : null);
      picks.forEach((b) => {
        const mine = b.dataset.pick === now || (b.dataset.pick === "D" && Number(now) > 0);
        if (b.getAttribute("aria-pressed") !== String(mine)) b.setAttribute("aria-pressed", mine);
        b.classList.toggle("is-waiting", says.next === b.dataset.pick);
      });
      all("[data-hand]").forEach((input) => { if (document.activeElement !== input || player.busy) input.value = S[input.dataset.hand] * 100; });
      all("input[data-set=goal]").forEach((input) => { if (S.mode !== "hand") input.value = S.goal; });
      says.picked = now;
      extra.forEach((draw) => draw(S, says, clock));
      const apart = (Number(stage.dataset.apart) || 0) / 100;
      rig.model?.shells?.forEach((s) => { s.hide = apart > 0.03; });
      rig.pose(S);
      view.paint(S);
    };
    const frame = (now) => {
      if (!seen || (!playing && !stale)) { last = 0; return; }
      const dt = last ? Math.min((now - last) / 1000, 0.05) : 0;
      last = now;
      if (playing) {
        const hurry = wanted ? 5 : 1, by = dt * Number(stage.dataset.pace ?? 1) * hurry;
        clock += by;
        move(by);
        if (rig.plan && !player.busy) {
          S.gear = S.aim;
          if (wanted) { const to = wanted; wanted = null; go(to); } else if (tour) {
            rest += by;
            if (rest > 1.8) { rest = 0; place = (place + 1) % rig.tour.length; go(rig.tour[place]); }
          }
        }
      }
      stale = false;
      show();
      requestAnimationFrame(frame);
    };
    const refresh = () => { stale = true; if (seen && !last && view) requestAnimationFrame(frame); };

    playButton?.addEventListener("click", () => {
      if (!rig) return;
      playing = !playing;
      label();
      if (playing) resume();
    });
    resumeButton?.addEventListener("click", () => {
      if (!stopped()) return;
      if (player.holding) player.goOn(); else player.play(rig.loop, { loop: true });
      if (toured) { tour = true; toured = false; tourButton.setAttribute("aria-pressed", "true"); place = Math.max(0, rig.tour.indexOf(S.aim)); rest = 0; }
      resume();
      playButton?.focus({ preventScroll: true }); // this button is now switched off and would lose the focus
    });
    const drive = (to) => { if (!rig) return; endTour(); toured = false; if (player.holding) player.goOn(); go(to); resume(); };
    picks.forEach((b) => b.addEventListener("click", () => { const now = wanted ?? S?.goal, to = b.dataset.pick === "D" && !rig?.gears.includes("D") ? (Number(now) > 0 ? now : "1") : b.dataset.pick; drive(to); }));
    all("[data-shift]").forEach((b) => b.addEventListener("click", () => {
      if (!rig) return;
      const { gears } = rig, to = gears[gears.indexOf(wanted ?? S.aim) + Number(b.dataset.shift)];
      if (to) drive(to);
    }));
    tourButton?.addEventListener("click", () => {
      tour = !tour;
      tourButton.setAttribute("aria-pressed", tour);
      if (!tour || !rig) return;
      if (player.holding) player.goOn();
      place = Math.max(0, rig.tour.indexOf(S.aim));
      rest = 1.2;
      resume();
    });
    tourButton?.setAttribute("aria-pressed", tour);
    all("[data-set]").forEach((input) => input.addEventListener("input", () => {
      if (!rig) return;
      S[input.dataset.set] = Number(input.value);
      const hand = input.dataset.set === "goal" && one('[data-choose="mode:hand"]');
      if (hand && S.mode !== "hand") choose(hand);
      refresh();
    }));
    all("[data-choose]").forEach((b) => b.addEventListener("click", () => { if (rig) { choose(b); refresh(); } }));
    all("[data-hand]").forEach((input) => input.addEventListener("input", (e) => {
      const shared = e.detail === "shared"; // moved on another stage
      if (!shared && input.dataset.share) document.querySelectorAll(`[data-share="${input.dataset.share}"]`).forEach((other) => { if (other !== input) { other.value = input.value; other.dispatchEvent(new CustomEvent("input", { detail: "shared" })); } });
      if (!rig) return;
      player.stop();
      S.focus = 0;
      S[input.dataset.hand] = Number(input.value) / 100;
      if (shared) { label(); refresh(); } else resume();
    }));
    one("[data-apart-slider]")?.addEventListener("input", (e) => { stage.dataset.apart = e.target.value; refresh(); });
    const speed = one(".speed"), slower = one("[data-slower]");
    speed?.addEventListener("input", () => {
      stage.dataset.pace = speed.value;
      if (slower) slower.textContent = Math.round(slower.dataset.slower / speed.value);
    });
    const only = one("[data-only]");
    let framing = null; // how the picture is held with all parts
    only?.addEventListener("click", () => {
      if (!rig) return;
      const { model } = rig, on = only.getAttribute("aria-pressed") !== "true", stay = model.parts.filter((p) => p.blade).map((p) => p.name);
      framing ??= { points: model.points, middle: model.middle };
      only.setAttribute("aria-pressed", on);
      model.parts.forEach((p) => { p.hide = on && !p.blade; if (p.blade) p.whole = on; }); // the blades are not cut in half then
      if (on) { model.middle = null; Gearboxes.framed(rig); } else Object.assign(model, framing); // the parts that are left stand in the middle
      if (on && box && !box.shown(stay)) box.show(null);
      refresh();
    });
    label();

    const inView = new Set(), watch = new IntersectionObserver((entries) => {
      entries.forEach(({ target, isIntersecting }) => inView[isIntersecting ? "add" : "delete"](target));
      seen = inView.size > 0;
      if (!seen) return;
      if (!rig) build();
      view.wake();
      stale = true;
      if (!last) requestAnimationFrame(frame);
    }, { rootMargin: "200px 0px" });
    [canvas, ...all(".ratio-case svg, [data-round], [data-vanes], [data-chart], [data-revs], [data-bite]")].forEach((el) => watch.observe(el)); // the flat pictures below a model must also move when the model is out of sight
    return { sleep: () => { if (view && !canvas.offsetParent) view.sleep(); }, peek: () => ({ rig, S, player, view, move, go }) };
  };

  /* ---------- Small drawings ---------- */
  // How hard the wheels are pulled, over the last seconds. The first gear fills the height.
  const pullChart = (svg, rig) => {
    const W = 900, H = 100, SPAN = 14, most = Math.abs(rig.ratioOf("1")), line = drawing("path", { class: "curve turbo" }, svg);
    let past = [];
    drawing("path", { class: "zero", d: `M0 ${H}H${W}` }, svg);
    return (S, says, now) => {
      if (!past.length || now - past.at(-1)[0] > 0.03) past.push([now, says.pull / most]);
      past = past.filter(([t]) => now - t < SPAN);
      line.setAttribute("d", past.map(([t, v], i) => `${i ? "L" : "M"}${(W - (now - t) / SPAN * W).toFixed(1)} ${(H - 4 - v * (H - 12)).toFixed(1)}`).join(""));
    };
  };
  // The upper half of the converter, cut through and seen from the side, with the engine on the left. Only the oil is bright.
  const roundChart = (svg, rig) => {
    const { LOCK, Side, outline } = ConverterOil, side = Side(), CM = 30, { point, line, parts, rooms } = outline(CM, 10.5, 440);
    const groups = [], piece = (name, kind, solids = parts[name], room = rooms[name]) => {
      const group = drawing("g", { class: "round-" + kind, "data-tag": name, role: "img", "aria-label": name }, svg);
      if (room) drawing("path", { class: "round-room", d: room }, group);
      solids.forEach((d) => drawing("path", { d }, group));
      groups.push(group);
      return group;
    };
    ["Engine shaft", "Flexplate", "Starter ring gear", "Bolts", "Cover", "Gearbox input shaft", "Fixed tube", "One-way clutch"].forEach((name) => piece(name, "rest"));
    const pressed = ["Lock-up plate", "Friction ring"].map((name) => piece(name, "rest"));
    ["Pump", "Turbine", "Stator"].forEach((name) => piece(name, name.toLowerCase()));
    const flow = piece("Oil", "oil", []), dots = drawing("path", { class: "round-dots" }, flow), tails = drawing("path", { class: "round-tails" }, flow), tips = drawing("path", { class: "round-tips" }, flow);
    explainDrawing(svg.closest(".has-parts"), [svg], groups, ROUND_PARTS);
    let was = 0;
    return (S, says, now) => {
      side.step(S.q, Math.min(now - was, 0.4));
      was = now;
      pressed.forEach((g) => g.setAttribute("transform", `translate(${(-LOCK.gap * CM * ease(S.lock)).toFixed(2)} 0)`));
      dots.setAttribute("d", side.bits.map((bit) => `M${point(side.place(bit.psi, bit.rho))}h0`).join(""));
      tails.setAttribute("d", side.heads.map(({ psi, rho }) => line(range(9, (i) => side.place(psi - 34 + i * 4, rho)))).join(""));
      tips.setAttribute("d", side.heads.map(({ psi, rho }) => line([side.place(psi - 3, rho - 0.62), side.place(psi + 15, rho), side.place(psi - 3, rho + 0.62)]) + "Z").join(""));
      tails.style.opacity = tips.style.opacity = clamp(S.q / 10); // no arrows where nothing flows
    };
  };
  // The three wheels of the converter, rolled out flat. They move up as they turn. The oil runs from left to
  // right between the vanes, simulated in js/converter-oil.js.
  const vaneChart = (svg, rig) => {
    const { FLAT, TONES, rise, Sheet } = ConverterOil, { W, HIGH: H, PITCH, edges } = FLAT, { state } = rig;
    const NAMES = ["Pump", "Turbine", "Stator"], clip = "vane-clip", named = (name) => drawing("g", { "data-tag": name, role: "img", "aria-label": name, "clip-path": `url(#${clip})` }, svg);
    drawing("path", { d: `M0 0H${W}V${H}H0Z` }, drawing("clipPath", { id: clip }, svg));
    const groups = [], wheels = edges.map(([a, b], w) => {
      const group = named(NAMES[w]);
      groups.push(group);
      drawing("path", { class: "vane-back", d: `M${a} 0H${b}V${H}H${a}Z` }, group);
      const inner = drawing("g", { class: "vane " + NAMES[w].toLowerCase() }, group);
      for (let y = -4 * PITCH; y < H + 5 * PITCH; y += PITCH) drawing("path", { d: range(17, (i) => `${i ? "L" : "M"}${mix(a, b, i / 16).toFixed(1)} ${(y - rise(w, i / 16)).toFixed(1)}`).join("") }, inner);
      return inner;
    });
    const flow = named("Oil"), lines = TONES.map((stroke) => drawing("path", { class: "oil-dot", stroke }, flow)), sheet = Sheet();
    groups.push(flow);
    explainDrawing(svg.closest(".has-parts"), [svg], groups, VANE_PARTS);
    let was = 0;
    const step = (S, dt) => sheet.step(S.q, [S.wP, S.wT, S.wS], dt);
    step(state, 0.01); // so that every dot has its colour from the start
    return (S, says, now) => {
      step(S, Math.min(now - was, 0.4));
      was = now;
      wheels.forEach((el, i) => el.setAttribute("transform", `translate(0 ${-(sheet.turned[i] % PITCH).toFixed(2)})`));
      const parts = TONES.map(() => []);
      for (const { x, up, tone } of sheet.bits) {
        const y = H - (((up % H) + H) % H), at = (v) => `M${x.toFixed(1)} ${v.toFixed(1)}h0`; // a line without length and with round ends is a dot
        parts[tone].push(at(y));
        if (y < 4 || y > H - 4) parts[tone].push(at(y < 4 ? y + H : y - H)); // the picture repeats, so a dot on its edge shows at the top and at the bottom
      }
      lines.forEach((el, i) => el.setAttribute("d", parts[i].join("")));
    };
  };
  // Engine speed against road speed, for the two ways a CVT can behave
  const revsChart = (svg, S) => {
    const { DRIVE } = Automatics, L = 20, R = 700, T = 14, B = 190, x = (v) => mix(L, R, v / DRIVE.top), y = (w) => mix(B, T, (w - 20) / 70);
    drawing("path", { class: "zero", d: `M${L} ${B}H${R}M${L} ${B}V${T}` }, svg);
    const lines = ["smooth", "steps"].map((mode) => [mode, drawing("path", { class: "curve " + (mode === "smooth" ? "turbo" : "blower"), d: range(341, (i) => { const v = mix(DRIVE.start, DRIVE.top, i / 340); return `${i ? "L" : "M"}${x(v).toFixed(1)} ${y(v * DRIVE.ratio(mode, v)).toFixed(1)}`; }).join("") }, svg)]);
    const dot = drawing("circle", { r: 7 }, svg);
    return (now, says) => {
      const on = S.gear === "D" && S.mode !== "hand";
      lines.forEach(([mode, line]) => line.classList.toggle("is-faint", on && S.mode !== mode));
      dot.setAttribute("class", S.mode === "steps" ? "blower" : "turbo");
      dot.style.display = on ? "" : "none";
      if (on) { dot.setAttribute("cx", x(S.v)); dot.setAttribute("cy", y(S.wE)); }
    };
  };

  document.querySelectorAll(".stage:has([data-pair])").forEach(twoGears);
  for (const [mark, start] of [["beats", (...of) => ClutchDrawings.damper(...of)], ["surface", (...of) => ClutchDrawings.surfaces(...of)], ["kind", (...of) => ClutchDrawings.grip(...of)], ["touch", (...of) => GearTeeth.meeting(...of)]]) document.querySelectorAll(`.stage:has([data-${mark}])`).forEach((stage) => start(stage, calm));
  const stages = [...document.querySelectorAll(".stage[data-rig]")].map((stage) => [stage, setUp(stage)]);
  addEventListener("hashchange", () => stages.forEach(([, s]) => s.sleep()));
  window.transmissionStages = Object.fromEntries(stages.map(([stage, s]) => [stage.dataset.rig, s])); // for looking at the models from the console
})();
