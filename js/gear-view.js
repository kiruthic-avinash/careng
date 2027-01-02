// The 3D view for the models on transmission.html, where many parts move on their own.
// A model is { look: { yaw, pitch }, points, parts, shells, cut, pose }:
// - points: places the picture must hold, or a function that returns them.
// - parts: { name, color, shape, place, tone, hide, whole, alpha, travel }. place comes from GearKit, tone is a colour
//   for now only, and travel is how far the part moves when the model is taken apart.
// - shells: see-through housings.
// - dots: a list of { spot: [x, y, z], tone }, always of the same length, and tones: their colours. They are drawn as flat
//   round dots. They are never cut, and whatever stands in front of them hides them.
// - marks: symbols beside the drawing's arrows: { letter, small, tone, spot: [x, y, z], hide }. They always stand in front.
// - cut: { a, b, at } takes away everything on the far side of both planes. Parts with whole: true are never cut.
//   Where a solid part is cut you see the inside of its far wall. Painted in one flat colour, that looks like the cut.
// A click on a part sends the canvas a "chosen" event with its name. choose(name) lights that part up.
const GearView = (canvas, model) => {
  const { rgb, compile, axes, look, fit, hit, orbit, lineInk } = Flat3D, { STILL } = GearKit;
  const camera = { ...model.look }, stage = canvas.closest(".stage"), looks = [...stage.querySelectorAll("[data-look]")];
  const shells = model.shells ?? [], everything = [...model.parts, ...shells];
  const tones = new Map(), toneOf = (hex) => { if (!tones.has(hex)) tones.set(hex, rgb(hex)); return tones.get(hex); };
  const NOWHERE = [0, 0, 0];
  let gl = null, programs, dotBuffer, dotData, view = null, middle = NOWHERE, moving = 0, apart = 0, chosen = null;

  const PLACE = `
    attribute vec3 point; uniform mat4 view; uniform mat3 turn; uniform vec3 shift; varying vec3 spot;`;
  const CUT = `
    precision highp float; uniform vec3 cutA, cutB, cutAt; uniform float cutting; varying vec3 spot;
    bool gone() { return cutting > 0.5 && dot(spot - cutAt, cutA) > 0.0 && dot(spot - cutAt, cutB) > 0.0; }`;
  const setUp = () => {
    gl = canvas.getContext("webgl", { antialias: true, alpha: true });
    if (!gl) { canvas.parentElement.classList.add("no-3d"); return; }
    programs = {
      solid: compile(gl, `${PLACE}
        attribute vec3 normal; varying vec3 facing;
        void main() { spot = turn * point + shift; facing = turn * normal; gl_Position = view * vec4(spot, 1.0); }`, `${CUT}
        uniform vec3 color, eye, light; uniform float alpha; varying vec3 facing;
        void main() {
          if (gone()) discard;
          if (cutting > 0.5 && !gl_FrontFacing) { gl_FragColor = vec4(mix(color, vec3(1.0), 0.2), alpha); return; }
          vec3 n = normalize(facing);
          if (dot(n, eye - spot) < 0.0) n = -n;
          float lit = dot(n, light);
          float tone = 0.62 + 0.16 * smoothstep(0.08, 0.1, lit) + 0.14 * smoothstep(0.42, 0.44, lit) + 0.12 * smoothstep(0.78, 0.8, lit);
          gl_FragColor = vec4(min(color * tone, 1.0), alpha);
        }`),
      plain: compile(gl, `${PLACE}
        void main() { spot = turn * point + shift; gl_Position = view * vec4(spot, 1.0); }`, `${CUT}
        uniform vec4 ink;
        void main() { if (gone()) discard; gl_FragColor = ink; }`),
      dot: model.dots && compile(gl, `
        attribute vec3 point, normal; uniform mat4 view; uniform float wide; varying vec3 tint; varying float across;
        void main() { tint = normal; gl_Position = view * vec4(point, 1.0); across = wide / gl_Position.w; gl_PointSize = across + 1.0; }`, `
        precision mediump float; varying vec3 tint; varying float across;
        void main() {
          float edge = across * 0.5 - length(gl_PointCoord - 0.5) * (across + 1.0) + 0.5;
          if (edge <= 0.0) discard;
          gl_FragColor = vec4(tint, min(edge, 1.0));
        }`),
    };
    if (model.dots) { // one block of memory for good. A new one in every frame made some NVIDIA drivers leave out faces of the model
      dotData = new Float32Array(model.dots.length * 6);
      dotBuffer = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, dotBuffer);
      gl.bufferData(gl.ARRAY_BUFFER, dotData.byteLength, gl.DYNAMIC_DRAW);
    }
    const made = new Map(); // parts of the same shape share it
    everything.forEach((part) => {
      if (!made.has(part.shape)) made.set(part.shape, ["fill", "lines"].map((key) => {
        const buffer = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(part.shape[key]), gl.STATIC_DRAW);
        return buffer;
      }));
      part.buffers = made.get(part.shape);
    });
    gl.enable(gl.DEPTH_TEST);
    gl.polygonOffset(1, 1);
    gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  };

  const placeOf = (part) => part.place ?? STILL;
  const shiftOf = (part) => { const { t } = placeOf(part); return part.travel && apart ? t.map((v, k) => v + part.travel[k] * apart) : t; };
  const isCut = (part) => !!model.cut && !part.whole;
  const start = (program) => {
    gl.useProgram(program.program);
    gl.uniformMatrix4fv(program.at.view, false, view.matrix);
    if (!model.cut || !program.at.cutA) return;
    gl.uniform3fv(program.at.cutA, model.cut.a);
    gl.uniform3fv(program.at.cutB, model.cut.b);
    gl.uniform3fv(program.at.cutAt, model.cut.at ?? NOWHERE);
  };
  const ready = ({ at }, part, which) => {
    gl.bindBuffer(gl.ARRAY_BUFFER, part.buffers[which]);
    const wide = which ? 12 : 24;
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, wide, 0);
    if (which) gl.disableVertexAttribArray(1);
    else { gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12); }
    gl.uniformMatrix3fv(at.turn, false, placeOf(part).r);
    gl.uniform3fv(at.shift, shiftOf(part));
    gl.uniform1f(at.cutting, isCut(part) ? 1 : 0);
  };
  const fillIn = (list, alphaOf) => {
    const { solid } = programs;
    start(solid);
    gl.uniform3fv(solid.at.eye, view.eye);
    gl.uniform3fv(solid.at.light, view.light);
    list.forEach((part) => {
      ready(solid, part, 0);
      const color = toneOf(part.tone ?? part.color);
      gl.uniform3fv(solid.at.color, part.name === chosen ? color.map((v) => v * 0.45 + 0.55) : color);
      gl.uniform1f(solid.at.alpha, alphaOf(part));
      gl.drawArrays(gl.TRIANGLES, 0, part.shape.fill.length / 6);
    });
  };
  const inkIn = (list, ink) => {
    const { plain } = programs;
    start(plain);
    gl.uniform4f(plain.at.ink, ...ink);
    list.forEach((part) => { ready(plain, part, 1); gl.drawArrays(gl.LINES, 0, part.shape.lines.length / 3); });
  };

  // The symbols are letters of the page, laid over the picture
  const signs = (model.marks ?? []).map((mark) => {
    const el = document.createElement("span"), small = document.createElement("sub");
    small.textContent = mark.small;
    el.append(mark.letter, small);
    el.style.color = mark.tone;
    return { mark, el };
  });
  if (signs.length) {
    const layer = document.createElement("div");
    layer.className = "marks-3d";
    layer.setAttribute("aria-hidden", "true");
    layer.append(...signs.map(({ el }) => el));
    canvas.after(layer);
  }
  const signsIn = () => signs.forEach(({ mark, el }) => {
    const m = view.matrix, [x, y, z] = mark.spot, [a, b, w] = [0, 1, 3].map((k) => m[k] * x + m[k + 4] * y + m[k + 8] * z + m[k + 12]);
    const left = (a / w + 1) / 2 * canvas.clientWidth, top = (1 - b / w) / 2 * canvas.clientHeight;
    el.style.translate = `${left.toFixed(1)}px ${top.toFixed(1)}px`;
    el.hidden = mark.hide || apart > 0.03 || left < 20 || top < 20 || top > canvas.clientHeight - 20 || left > canvas.clientWidth - 75; // never cut off at the edge
  });

  const DOT = 0.35; // how wide a dot is, in cm
  const dotsIn = () => {
    const { dot } = programs, m = view.matrix;
    model.dots.forEach(({ spot, tone }, i) => { dotData.set(spot, i * 6); dotData.set(toneOf(model.tones[tone]), i * 6 + 3); });
    start(dot);
    gl.bindBuffer(gl.ARRAY_BUFFER, dotBuffer);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, dotData);
    gl.enableVertexAttribArray(0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0);
    gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12);
    gl.uniform1f(dot.at.wide, DOT * Math.hypot(m[1], m[5], m[9]) * canvas.height / 2); // in pixels, at a distance of 1
    gl.drawArrays(gl.POINTS, 0, model.dots.length);
  };

  const paint = () => {
    if (!gl || gl.isContextLost() || !canvas.clientWidth || !canvas.clientHeight) return;
    apart = (Number(stage.dataset.apart) || 0) / 100;
    let size;
    ({ size, middle } = fit(canvas, camera, typeof model.points === "function" ? model.points(apart) : model.points, model.middle ?? NOWHERE));
    view = look(canvas, camera, middle, size, 400);
    Flat3D.wipe(gl, canvas);
    const solidParts = model.parts.filter((p) => !p.hide && !p.alpha), clear = model.parts.filter((p) => !p.hide && p.alpha);
    gl.enable(gl.POLYGON_OFFSET_FILL);
    fillIn(solidParts, () => 1);
    gl.disable(gl.POLYGON_OFFSET_FILL);
    gl.enable(gl.BLEND);
    inkIn(solidParts, lineInk(view));
    gl.depthMask(false);
    if (model.dots && apart < 0.03) dotsIn(); // taken apart, there is no ring left for the oil to run in
    fillIn(clear, (p) => p.alpha);
    inkIn(clear, [0.72, 0.85, 0.89, 0.5]);
    gl.enable(gl.CULL_FACE);
    fillIn(shells.filter((s) => !s.hide), () => 0.12);
    gl.disable(gl.CULL_FACE);
    inkIn(shells.filter((s) => !s.hide), [0.72, 0.85, 0.89, 0.42]);
    gl.depthMask(true);
    gl.disable(gl.BLEND);
    signsIn();
  };

  /* ---------- Hover tag ---------- */
  const unplaced = (r, v) => { // undoes the turn and stretch of a part
    const [a, b, c, d, e, f, g, h, i] = r, det = a * (e * i - f * h) - d * (b * i - c * h) + g * (b * f - c * e);
    return [
      ((e * i - f * h) * v[0] + (g * f - d * i) * v[1] + (d * h - g * e) * v[2]) / det,
      ((c * h - b * i) * v[0] + (a * i - g * c) * v[1] + (g * b - a * h) * v[2]) / det,
      ((b * f - c * e) * v[0] + (d * c - a * f) * v[1] + (a * e - d * b) * v[2]) / det,
    ];
  };
  const nameAt = (px, py) => {
    if (!view) return null;
    const frame = canvas.getBoundingClientRect(), { right, up } = axes(camera);
    const dx = (px - frame.left - frame.width / 2) * view.perPixel, dy = (frame.top + frame.height / 2 - py) * view.perPixel;
    const to = middle.map((v, k) => v + right[k] * dx + up[k] * dy), d = to.map((v, k) => v - view.eye[k]);
    const gone = (far) => {
      const p = view.eye.map((v, k) => v + d[k] * far - (model.cut.at ?? NOWHERE)[k]), side = (n) => n[0] * p[0] + n[1] * p[1] + n[2] * p[2] > 0;
      return side(model.cut.a) && side(model.cut.b);
    };
    const distance = (part) => {
      const { r } = placeOf(part), t = shiftOf(part), away = unplaced(r, d);
      let far = 0;
      for (let tries = 0; tries < 12; tries++) { // looks past what has been cut away
        const next = hit(part.shape.fill, unplaced(r, view.eye.map((v, k) => v + d[k] * far - t[k])), away);
        if (next === Infinity) return Infinity;
        far += next + 1e-6;
        if (!isCut(part) || !gone(far)) return far;
      }
      return Infinity;
    };
    const nearest = (list) => list.reduce((best, part) => {
      if (part.hide) return best;
      const far = distance(part);
      return far < best.far ? { far, name: part.name } : best;
    }, { far: Infinity, name: null }).name;
    return nearest(model.parts) ?? nearest(shells);
  };
  orbit(canvas, camera, () => paint(), nameAt, (name) => canvas.dispatchEvent(new CustomEvent("chosen", { detail: name })));

  /* ---------- Buttons that turn the camera: data-look="yaw pitch" ---------- */
  const press = (chosen) => looks.forEach((b) => b.setAttribute("aria-pressed", b === chosen));
  canvas.addEventListener("turned", () => { moving++; press(null); });
  looks.forEach((button) => button.addEventListener("click", () => {
    const [yaw, pitch] = button.dataset.look.split(" ").map(Number), from = { ...camera }, own = ++moving, began = performance.now();
    const lasts = matchMedia("(prefers-reduced-motion: reduce)").matches ? 1 : 450;
    press(button);
    delete canvas.dataset.tag;
    const go = (now) => {
      if (own !== moving) return;
      const t = GearKit.ease(GearKit.clamp((now - began) / lasts));
      camera.yaw = GearKit.mix(from.yaw, yaw, t);
      camera.pitch = GearKit.mix(from.pitch, pitch, t);
      paint();
      if (t < 1) requestAnimationFrame(go);
    };
    requestAnimationFrame(go);
  }));

  /* ---------- Browsers allow only a few 3D pictures at once, so a closed chapter gives its own back ---------- */
  let started = false, asleep = null;
  canvas.addEventListener("webglcontextlost", (e) => e.preventDefault());
  canvas.addEventListener("webglcontextrestored", () => { setUp(); paint(); });
  new ResizeObserver(() => paint()).observe(canvas);
  return {
    paint, camera,
    choose: (name) => { chosen = name; paint(); },
    wake: () => {
      if (!started) { started = true; setUp(); } else if (asleep) { asleep.restoreContext(); asleep = null; }
    },
    sleep: () => {
      if (!gl || asleep || gl.isContextLost()) return;
      asleep = gl.getExtension("WEBGL_lose_context");
      asleep?.loseContext();
    },
  };
};
