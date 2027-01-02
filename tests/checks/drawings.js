// What all drawings of the transmission page and the differential page have in common. "rigs ..." works without a browser: a text for every part, models
// cut in half, and no two faces in the same place. "transmission parts ..." clicks the parts and reads the box, and checks
// that nothing stands beside a drawing, that only the torque converter has a Speed slider and that every step's text fits into its room.
// "transmission moving" scrolls down to the flat pictures and checks that they still move.
// "transmission buttons ..." checks that Pause and "Resume animation" each do their own job.
// "transmission centred ..." measures whether every model stands in the middle of its picture.
const { openBrowser, read, chaptersOf } = require("../browser");

const load = () => {
  const scripts = ["solid", "gear-kit", "gearboxes", "clutches", "clutch-parts", "gear-parts", "clutch-drawings", "gear-teeth", "converter-oil", "automatics", "differential"].map((name) => read(`js/${name}.js`)).join("\n");
  return new Function(`${scripts}\nreturn { Clutches, Gearboxes, GearTeeth, Automatics, Differential, RIG_PARTS, STILL: GearKit.STILL };`)();
};
const RIGS = {
  teeth: (k) => k.GearTeeth.pairs(), open: (k) => k.Differential.open(), wheels: (k) => k.Differential.wheels(), ice: (k) => k.Differential.ice(), lsd: (k) => k.Differential.lsd(), limited: (k) => k.Differential.iceLimited(),
  geared: (k) => k.Differential.geared(), gearedIce: (k) => k.Differential.iceGeared(), viscous: (k) => k.Differential.viscous(), viscousIce: (k) => k.Differential.iceViscous(),
  pedal: (k) => k.Clutches.dry(), disc: (k) => k.Clutches.disc(), plates: (k) => k.Clutches.multi(),
  manual: (k) => k.Gearboxes.manual(), amt: (k) => k.Gearboxes.manual(true), sequential: (k) => k.Gearboxes.sequential(), dogs: (k) => k.Gearboxes.dogBox(), dct: (k) => k.Gearboxes.dualClutch(),
  converter: (k) => k.Automatics.converter(), planets: (k) => k.Automatics.planetary(), automatic: (k) => k.Automatics.sixSpeed(), cvt: (k) => k.Automatics.cvt(),
};
// The places a model is looked at in: the ends of what moves
const STATES = {
  pedal: [{ p: 0 }, { p: 0.5 }, { p: 1 }], disc: [{ p: 0 }, { p: 0.5 }, { p: 1 }, { p: 1, cushion: "no" }], plates: [{ k: 1 }, { k: 0.5 }, { k: 0 }],
  dogs: [{ x: -1, aA: -26, aO: 0 }, { x: 0 }, { x: 1, aB: -26, aO: 0 }], converter: [{ lock: 0 }, { lock: 1 }], planets: [{}], teeth: [{}],
  open: [{ turn: "both" }, { turn: "gears" }], wheels: [{ left: 3, right: 3 }, { left: 6, right: 0 }], ice: [{ way: 0 }, { way: 5 }], lsd: [{ press: 0 }, { press: 0.5 }, { press: 1 }], limited: [{ press: 0 }, { press: 1 }],
  geared: [{}, {}, {}], gearedIce: [{ ground: "ice" }, { ground: "air" }], viscous: [{}, {}, {}], viscousIce: [{}, {}],
  cvt: [{ g: 0, kF: 1 }, { g: 1, kF: 0, kR: 1 }],
};
const CUT = ["pedal", "disc", "plates", "dct", "converter", "automatic", "cvt", "open", "wheels", "ice", "lsd", "limited", "geared", "gearedIce", "viscous", "viscousIce"];

