// The 3D engine on engine.html. Draws the shapes from js/engine-model.js with
// js/flat-3d.js, and shows the definitions from js/engine-parts.js. Part names use the shared hover tag:
// the canvas gets data-tag for whichever part is under the cursor.
(() => {
  const root = document.querySelector(".explorer");
  if (!root) return;
  const $ = (selector) => root.querySelector(selector);
  const canvas = $("canvas"), slider = $(".apart"), toggle = $(".take-apart"), alone = $(".alone");
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  const { LENS, rgb, bind, wipe, lineInk } = Flat3D;
  const START = { yaw: 0.8, pitch: 0.3 };
  const parts = new Map(ENGINE_PARTS.map((part) => [part.id, part]));

  let gl = null, pieces = null, group = "all", selected = null, hovered = null, onlyOne = false;
  let apart = 0, wantApart = 0, wanted = false, last = 0;
  const camera = { ...START, zoom: 1, pan: [0, 0, 0], centre: null, size: 1 };
  let view = null, picture = null, pictureOf = "", packedFor = ""; // current matrix; the part under every pixel, and for which view

  const shown = (piece) => (onlyOne && selected ? piece.part === selected : group === "all" || piece.part.group === group);
  // How far each piece on show travels. Parts that are hidden leave wide gaps, so those are closed up.
  const GAP = 5;
  const pack = () => {
    const visible = pieces.filter(shown);
    for (const p of visible) p.path = [...p.travel];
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
  const list = () => ENGINE_PARTS.filter((p) => group === "all" || p.group === group);

  /* ---------- Drawing ---------- */
  let solid, plain, fillBuffer, lineBuffer, pick;
  const YELLOW = rgb("#ffc02e");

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
      gl.drawArrays(mode, from, count);
    };
  };

  /* ---------- Camera ---------- */
  const axes = () => Flat3D.axes(camera);
  // The middle of everything on show, and how tall the view must be to hold it from any side
  const frameAll = () => {
    const low = [Infinity, Infinity, Infinity], high = [-Infinity, -Infinity, -Infinity], visible = pieces.filter(shown);
    for (const { box, path } of visible) {
      for (let k = 0; k < 3; k++) {
        low[k] = Math.min(low[k], box[0][k] + path[k] * apart);
        high[k] = Math.max(high[k], box[1][k] + path[k] * apart);
      }
    }
    const centre = low.map((v, k) => (v + high[k]) / 2);
    const sin = Math.sin(START.pitch), cos = Math.cos(START.pitch), ratio = canvas.clientHeight / canvas.clientWidth;
    let size = 2;
    for (const { box, path } of visible) {
      const reach = (k) => Math.max(Math.abs(box[0][k] + path[k] * apart - centre[k]), Math.abs(box[1][k] + path[k] * apart - centre[k]));
      const around = Math.hypot(reach(0), reach(2)), tall = reach(1) * cos + around * sin;
      // The last term allows for near things looking bigger
      size = Math.max(size, Math.max(tall, around * ratio) + around * LENS * 0.8);
    }
    return { centre, size: size * 1.03 };
  };
  const aim = () => {
    view = Flat3D.look(canvas, camera, camera.centre.map((v, k) => v + camera.pan[k]), camera.size / camera.zoom);
  };

  const paint = () => {
    wipe(gl, canvas);
    const visible = pieces.filter(shown);

    gl.enable(gl.POLYGON_OFFSET_FILL);
    gl.polygonOffset(1, 1);
    let draw = use(solid, fillBuffer);
    gl.uniform3fv(solid.at.eye, view.eye);
    gl.uniform3fv(solid.at.light, view.light);
    for (const p of visible) {
      const mix = onlyOne ? 0 : p.part === selected ? 1 : p.part === hovered ? 0.45 : 0; // alone, a part keeps its own colours
      gl.uniform3fv(solid.at.color, p.rgb.map((v, k) => v + (YELLOW[k] - v) * mix));
      draw(p, gl.TRIANGLES, p.fillFrom, p.fillCount);
    }
    gl.disable(gl.POLYGON_OFFSET_FILL);

    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    draw = use(plain, lineBuffer);
    gl.uniform4f(plain.at.color, ...lineInk(view));
    for (const p of visible) draw(p, gl.LINES, p.linesFrom, p.linesCount);

    // The chosen part shows faintly through whatever is in front of it
    if (selected && !onlyOne) {
      draw = use(plain, fillBuffer);
      gl.uniform4f(plain.at.color, ...YELLOW, 0.3);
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
    const goal = frameAll();
    let moving = apart !== wantApart;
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
    const now = [...view.matrix, apart, what].join();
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
      gl.uniform4f(plain.at.color, (ENGINE_PARTS.indexOf(p.part) + 1) / 255, 0, 0, 1);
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
    return best ? ENGINE_PARTS[best - 1] : null;
  };

  /* ---------- Side panel ---------- */
  // A part's own page, still knowing which view the hood was opened from
  const pageOf = (part) => {
    const from = new URLSearchParams(location.search).get("from");
    const [file, section] = part.page.split("#");
    return file + (from ? "?from=" + encodeURIComponent(from) : "") + (section ? "#" + section : "");
  };

  const select = (part) => {
    selected = part;
    if (!part) onlyOne = false;
    $(".about").hidden = !part;
    $(".hints").hidden = !!part;
    alone.setAttribute("aria-pressed", onlyOne);
    if (part) {
      $(".about h3").textContent = part.name;
      const [, where] = ENGINE_GROUPS.find(([id]) => id === part.group);
      $(".part-group").textContent = part.count > 1 ? `${where}. ${part.count} in this engine` : where;
      $(".what").textContent = part.what;
      $(".fails").textContent = part.fails;
      const link = $(".part-page");
      link.hidden = !part.page;
      link.setAttribute("aria-label", "Explore further: " + part.name);
      if (part.page) link.href = pageOf(part); else link.removeAttribute("href");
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
  root.querySelectorAll("[data-group]").forEach((button) => button.addEventListener("click", () => {
    group = button.dataset.group;
    root.querySelectorAll("[data-group]").forEach((b) => b.setAttribute("aria-pressed", b === button));
    onlyOne = false;
    recentre();
    select(selected && (group === "all" || selected.group === group) ? selected : null);
  }));

  /* ---------- Turning, zooming and choosing ---------- */
  const zoomBy = (factor, x, y) => {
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
    const { right, up } = axes();
    camera.pan = camera.pan.map((v, i) => v + (up[i] * dy - right[i] * dx) * view.perPixel);
  };
  const turn = (dx, dy) => {
    camera.yaw -= dx * 0.008;
    camera.pitch = Math.max(-1.45, Math.min(1.5, camera.pitch + dy * 0.008));
  };
  const hover = (part) => {
    if (part) canvas.dataset.tag = part.name; else delete canvas.dataset.tag;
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
    else if (part) canvas.dataset.tag = part.name;
    else delete canvas.dataset.tag;
    if (!part && onlyOne) return;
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
    recentre();
    Object.assign(camera, START);
    redraw();
  });

  /* ---------- Start when the chapter is first opened ---------- */
  const begin = () => {
    packedFor = "";
    pieces = buildEngine().map(({ id, color, shape, travel }) => {
      const low = [Infinity, Infinity, Infinity], high = [-Infinity, -Infinity, -Infinity];
      for (let i = 0; i < shape.fill.length; i += 6) for (let k = 0; k < 3; k++) {
        low[k] = Math.min(low[k], shape.fill[i + k]);
        high[k] = Math.max(high[k], shape.fill[i + k]);
      }
      return { part: parts.get(id), rgb: rgb(color), travel, box: [low, high], fill: new Float32Array(shape.fill), lines: new Float32Array(shape.lines) };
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
