// The 3D models: the car on index.html (data-model="car") and the engine on engine.html.
// Draws the shapes from js/car-model.js or js/engine-model.js with js/flat-3d.js, and shows the definitions
// from js/car-parts.js or js/engine-parts.js. Part names use the shared hover tag: the canvas gets data-tag
// for whichever part is under the cursor.
(() => {
  const root = document.querySelector(".explorer");
  if (!root) return;
  const $ = (selector) => root.querySelector(selector);
  const canvas = $("canvas"), slider = $(".apart"), toggle = $(".take-apart"), alone = $(".alone");
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  const { LENS, rgb, bind, wipe, lineInk } = Flat3D;
  const isCar = root.dataset.model === "car";
  const PARTS = isCar ? CAR_PARTS : ENGINE_PARTS, GROUPS = isCar ? CAR_GROUPS : ENGINE_GROUPS;
  const START = isCar ? { yaw: 0.8, pitch: 0.2 } : { yaw: 0.8, pitch: 0.3 };
  const parts = new Map(PARTS.map((part) => [part.id, part]));
  // Only for the car: the engine bay is seen inside the open car, and these can be opened
  const BAY = "bay", BAY_VIEW = { yaw: 0.42, pitch: 0.86 };
  const VIEWS = { front: { yaw: 0, pitch: 0.06 }, side: { yaw: Math.PI / 2, pitch: 0.06 }, rear: { yaw: Math.PI, pitch: 0.06 } };
  const open = { hood: 0, doors: 0, trunk: 0 }, wantOpen = { hood: 0, doors: 0, trunk: 0 };

  let gl = null, pieces = null, group = "all", selected = null, hovered = null, onlyOne = false;
  let apart = 0, wantApart = 0, wanted = false, last = 0;
  const camera = { ...START, zoom: 1, pan: [0, 0, 0], centre: null, size: 1 };
  let view = null, picture = null, pictureOf = "", packedFor = ""; // current matrix; the part under every pixel, and for which view

  // The camera follows these pieces, and only these move when taken apart
  const OUTLINE = new Set(["hood", "front-fender", "front-bumper", "roof", "pillar", "quarter-panel", "trunk-lid", "rear-bumper", "front-door", "rear-door", "sill"]);
  const framed = (piece) => (onlyOne && selected ? piece.part === selected : group === "all" || piece.part.group === group);
  const together = () => apart < 0.01 && wantApart === 0;
  const shown = (piece) => framed(piece) || (isCar && group === BAY && !onlyOne && together()); // the car around the engine bay
  // Behind a group on its own, a faint outline of the car shows where the parts sit
  const ghostly = (piece) => isCar && !onlyOne && group !== "all" && group !== BAY && together() && !framed(piece) && OUTLINE.has(piece.part.id);
  // How far each piece on show travels. Parts that are hidden leave wide gaps, so those are closed up.
  const GAP = 5;
  const pack = () => {
    const visible = pieces.filter(framed);
    for (const p of pieces) p.path = [...p.travel];
    for (const k of [0, 1, 2]) {
      const from = (p) => p.box[0][k] + p.travel[k];
      let reached = -Infinity, spare = 0;
      for (const p of [...visible].sort((a, b) => from(a) - from(b))) {
        if (reached > -Infinity) spare += Math.max(0, from(p) - reached - GAP);
        reached = Math.max(reached, p.box[1][k] + p.travel[k]);
        p.path[k] -= spare;
      }
    }
  };
  const list = () => PARTS.filter((p) => group === "all" || p.group === group);

  /* ---------- Drawing ---------- */
  let solid, plain, fillBuffer, lineBuffer, shadow, pick;
  const CHOSEN = rgb(isCar ? "#58b4ee" : "#ffc02e"); // the car itself is yellow

  const setUp = () => {
    gl = canvas.getContext("webgl", { antialias: true, alpha: true });
    if (!gl) return false;
    ({ solid, plain } = Flat3D.programs(gl));
    const load = (key) => {
      const width = key === "fill" ? 6 : 3, total = pieces.reduce((sum, p) => sum + p[key].length, 0), data = new Float32Array(total);
      let at = 0;
      for (const p of pieces) {
        data.set(p[key], at);
        p[key + "From"] = at / width;
        p[key + "Count"] = p[key].length / width;
        at += p[key].length;
      }
      const buffer = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      return buffer;
    };
    fillBuffer = load("fill");
    lineBuffer = load("lines");
    if (isCar) {
      const oval = Array.from({ length: 48 }, (_, i) => { // squared off, like the car
        const a = i * Math.PI / 24, bend = (v) => Math.sign(v) * Math.abs(v) ** 0.55;
        return [92 * bend(Math.cos(a)), 0, 240 * bend(Math.sin(a)) - 4];
      });
      shadow = { buffer: gl.createBuffer(), count: oval.length };
      gl.bindBuffer(gl.ARRAY_BUFFER, shadow.buffer);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(oval.flat()), gl.STATIC_DRAW);
    }
    pick = { frame: gl.createFramebuffer(), color: gl.createTexture(), depth: gl.createRenderbuffer(), w: 0, h: 0 };
    gl.enable(gl.DEPTH_TEST);
    picture = null;
    return true;
  };

  const use = (kind, buffer) => {
    const { at } = kind;
    bind(gl, kind, buffer, buffer === fillBuffer, kind === solid);
    gl.uniformMatrix4fv(at.view, false, view.matrix);
    return (piece, mode, from, count) => {
      gl.uniform3fv(at.shift, piece.path.map((v) => v * apart));
      const { hinge } = piece, turned = hinge ? open[hinge.name] : 0;
      gl.uniform1f(at.swing, turned ? hinge.angle * turned * Math.PI / 180 : 0);
      if (turned) { gl.uniform3fv(at.pivot, hinge.pivot); gl.uniform3fv(at.axis, hinge.axis); }
      gl.drawArrays(mode, from, count);
    };
  };

  /* ---------- Camera ---------- */
  const axes = () => Flat3D.axes(camera);
  // The middle of everything on show, and how tall the view must be to hold it from any side
  const frameAll = () => {
    const low = [Infinity, Infinity, Infinity], high = [-Infinity, -Infinity, -Infinity], visible = pieces.filter(framed);
    for (const { box, path } of visible) {
      for (let k = 0; k < 3; k++) {
        low[k] = Math.min(low[k], box[0][k] + path[k] * apart);
        high[k] = Math.max(high[k], box[1][k] + path[k] * apart);
      }
    }
    let centre = low.map((v, k) => (v + high[k]) / 2);
    const sin = Math.sin(START.pitch), cos = Math.cos(START.pitch), ratio = canvas.clientHeight / canvas.clientWidth;
    let size = 2;
    if (isCar) { // the car is much longer than it is wide, so it is fitted to the side you are looking from
      const { back, right, up } = axes(), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
      const corners = visible.flatMap(({ box, path }) => Array.from({ length: 8 }, (_, i) => [0, 1, 2].map((k) => box[i >> k & 1][k] + path[k] * apart)));
      if (group === "all" && !onlyOne) for (const z of [-242, 234]) corners.push([-86, 0, z], [86, 0, z]); // the shadow
      size = 300;
      for (let round = 0; round < 4; round++) { // near things look larger, so close in on the right middle and size
        let wide = [Infinity, -Infinity], tall = [Infinity, -Infinity];
        for (const p of corners) {
          const at = p.map((v, k) => v - centre[k]), near = 1 / Math.max(0.2, 1 - dot(at, back) * LENS / size), x = dot(at, right) * near, y = dot(at, up) * near;
          wide = [Math.min(wide[0], x), Math.max(wide[1], x)];
          tall = [Math.min(tall[0], y), Math.max(tall[1], y)];
        }
        const x = (wide[0] + wide[1]) / 2, y = (tall[0] + tall[1]) / 2;
        centre = centre.map((v, k) => v + right[k] * x + up[k] * y);
        size = Math.max(2, (tall[1] - tall[0]) / 2, (wide[1] - wide[0]) / 2 * ratio) * 1.05;
      }
      return { centre, size };
    }
    for (const { box, path } of visible) {
      const reach = (k) => Math.max(Math.abs(box[0][k] + path[k] * apart - centre[k]), Math.abs(box[1][k] + path[k] * apart - centre[k]));
      const around = Math.hypot(reach(0), reach(2)), tall = reach(1) * cos + around * sin;
      // The last term allows for near things looking bigger
      size = Math.max(size, Math.max(tall, around * ratio) + around * LENS * 0.8);
    }
    return { centre, size: size * 1.03 };
  };
  const aim = () => {
    view = Flat3D.look(canvas, camera, camera.centre.map((v, k) => v + camera.pan[k]), camera.size / camera.zoom, isCar ? 260 + 700 * apart : 260);
  };

  const paint = () => {
    wipe(gl, canvas);
    const visible = pieces.filter(shown), solids = visible.filter((p) => !p.clear), panes = visible.filter((p) => p.clear);
    const colour = (p) => {
      const mix = onlyOne ? 0 : p.part === selected ? 1 : p.part === hovered ? 0.45 : 0; // alone, a part keeps its own colours
      return p.rgb.map((v, k) => v + (CHOSEN[k] - v) * mix);
    };
    if (isCar && together() && !onlyOne) { // shadow on the road
      gl.enable(gl.BLEND);
      gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
      bind(gl, plain, shadow.buffer, false, false);
      gl.uniformMatrix4fv(plain.at.view, false, view.matrix);
      gl.uniform3f(plain.at.shift, 0, 0, 0);
      gl.uniform1f(plain.at.swing, 0);
      gl.uniform4f(plain.at.color, ...rgb("#16323b"), group === "all" || group === BAY ? 0.3 : 0.1);
      gl.drawArrays(gl.TRIANGLE_FAN, 0, shadow.count);
      gl.depthMask(true);
      gl.disable(gl.BLEND);
    }

    gl.enable(gl.POLYGON_OFFSET_FILL);
    gl.polygonOffset(1, 1);
    let draw = use(solid, fillBuffer);
    gl.uniform3fv(solid.at.eye, view.eye);
    gl.uniform3fv(solid.at.light, view.light);
    gl.uniform1f(solid.at.alpha, 1);
    for (const p of solids) {
      gl.uniform3fv(solid.at.color, colour(p));
      draw(p, gl.TRIANGLES, p.fillFrom, p.fillCount);
    }
    gl.disable(gl.POLYGON_OFFSET_FILL);

    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    draw = use(plain, lineBuffer);
    gl.uniform4f(plain.at.color, ...lineInk(view));
    for (const p of visible) draw(p, gl.LINES, p.linesFrom, p.linesCount);

    if (panes.length) {
      draw = use(solid, fillBuffer);
      gl.uniform1f(solid.at.alpha, onlyOne ? 0.75 : 0.45);
      gl.depthMask(false);
      for (const p of panes) {
        gl.uniform3fv(solid.at.color, colour(p));
        draw(p, gl.TRIANGLES, p.fillFrom, p.fillCount);
      }
      gl.depthMask(true);
    }
    const ghosts = pieces.filter(ghostly);
    if (ghosts.length) {
      draw = use(plain, lineBuffer);
      gl.uniform4f(plain.at.color, ...rgb("#16323b"), 0.16);
      gl.depthMask(false);
      for (const p of ghosts) draw(p, gl.LINES, p.linesFrom, p.linesCount);
      gl.depthMask(true);
    }

    // The chosen part shows faintly through whatever is in front of it
    if (selected && !onlyOne) {
      draw = use(plain, fillBuffer);
      gl.uniform4f(plain.at.color, ...CHOSEN, 0.3);
      gl.depthFunc(gl.GREATER);
      gl.depthMask(false);
      for (const p of visible) if (p.part === selected) draw(p, gl.TRIANGLES, p.fillFrom, p.fillCount);
      gl.depthMask(true);
      gl.depthFunc(gl.LESS);
    }
    gl.disable(gl.BLEND);
  };

  // Keeps drawing only while something is still moving
  const frame = (time) => {
    wanted = false;
    if (!gl || !canvas.clientWidth || !canvas.clientHeight) return;
    const step = still.matches ? 1 : 1 - Math.exp(-Math.min(0.05, (time - last) / 1000 || 0.016) * 7);
    last = time;
    apart += (wantApart - apart) * step;
    if (Math.abs(wantApart - apart) < 0.0005) apart = wantApart;
    const what = [group, onlyOne && selected?.id].join();
    if (what !== packedFor) { pack(); packedFor = what; }
    let moving = apart !== wantApart;
    for (const name of Object.keys(open)) {
      open[name] += (wantOpen[name] - open[name]) * step;
      if (Math.abs(wantOpen[name] - open[name]) < 0.001) open[name] = wantOpen[name];
      else moving = true;
    }
    if (camera.goal) { // on the way to a chosen view
      const { yaw, pitch } = camera.goal, dy = yaw - camera.yaw, dp = pitch - camera.pitch;
      const near = Math.abs(dy) + Math.abs(dp) < 0.002;
      camera.yaw += near ? dy : dy * step;
      camera.pitch += near ? dp : dp * step;
      camera.zoom += near ? 1 - camera.zoom : (1 - camera.zoom) * step;
      camera.pan = camera.pan.map((v) => near ? 0 : v * (1 - step));
      if (near) camera.goal = null; else moving = true;
    }
    showView();
    const goal = frameAll();
    if (!camera.centre) Object.assign(camera, goal);
    else {
      const gap = Math.max(Math.abs(goal.size - camera.size), ...goal.centre.map((v, k) => Math.abs(v - camera.centre[k])));
      const pull = gap < 0.02 ? 1 : step;
      camera.size += (goal.size - camera.size) * pull;
      camera.centre = camera.centre.map((v, k) => v + (goal.centre[k] - v) * pull);
      moving ||= pull < 1;
    }
    aim();
    paint();
    const now = [...view.matrix, apart, ...Object.values(open), what].join();
    if (now !== pictureOf) { picture = null; pictureOf = now; }
    if (moving) redraw();
  };
  const redraw = () => {
    if (wanted || !gl) return;
    wanted = true;
    requestAnimationFrame(frame);
  };

  /* ---------- Which part is where ---------- */
  // Draws every part once in its own flat colour, off screen, and reads that back
  const takePicture = () => {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    gl.bindFramebuffer(gl.FRAMEBUFFER, pick.frame);
    if (pick.w !== w || pick.h !== h) {
      gl.bindTexture(gl.TEXTURE_2D, pick.color);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      for (const key of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, key, gl.CLAMP_TO_EDGE);
      for (const key of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, key, gl.NEAREST);
      gl.bindRenderbuffer(gl.RENDERBUFFER, pick.depth);
      gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, w, h);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, pick.color, 0);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, pick.depth);
      Object.assign(pick, { w, h });
    }
    gl.viewport(0, 0, w, h);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const draw = use(plain, fillBuffer);
    for (const p of pieces.filter(shown)) {
      gl.uniform4f(plain.at.color, (PARTS.indexOf(p.part) + 1) / 255, 0, 0, 1);
      draw(p, gl.TRIANGLES, p.fillFrom, p.fillCount);
    }
    const data = new Uint8Array(w * h * 4);
    gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, data);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    picture = { data, w, h };
  };
  // The part at a point, or the nearest one within reach, so thin parts are easy to hit
  const partAt = (x, y, near) => {
    if (!view) return null;
    if (!picture) takePicture();
    const { data, w, h } = picture, box = canvas.getBoundingClientRect(), px = Math.floor(x - box.left), py = Math.floor(y - box.top);
    let best = 0, distance = Infinity;
    for (let dy = -near; dy <= near; dy++) for (let dx = -near; dx <= near; dx++) {
      const u = px + dx, v = h - 1 - py - dy, d = dx * dx + dy * dy;
      if (d >= distance || d > near * near || u < 0 || v < 0 || u >= w || v >= h) continue;
      const key = data[(v * w + u) * 4];
      if (key) { best = key; distance = d; }
    }
    return best ? PARTS[best - 1] : null;
  };

  /* ---------- Side panel ---------- */
  const select = (part) => {
    selected = part;
    if (!part) onlyOne = false;
    $(".about").hidden = !part;
    $(".hints").hidden = !!part;
    alone.setAttribute("aria-pressed", onlyOne);
    if (part) {
      $(".about h3").textContent = part.name;
      const [, where] = GROUPS.find(([id]) => id === part.group);
      $(".part-group").textContent = part.count > 1 ? `${where}. ${part.count} in this ${isCar ? "car" : "engine"}` : where;
      $(".what").textContent = part.what;
      $(".fails").textContent = part.fails;
      const link = $(".part-page");
      link.hidden = !part.page;
      link.setAttribute("aria-label", "Explore further: " + part.name);
      if (part.page) link.href = part.page; else link.removeAttribute("href");
      root.querySelector(".explorer-panel").scrollTop = 0;
    }
    redraw();
  };
  const stepTo = (by) => {
    const all = list(), now = all.findIndex((p) => p.id === selected?.id);
    select(parts.get(all[now < 0 ? (by > 0 ? 0 : all.length - 1) : (now + by + all.length) % all.length].id));
  };
  const takeApart = (amount) => {
    wantApart = amount;
    slider.value = Math.round(amount * 100);
    toggle.textContent = amount > 0.5 ? "Put together" : "Take apart";
    redraw();
  };
  // Turns the car to a chosen view and shows all of it
  const lookFrom = (angles) => {
    const turns = Math.round((camera.yaw - angles.yaw) / (2 * Math.PI)); // the short way round
    camera.goal = { yaw: angles.yaw + turns * 2 * Math.PI, pitch: angles.pitch };
    redraw();
  };
  // Marks the switch while the car is seen squarely from one of its three sides
  const viewSwitch = document.querySelector(".switch");
  const showView = () => {
    if (!viewSwitch) return;
    const { yaw, pitch } = camera.goal ?? camera;
    const now = Object.keys(VIEWS).findIndex((name) => Math.cos(yaw - VIEWS[name].yaw) > 0.99 && Math.abs(pitch) < 0.2 && !(group === BAY && together()));
    if (viewSwitch.dataset.stage === String(now)) return;
    viewSwitch.dataset.stage = now;
    viewSwitch.querySelectorAll("button").forEach((b, i) => { b.classList.toggle("is-on", i === now); b.setAttribute("aria-pressed", i === now); });
  };
  const openers = [...root.querySelectorAll("[data-open]")];
  const setOpen = (name, on) => {
    wantOpen[name] = on ? 1 : 0;
    openers.forEach((b) => b.setAttribute("aria-pressed", !!wantOpen[b.dataset.open]));
    redraw();
  };
  const recentre = () => {
    camera.zoom = 1;
    camera.pan = [0, 0, 0];
  };

  $(".next").addEventListener("click", () => stepTo(1));
  $(".previous").addEventListener("click", () => stepTo(-1));
  $(".begin").addEventListener("click", () => stepTo(1));
  alone.addEventListener("click", () => {
    onlyOne = !onlyOne;
    alone.setAttribute("aria-pressed", onlyOne);
    recentre();
    redraw();
  });
  slider.addEventListener("input", () => takeApart(slider.value / 100));
  toggle.addEventListener("click", () => takeApart(wantApart > 0.5 ? 0 : 1));
  const showGroup = (name) => {
    const before = group;
    group = name;
    root.querySelectorAll("[data-group]").forEach((b) => {
      b.setAttribute("aria-pressed", b.dataset.group === group);
      if (b.dataset.group === group) b.parentElement.scrollLeft = b.offsetLeft - (b.parentElement.clientWidth - b.offsetWidth) / 2; // on phones the row scrolls
    });
    root.querySelectorAll("[data-intro]").forEach((p) => { p.hidden = p.dataset.intro !== (group === BAY ? BAY : "all"); });
    onlyOne = false;
    recentre();
    select(selected && (group === "all" || selected.group === group) ? selected : null);
    if (!isCar || group === before) return;
    // The hood is open exactly while the engine bay is on show. The address remembers it, so Back works.
    if (group === BAY || before === BAY) {
      setOpen("hood", group === BAY);
      lookFrom(group === BAY ? BAY_VIEW : START);
      const hash = group === BAY ? "#engine-bay" : "";
      if (location.hash !== hash) history.pushState(null, "", hash || location.pathname + location.search);
    }
  };
  root.querySelectorAll("[data-group]").forEach((button) => button.addEventListener("click", () => showGroup(button.dataset.group)));
  if (isCar) {
    const followAddress = () => {
      const bay = location.hash === "#engine-bay";
      if (bay !== (group === BAY)) showGroup(bay ? BAY : "all");
    };
    addEventListener("popstate", followAddress);
    addEventListener("hashchange", followAddress);
    openers.forEach((b) => b.addEventListener("click", () => {
      const name = b.dataset.open, on = !wantOpen[name];
      if (name === "hood") showGroup(on ? BAY : "all"); else setOpen(name, on);
    }));
    viewSwitch.querySelectorAll("button").forEach((b) => b.addEventListener("click", () => {
      if (group === BAY && together()) showGroup("all"); // taken apart, the engine bay itself is turned
      lookFrom(VIEWS[b.dataset.view]);
    }));
    followAddress();
  }

  /* ---------- Turning, zooming and choosing ---------- */
  const zoomBy = (factor, x, y) => {
    camera.goal = null;
    const before = camera.zoom, box = canvas.getBoundingClientRect(), { right, up } = axes();
    camera.zoom = Math.max(0.8, Math.min(14, before * factor));
    if (x !== undefined && view) { // keep the point under the cursor where it is
      const k = view.perPixel * (1 - before / camera.zoom);
      const dx = (x - box.left - box.width / 2) * k, dy = (box.top + box.height / 2 - y) * k;
      camera.pan = camera.pan.map((v, i) => v + right[i] * dx + up[i] * dy);
    }
    redraw();
  };
  const slide = (dx, dy) => {
    camera.goal = null;
    const { right, up } = axes();
    camera.pan = camera.pan.map((v, i) => v + (up[i] * dy - right[i] * dx) * view.perPixel);
  };
  const turn = (dx, dy) => {
    camera.goal = null;
    camera.yaw -= dx * 0.008;
    camera.pitch = Math.max(-1.45, Math.min(1.5, camera.pitch + dy * 0.008));
  };
  // The hood opens and shuts when it is clicked. Every other part shows its definition.
  const isHood = (part) => isCar && part?.id === "hood" && !onlyOne && wantApart === 0 && (group === "all" || group === BAY);
  const tagOf = (part) => (isHood(part) ? (wantOpen.hood ? "Close hood" : "Open hood") : part.name);
  const hover = (part) => {
    if (part) canvas.dataset.tag = tagOf(part); else delete canvas.dataset.tag;
    canvas.classList.toggle("on-part", !!part);
    if (part === hovered) return;
    hovered = part;
    redraw();
  };

  const fingers = new Map();
  let travelled = 0, sliding = false;
  canvas.addEventListener("contextmenu", (e) => e.preventDefault());
  canvas.addEventListener("pointerdown", (e) => {
    if (!view) return;
    if (!fingers.size) { travelled = 0; sliding = e.button > 0 || e.shiftKey; }
    else travelled = Infinity; // a second finger is never a tap
    fingers.set(e.pointerId, [e.clientX, e.clientY]);
    canvas.setPointerCapture(e.pointerId);
    if (e.button === 1) e.preventDefault();
  });
  canvas.addEventListener("pointermove", (e) => {
    const from = fingers.get(e.pointerId);
    if (!from) {
      if (e.pointerType === "mouse") hover(partAt(e.clientX, e.clientY, 3));
      return;
    }
    const dx = e.clientX - from[0], dy = e.clientY - from[1];
    travelled += Math.hypot(dx, dy);
    if (travelled < 5) return; // a click may wobble a little
    hover(null);
    canvas.classList.add("is-turning");
    if (fingers.size === 2) {
      const other = [...fingers].find(([id]) => id !== e.pointerId)[1];
      const wide = Math.hypot(from[0] - other[0], from[1] - other[1]), now = Math.hypot(e.clientX - other[0], e.clientY - other[1]);
      slide(dx / 2, dy / 2);
      if (wide > 10 && now > 10) zoomBy(now / wide, (e.clientX + other[0]) / 2, (e.clientY + other[1]) / 2);
    } else if (sliding) slide(dx, dy);
    else turn(dx, dy);
    fingers.set(e.pointerId, [e.clientX, e.clientY]);
    redraw();
  });
  const lift = (e) => {
    if (!fingers.delete(e.pointerId)) return;
    if (fingers.size) return;
    canvas.classList.remove("is-turning");
    if (e.type === "pointercancel" || travelled >= 5 || e.button > 0) {
      if (e.pointerType !== "mouse") delete canvas.dataset.tag;
      return;
    }
    const part = partAt(e.clientX, e.clientY, e.pointerType === "mouse" ? 3 : 12);
    if (e.pointerType === "mouse") hover(part);
    else if (part) canvas.dataset.tag = tagOf(part);
    else delete canvas.dataset.tag;
    if (!part && onlyOne) return;
    if (isHood(part)) {
      hover(null);
      select(null);
      showGroup(group === BAY ? "all" : BAY);
      return;
    }
    select(part);
  };
  canvas.addEventListener("pointerup", lift);
  canvas.addEventListener("pointercancel", lift);
  canvas.addEventListener("pointerleave", () => { if (!fingers.size) hover(null); });
  canvas.addEventListener("wheel", (e) => {
    if (e.deltaY > 0 && camera.zoom <= 0.8) return; // fully zoomed out: let the page scroll
    e.preventDefault();
    zoomBy(Math.exp(-e.deltaY * (e.deltaMode ? 24 : 1) * 0.0015), e.clientX, e.clientY);
  }, { passive: false });
  canvas.addEventListener("keydown", (e) => {
    const act = {
      ArrowLeft: () => turn(-25, 0), ArrowRight: () => turn(25, 0), ArrowUp: () => turn(0, -25), ArrowDown: () => turn(0, 25),
      "+": () => zoomBy(1.25), "=": () => zoomBy(1.25), "-": () => zoomBy(0.8), Escape: () => select(null),
    }[e.key];
    if (!act || e.ctrlKey || e.metaKey) return;
    e.preventDefault();
    act();
    redraw();
  });
  $(".zoom-in").addEventListener("click", () => zoomBy(1.35));
  $(".zoom-out").addEventListener("click", () => zoomBy(1 / 1.35));
  $(".reset").addEventListener("click", () => {
    if (isCar) return lookFrom(group === BAY ? BAY_VIEW : START);
    recentre();
    Object.assign(camera, START);
    redraw();
  });

  /* ---------- Start when the chapter is first opened ---------- */
  const begin = () => {
    packedFor = "";
    pieces = (isCar ? buildCar() : buildEngine()).map(({ id, color, shape, travel, hinge, clear }) => {
      const low = [Infinity, Infinity, Infinity], high = [-Infinity, -Infinity, -Infinity];
      for (let i = 0; i < shape.fill.length; i += 6) for (let k = 0; k < 3; k++) {
        low[k] = Math.min(low[k], shape.fill[i + k]);
        high[k] = Math.max(high[k], shape.fill[i + k]);
      }
      return { part: parts.get(id), rgb: rgb(color), travel, hinge, clear, box: [low, high], fill: new Float32Array(shape.fill), lines: new Float32Array(shape.lines) };
    });
    root.classList.add("is-ready");
    if (!setUp()) root.classList.add("no-3d");
  };
  canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); gl = null; });
  canvas.addEventListener("webglcontextrestored", () => { setUp(); redraw(); });
  new ResizeObserver(() => {
    if (!canvas.clientWidth) return;
    root.style.setProperty("--above", `${root.offsetTop}px`);
    if (pieces) redraw();
    // One frame later, so the page is on screen before the shapes are worked out
    else requestAnimationFrame(() => setTimeout(() => { if (!pieces) begin(); redraw(); }));
  }).observe(canvas);
})();