const sound = (name) => async (fail) => {
  const kit = load(), rig = RIGS[name](kit), texts = kit.RIG_PARTS[name], { model, state } = rig, CLOSE = 0.012, STEP = 1, found = new Set();
  [...model.parts, ...(model.shells ?? [])].forEach((part) => { if (!texts[part.name]) fail(`"${part.name}" has no text`); });
  if (CUT.includes(name) !== !!model.cut || (model.cut && model.cut.a.join() !== model.cut.b.join())) fail("is not cut in half");
  if (!["open", "wheels", "ice", "lsd", "limited", "geared", "gearedIce", "viscous", "viscousIce"].includes(name) && !model.parts.some((part) => part.travel?.some(Boolean))) fail("can't be taken apart");
  const states = STATES[name] ?? ["N", "1", "R"].map((g) => () => {
    rig.apply(state, g);
    const step = g !== "N" && rig.plan("N", g, state).find((s) => s.align);
    if (step) { const [key, turn] = step.align(state); state[key] += turn; } // the teeth stand between each other
  });
  states.forEach((S, nth) => {
    rig.angles.forEach((key, i) => { state["a" + key] = 11 * nth + 7.3 * i * nth; });
    if (typeof S === "function") S(); else Object.assign(state, S);
    rig.pose(state);
    const cells = new Map(), all = [];
    for (const part of model.parts.filter((p) => !p.hide)) {
      const f = part.shape.fill, { r, t } = part.place ?? kit.STILL, P = (i) => [0, 1, 2].map((k) => r[k] * f[i] + r[k + 3] * f[i + 1] + r[k + 6] * f[i + 2] + t[k]);
      for (let i = 0; i < f.length; i += 18) {
        const [a, b, c] = [P(i), P(i + 6), P(i + 12)], u = b.map((v, k) => v - a[k]), v = c.map((w, k) => w - a[k]);
        const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], size = Math.hypot(...n);
        if (size < 1e-6) continue;
        const face = { part, tri: [a, b, c], n: n.map((w) => w / size), mid: [0, 1, 2].map((k) => (a[k] + b[k] + c[k]) / 3) };
        all.push(face);
        const [lo, hi] = [Math.min, Math.max].map((end) => [0, 1, 2].map((k) => Math.floor((end(a[k], b[k], c[k]) + (end === Math.min ? -CLOSE : CLOSE)) / STEP)));
        for (let x = lo[0]; x <= hi[0]; x++) for (let y = lo[1]; y <= hi[1]; y++) for (let z = lo[2]; z <= hi[2]; z++) { const key = `${x},${y},${z}`; if (!cells.has(key)) cells.set(key, []); cells.get(key).push(face); }
      }
    }
    for (const { part, n, mid } of all) for (const other of cells.get(mid.map((v) => Math.floor(v / STEP)).join()) ?? []) {
      if (other.part.name === part.name) continue;
      const same = n[0] * other.n[0] + n[1] * other.n[1] + n[2] * other.n[2], cut = model.cut && !(part.whole && other.part.whole);
      if (cut ? Math.abs(same) < 0.999 : same < 0.999) continue; // without a cut, two faces that look at each other are hidden between the parts
      const [a, b, c] = other.tri, m = other.n, off = (mid[0] - a[0]) * m[0] + (mid[1] - a[1]) * m[1] + (mid[2] - a[2]) * m[2];
      if (Math.abs(off) > CLOSE) continue;
      const side = (p, q) => { const e = q.map((v, k) => v - p[k]), g = mid.map((v, k) => v - p[k]); return (e[1] * g[2] - e[2] * g[1]) * m[0] + (e[2] * g[0] - e[0] * g[2]) * m[1] + (e[0] * g[1] - e[1] * g[0]) * m[2]; };
      if (side(a, b) > 1e-6 && side(b, c) > 1e-6 && side(c, a) > 1e-6) found.add(`${[part.name, other.part.name].sort().join(" and ")} at ${typeof S === "function" ? nth : JSON.stringify(S)}, radius ${Math.hypot(mid[0], mid[1]).toFixed(2)}, z ${mid[2].toFixed(2)}`);
    }
  });
  new Map([...found].map((text) => [text.split(" at ")[0], text])).forEach((text) => fail(`faces in the same place: ${text}`));
};

/* ---------- In the browser, chapter by chapter ---------- */
const withPage = (chapter, task, file = "transmission.html") => async (fail) => {
  const page = await openBrowser({ width: 1440, height: 1000 });
  try {
    await page.go(`${file}#${chapter}`, 900);
    await task(page, fail);
    page.errors.forEach((text) => fail("error: " + text));
  } finally { await page.close(); }
};
// Gives every drawing whose parts can be clicked a name, and returns the names. A 3D model is built when it comes into view.
const hostsOf = async (page) => {
  const hosts = await page.run(() => [...document.querySelectorAll(".chapter:not([hidden]) .has-parts :is(canvas, svg)")].map((el, i) => { el.dataset.host = i; return { sel: `[data-host="${i}"]`, name: (el.closest("[data-rig]")?.dataset.rig ?? "flat") + (el.tagName === "CANVAS" ? "" : " " + i), rig: el.tagName === "CANVAS" && el.closest("[data-rig]").dataset.rig }; }));
  for (const { sel, rig } of hosts) {
    await page.run((s) => document.querySelector(s).scrollIntoView({ block: "center", behavior: "instant" }), sel);
    for (let i = 0; i < 100 && !await page.run((s) => !!document.querySelector(s).closest(".has-parts").querySelector(".part-box"), sel); i++) await page.wait(50);
  }
  await page.run(() => document.querySelectorAll(".chapter:not([hidden]) .play").forEach((b) => { if (b.textContent.trim() === "Pause") b.click(); }));
  return hosts;
};

const parts = async (page, fail) => {
  const box = (sel) => page.run((s) => {
    const holder = document.querySelector(s).closest(".has-parts"), el = holder.querySelector(".part-box"), a = el.getBoundingClientRect(), b = document.querySelector(s).getBoundingClientRect();
    return { open: !el.hidden, name: el.querySelector("h3").textContent, text: el.querySelector("p").textContent, right: a.right > document.documentElement.clientWidth - 140, wide: b.width, under: a.top >= b.bottom - 1 };
  }, sel);
  // Clicks a few places, until one is on a part, and returns the name in the hover tag there
  const click = async (sel) => {
    await page.run((s) => document.querySelector(s).scrollIntoView({ block: "center", behavior: "instant" }), sel);
    await page.wait(300);
    const [left, top, wide, high] = await page.run((s) => { const r = document.querySelector(s).getBoundingClientRect(); return [r.x, r.y, r.width, r.height]; }, sel);
    for (const [u, v] of [[0.21, 0.4], [0.4, 0.45], [0.5, 0.3], [0.45, 0.6], [0.35, 0.5], [0.3, 0.7], [0.5, 0.75], [0.55, 0.5]]) {
      const x = left + wide * u, y = top + high * v;
      const under = await page.run((s, a, b) => (document.querySelector(s).tagName === "CANVAS" ? null : document.elementFromPoint(a, b)?.closest("[data-tag]")?.dataset.tag), sel, x, y);
      await page.click(x, y);
      await page.wait(150);
      const name = under ?? await page.run((s) => document.querySelector(s).dataset.tag, sel);
      if (name) return name;
    }
    return null;
  };
  const press = (sel, key) => page.run((s, k) => document.querySelector(s).dispatchEvent(new KeyboardEvent("keydown", { key: k, bubbles: true })), sel, key);
  const hosts = await hostsOf(page);
  for (const { sel, name: host } of hosts) {
    const name = await click(sel);
    if (!name) { fail(`${host}: no part found under the cursor`); continue; }
    let is = await box(sel);
    if (!is.open || is.name !== name || is.text.length < 20) fail(`${host}: a click on "${name}" shows ${JSON.stringify(is)}`);
    if (is.open && !is.right) fail(`${host}: the box is not at the right edge`);
    const { wide } = is;
    await press(sel, "Escape");
    is = await box(sel);
    if (is.open) fail(`${host}: Escape doesn't close the box`);
    if (Math.abs(is.wide - wide) > 1) fail(`${host}: the box makes the drawing smaller`);
    // Next part goes through every part and comes back to the first
    await press(sel, "Enter");
    const first = (await box(sel)).name, names = new Set([first]);
    for (let i = 0; i < 40; i++) {
      await page.run((s) => document.querySelector(s).closest(".has-parts").querySelector(".part-box-tools button").click(), sel);
      is = await box(sel);
      if (is.name === first) break;
      if (!is.open || !is.text) fail(`${host}: "Next part" leads to nothing after ${[...names].pop()}`);
      names.add(is.name);
    }
    if (is.name !== first || names.size < 4) fail(`${host}: "Next part" goes through ${[...names].join(", ")}`);
    const missing = await page.run((s, all) => [...document.querySelector(s).querySelectorAll("[data-tag]")].filter((el) => el.style.display !== "none").map((el) => el.dataset.tag).filter((n) => !all.includes(n)), sel, [...names]);
    if (missing.length) fail(`${host}: "Next part" leaves out ${missing.join(", ")}`);
    await press(sel, "Escape");
    // Nothing stands beside an animation: no text or control at the height of its middle
    const beside = await page.run((s) => {
      const el = document.querySelector(s), b = el.getBoundingClientRect(), middle = (b.top + b.bottom) / 2;
      return [...el.closest(".stage").querySelectorAll("p, h2, h3, button, input, dl, li")].filter((q) => { const r = q.getBoundingClientRect(); return r.width && r.top < middle && r.bottom > middle && !el.contains(q); }).map((q) => q.textContent.slice(0, 40) || q.tagName);
    }, sel);
    if (beside.length) fail(`${host}: beside the drawing stands ${beside.join(", ")}`);
  }
  const sliders = await page.run(() => [...document.querySelectorAll(".chapter:not([hidden]) .speed")].map((el) => el.closest("[data-rig]")?.dataset.rig).filter((rig) => rig !== "converter"));
  if (sliders.length) fail(`a drawing other than the torque converter has a Speed slider: ${sliders}`);
  // The room under the steps is as high as the longest text, so that nothing below moves while they play
  for (const wide of [1440, 1000, 375]) {
    await page.size(wide, 900);
    await page.wait(200);
    const tight = await page.run(() => [...document.querySelectorAll(".chapter:not([hidden]) [data-steps]")].flatMap((list) => {
      const { rig, S } = transmissionStages[list.closest("[data-rig]").dataset.rig].peek(), texts = new Map();
      const add = (steps) => steps.forEach((step) => { if (!texts.has(step.text)) texts.set(step.text, step.title); });
      if (rig.loop) add(rig.loop);
      else if (rig.explain) rig.gears.forEach((gear) => add(rig.explain(gear)));
      else for (const a of rig.gears) for (const b of rig.gears) if (a !== b) { const now = { ...S }; rig.apply(S, a); add(rig.plan(a, b, S)); Object.assign(S, now); }
      const probe = list.querySelector("button").cloneNode(true), li = document.createElement("li"), room = parseFloat(getComputedStyle(list).paddingBottom);
      list.querySelectorAll("[aria-current]").forEach((b) => b.removeAttribute("aria-current"));
      probe.setAttribute("aria-current", "step");
      li.append(probe);
      list.append(li);
      const span = probe.querySelector("span"), worst = [...texts].map(([text, title]) => { span.textContent = text; span.dataset.title = title; return [span.offsetHeight, text]; }).sort((p, q) => q[0] - p[0])[0];
      li.remove();
      return worst[0] > room - 8 ? [`${list.closest("[data-rig]").dataset.rig}: a text of ${worst[0]} px has ${room} px of room: ${worst[1].slice(0, 60)}`] : [];
    }));
    tight.forEach((text) => fail(`at ${wide} px, ${text}`));
  }
  await press(hosts[0].sel, "Enter");
  if (!(await box(hosts[0].sel)).under) fail("on a phone the box should open under the drawing");
};

// Every model stands in the middle of its picture, from every side and taken apart. So do the flat drawings.
const centred = async (page, fail) => {
  for (const { sel, name, rig } of await hostsOf(page)) {
    await page.run((s) => document.querySelector(s).scrollIntoView({ block: "center", behavior: "instant" }), sel);
    if (!rig) {
      const off = await page.run(async (s) => {
        const svg = document.querySelector(s), frame = () => new Promise(requestAnimationFrame), own = svg.matches("[data-picture]") && transmissionStages[svg.closest("[data-rig]").dataset.rig];
        for (let i = 0; i < 300 && own && !own.peek().view; i++) await frame(); // it is only drawn once it has come into sight
        for (let i = 0; i < 3; i++) await frame();
        const box = svg.getBoundingClientRect(), all = [...svg.querySelectorAll("[data-tag], text")].map((el) => el.getBoundingClientRect()).filter((b) => b.width);
        const left = Math.max(box.left, Math.min(...all.map((b) => b.left))), right = Math.min(box.right, Math.max(...all.map((b) => b.right)));
        return ((left + right) / 2 - (box.left + box.right) / 2) / box.width * 100;
      }, sel);
      if (!(Math.abs(off) <= 2)) fail(`${name}: ${off.toFixed(1)} % to the side`);
      continue;
    }
    (await page.run(async (r) => {
      const stage = document.querySelector(`[data-rig=${r}]`), canvas = stage.querySelector("canvas"), gl = canvas.getContext("webgl"), { view, rig: model, S } = transmissionStages[r].peek();
      const out = [], settle = () => new Promise((done) => setTimeout(done, 600)), slider = stage.querySelector("[data-apart-slider]"), hand = stage.querySelector("[data-hand]");
      // The ends of the movement count together, because the picture stays still while the parts move
      const ends = hand ? [hand.max, hand.min].map((v) => () => { S[hand.dataset.hand] = v / 100; }) : r === "manual" ? [[-1, 1], [1, -1]].map(([x, y]) => () => Object.assign(S, { lx: x, ly: y })) : r === "sequential" ? [-1, 1].map((arm) => () => { S.arm = arm; }) : r === "cvt" ? [0, 1].map((g) => () => { S.g = g; }) : [() => {}];
      const measure = (what) => {
        const w = canvas.width, h = canvas.height, data = new Uint8Array(w * h * 4);
        let [left, right, low, high] = [w, 0, h, 0];
        for (const end of ends) for (const turn of model.angles.length ? [0, 40, 80] : [0]) {
          end();
          model.angles.forEach((key) => { S["a" + key] += turn; });
          model.pose(S);
          view.paint();
          gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, data);
          for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (data[(y * w + x) * 4 + 3] > 20) { left = Math.min(left, x); right = Math.max(right, x); low = Math.min(low, y); high = Math.max(high, y); }
        }
        const off = [(left + right) / 2 / w - 0.5, (low + high) / 2 / h - 0.5].map((v) => Math.round(v * 1000) / 10), fills = Math.max((right - left) / w, (high - low) / h);
        if (right < left || off.some((v) => Math.abs(v) > 2)) out.push(`${r}, ${what}: ${off[0]} % to the side, ${off[1]} % up`);
        if (fills < 0.85) out.push(`${r}, ${what}: fills only ${Math.round(fills * 100)} % of its picture`);
      };
      const looks = [...stage.querySelectorAll("[data-look]")];
      for (const button of looks) { button.click(); await settle(); measure(button.textContent); }
      looks[0].click();
      if (slider) { // the differential page has none
        slider.value = slider.max;
        slider.dispatchEvent(new Event("input", { bubbles: true }));
        await settle();
        measure("taken apart");
      }
      const only = stage.querySelector("[data-only]");
      if (only) {
        only.click(); await settle(); measure("only some parts, taken apart");
        slider.value = 0; slider.dispatchEvent(new Event("input", { bubbles: true })); await settle();
        for (const button of looks) { button.click(); await settle(); measure("only some parts, " + button.textContent); }
        const left = model.model.parts.filter((p) => !p.hide), names = left.map((p) => p.name).sort().join();
        if (names !== "Pump,Stator,Turbine" || left.some((p) => !p.blade || !p.whole)) out.push(`${r}: the button leaves ${names}, not only the whole ring of blades`);
        only.click(); await settle(); measure("all parts again");
        if (model.model.parts.some((p) => p.hide || (p.blade && p.whole))) out.push(`${r}: some parts don't come back`);
      }
      return out;
    }, rig)).forEach((text) => fail(text));
  }
};

const each = (name, task) => Object.fromEntries(["transmission", "differential"].flatMap((file) => chaptersOf(file + ".html").map((id) => [`${file} ${name} ${id}`, withPage(id, task, file + ".html")])));
// The flat pictures below the converter must go on moving when its 3D model is out of sight
const moving = async (fail) => {
  const page = await openBrowser({ width: 1440, height: 700 });
  try {
    await page.go("transmission.html#automatic", 600);
    for (const mark of ["data-round", "data-vanes"]) {
      const look = () => page.run((m) => document.querySelector(`[${m}]`).innerHTML, mark);
      await page.run((m) => { const { top } = document.querySelector(`[${m}]`).getBoundingClientRect(); scrollTo({ top: scrollY + top - 20, behavior: "instant" }); }, mark);
      await page.wait(600); // until the page has noticed that the model is out of sight
      const before = await look();
      let still = true;
      for (let tries = 0; still && tries < 20; tries++) { await page.wait(300); still = before === await look(); } // a busy computer needs a moment
      if (still) fail(`the picture ${mark} stands still when it is the only one in view`);
    }
  } finally { await page.close(); }
};

// Pause and Play only stop and start the movement. "Resume animation" is the only button that goes on with the steps.
// The 6-speed doesn't have it.
const buttons = async (page, fail) => {
  await hostsOf(page); // builds every model and pauses it
  (await page.run(() => {
    const wrong = [];
    for (const stage of document.querySelectorAll(".chapter:not([hidden]) .stage[data-rig]")) {
      const play = stage.querySelector(".play"), resume = stage.querySelector("[data-resume]"), step = stage.querySelectorAll("[data-steps] button")[1], { player, rig } = transmissionStages[stage.dataset.rig].peek();
      const is = (when, text, off, holding) => { if (play.textContent !== text || resume.disabled !== off || player.holding !== holding) wrong.push(`${stage.dataset.rig}, ${when}: ${play.textContent}, resume ${resume.disabled ? "off" : "on"}, ${player.holding ? "waiting" : "running"}`); };
      if (!play || !step) continue;
      if (rig.explain) { // its steps are only texts, so they don't start or stop anything
        for (const [button, text] of [[step, "Play"], [play, "Pause"], [step, "Pause"], [play, "Play"]]) { button.click(); if (play.textContent !== text) wrong.push(`${stage.dataset.rig}: shows ${play.textContent} instead of ${text}`); }
        continue;
      }
      if (!resume) { wrong.push(`${stage.dataset.rig} has steps, but no "Resume animation"`); continue; }
      step.click(); is("after a click on a step", "Pause", false, true);
      play.click(); is("after Pause", "Play", false, true);
      play.click(); is("after Play", "Pause", false, true);
      resume.click(); is("after Resume animation", "Pause", true, false);
      play.click(); is("after Pause while the steps run", "Play", true, false);
    }
    return wrong;
  })).forEach((text) => fail(text));
  if (!await page.run(() => !!document.querySelector(".chapter:not([hidden]) .speed"))) return;
  const turned = (value) => page.run(async (v) => { // how far the pump turns for each second that passes
    const stage = document.querySelector(".chapter:not([hidden]) .speed").closest(".stage"), slider = stage.querySelector(".speed"), play = stage.querySelector(".play"), { S } = transmissionStages[stage.dataset.rig].peek();
    stage.querySelector("canvas").scrollIntoView({ block: "center", behavior: "instant" });
    stage.querySelector("[data-steps] button").click();
    if (play.textContent === "Play") play.click();
    slider.value = v;
    slider.dispatchEvent(new Event("input", { bubbles: true }));
    await new Promise((done) => setTimeout(done, 300));
    const from = S.aP, began = performance.now();
    await new Promise((done) => setTimeout(done, 900));
    return { by: (S.aP - from) / (performance.now() - began) * 1000, says: stage.querySelector("[data-slower]").textContent };
  }, value);
  const slow = await turned(0.2), fast = await turned(2);
  if (!(fast.by > 4 * slow.by && slow.by > 0)) fail(`the Speed slider doesn't work: ${slow.by.toFixed(1)} and ${fast.by.toFixed(1)} degrees a second`);
  if (slow.says !== "900" || fast.says !== "90") fail(`the text says ${slow.says} and ${fast.says} times slower, not 900 and 90`);
};

module.exports = { "transmission moving": moving, ...each("buttons", buttons), ...Object.fromEntries(Object.keys(RIGS).map((name) => [`rigs ${name}`, sound(name)])), ...each("parts", parts), ...each("centred", centred) };
