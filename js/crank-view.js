// The turning 3D crankshaft on crankshaft.html: the same shape as in the 3D engine, from js/engine-model.js.
// js/engine-animation.js calls the function this returns with the crank angle, so it turns with the piston
// beside it. Drag it to look from another side. The hover tag names whichever piece is under the cursor.
const crankView = (canvas) => {
  const { LENS, rgb, programs, bind, wipe, lineInk, axes, look } = Flat3D;
  const camera = { yaw: 0.95, pitch: 0.3 };
  // Circles the turning shaft always stays inside: [place along it, radius]
  const OUTLINE = [[30, 1.7], [18.4, 7.2], [-18.4, 7.2], [-22.6, 4.2]].flatMap(([z, r]) =>
    Array.from({ length: 24 }, (_, i) => [r * Math.cos(i * Math.PI / 12), r * Math.sin(i * Math.PI / 12), z]));
  const shape = buildCrankshaft(), color = rgb(CRANK.color);
  let gl = null, solid, plain, buffers, angle = 0, view = null, middle, pointer = null, held = null;

  const setUp = () => {
    gl = canvas.getContext("webgl", { antialias: true, alpha: true });
    if (!gl) return;
    ({ solid, plain } = programs(gl));
    buffers = ["fill", "lines"].map((key) => {
      const buffer = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(shape[key]), gl.STATIC_DRAW);
      return buffer;
    });
    gl.enable(gl.DEPTH_TEST);
    gl.polygonOffset(1, 1);
    gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  };

  // Clockwise seen from the front. Turning the view the other way round the shaft gives the same picture.
  const spun = ([x, y, z]) => {
    const t = angle * Math.PI / 180, c = Math.cos(t), s = Math.sin(t);
    return [x * c - y * s, x * s + y * c, z];
  };

  // Centres the shaft from this side and returns the size that just holds it. Near things look bigger,
  // which depends on the size itself, so it takes a few rounds to settle.
  const fit = () => {
    const { back, right, up } = axes(camera), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    const ratio = canvas.clientHeight / canvas.clientWidth;
    let size = 20;
    middle = [0, 0, 3.7]; // always from the shaft itself, or the centre would drift as the view turns
    for (let round = 0; round < 6; round++) {
      const seen = OUTLINE.map((p) => {
        const q = p.map((v, k) => v - middle[k]), near = 1 / (1 - dot(q, back) * LENS / size);
        return [dot(q, right) * near, dot(q, up) * near];
      });
      const [x, y] = [0, 1].map((k) => [Math.min(...seen.map((s) => s[k])), Math.max(...seen.map((s) => s[k]))]);
      const dx = (x[0] + x[1]) / 2, dy = (y[0] + y[1]) / 2;
      middle = middle.map((v, k) => v + right[k] * dx + up[k] * dy);
      size = 1.05 * Math.max((y[1] - y[0]) / 2, (x[1] - x[0]) / 2 * ratio);
    }
    return size;
  };

  const paint = () => {
    if (!gl || !canvas.clientWidth || !canvas.clientHeight) return;
    const size = fit(); // also moves the middle, so it comes first
    view = look(canvas, camera, middle, size);
    const m = view.matrix, t = angle * Math.PI / 180, c = Math.cos(t), s = Math.sin(t), turned = new Float32Array(m);
    for (let k = 0; k < 4; k++) {
      turned[k] = m[k] * c - m[k + 4] * s;
      turned[k + 4] = m[k] * s + m[k + 4] * c;
    }
    wipe(gl, canvas);
    const draw = (kind, buffer, filled) => {
      bind(gl, kind, buffer, filled, filled);
      gl.uniformMatrix4fv(kind.at.view, false, turned);
      gl.uniform3f(kind.at.shift, 0, 0, 0);
      if (kind === solid) gl.uniform1f(kind.at.alpha, 1);
    };
    gl.enable(gl.POLYGON_OFFSET_FILL);
    draw(solid, buffers[0], true);
    gl.uniform3fv(solid.at.eye, spun(view.eye));
    gl.uniform3fv(solid.at.light, spun(view.light));
    gl.uniform3fv(solid.at.color, color);
    gl.drawArrays(gl.TRIANGLES, 0, shape.fill.length / 6);
    gl.disable(gl.POLYGON_OFFSET_FILL);
    gl.enable(gl.BLEND);
    draw(plain, buffers[1], false);
    gl.uniform4f(plain.at.color, ...lineInk(view));
    gl.drawArrays(gl.LINES, 0, shape.lines.length / 3);
    gl.disable(gl.BLEND);
  };

  /* ---------- Hover tag ---------- */
  // Where a line from the eye through a point on the screen first meets the shaft
  const touched = (px, py) => {
    const box = canvas.getBoundingClientRect(), { right, up } = axes(camera);
    const dx = (px - box.left - box.width / 2) * view.perPixel, dy = (box.top + box.height / 2 - py) * view.perPixel;
    const from = spun(view.eye), to = spun(middle.map((v, k) => v + right[k] * dx + up[k] * dy));
    const d = to.map((v, k) => v - from[k]), f = shape.fill;
    let nearest = Infinity;
    for (let i = 0; i < f.length; i += 18) { // one triangle at a time
      const ux = f[i + 6] - f[i], uy = f[i + 7] - f[i + 1], uz = f[i + 8] - f[i + 2];
      const wx = f[i + 12] - f[i], wy = f[i + 13] - f[i + 1], wz = f[i + 14] - f[i + 2];
      const hx = d[1] * wz - d[2] * wy, hy = d[2] * wx - d[0] * wz, hz = d[0] * wy - d[1] * wx;
      const area = ux * hx + uy * hy + uz * hz;
      if (Math.abs(area) < 1e-12) continue;
      const sx = from[0] - f[i], sy = from[1] - f[i + 1], sz = from[2] - f[i + 2], u = (sx * hx + sy * hy + sz * hz) / area;
      if (u < 0 || u > 1) continue;
      const qx = sy * uz - sz * uy, qy = sz * ux - sx * uz, qz = sx * uy - sy * ux, v = (d[0] * qx + d[1] * qy + d[2] * qz) / area;
      if (v < 0 || u + v > 1) continue;
      const far = (wx * qx + wy * qy + wz * qz) / area;
      if (far > 0 && far < nearest) nearest = far;
    }
    return nearest < Infinity ? from.map((v, k) => v + d[k] * nearest) : null;
  };
  const nameOf = ([, y, z]) => {
    if (z > CRANK.end + 0.21) return "Front end";
    if (z < -CRANK.end) return "Flywheel flange";
    const i = CRANK.rows.findIndex((row) => Math.abs(z - row) < 3.501);
    if (i < 0) return "Main journal";
    if (Math.abs(z - CRANK.rows[i]) < 1.399) return "Crank pin";
    return y * CRANK.up[i] < -2.7 ? "Counterweight" : "Crank web";
  };
  const nameUnder = () => {
    const spot = pointer && !held && view && touched(...pointer);
    if (spot) canvas.dataset.tag = nameOf(spot); else delete canvas.dataset.tag;
  };

  /* ---------- Looking from another side ---------- */
  const turn = (dx, dy) => {
    camera.yaw -= dx * 0.008;
    camera.pitch = Math.max(-1.2, Math.min(1.2, camera.pitch + dy * 0.008));
    paint();
  };
  let moved = 0;
  canvas.addEventListener("pointerdown", (e) => {
    if (e.button || !e.isPrimary) return;
    held = [e.clientX, e.clientY];
    moved = 0;
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener("pointermove", (e) => {
    if (!e.isPrimary) return;
    if (!held) {
      if (e.pointerType === "mouse") { pointer = [e.clientX, e.clientY]; nameUnder(); }
      return;
    }
    const dx = e.clientX - held[0], dy = e.clientY - held[1];
    moved += Math.hypot(dx, dy);
    if (moved < 5) return;
    delete canvas.dataset.tag;
    canvas.classList.add("is-turning");
    held = [e.clientX, e.clientY];
    turn(dx, e.pointerType === "mouse" ? dy : 0); // up and down on a phone scrolls the page
  });
  const letGo = (e) => {
    if (!held) return;
    held = null;
    canvas.classList.remove("is-turning");
    if (e.type === "pointercancel") return;
    pointer = e.pointerType === "mouse" || moved < 5 ? [e.clientX, e.clientY] : null;
    nameUnder();
    if (e.pointerType !== "mouse") pointer = null;
  };
  canvas.addEventListener("pointerup", letGo);
  canvas.addEventListener("pointercancel", letGo);
  canvas.addEventListener("pointerleave", () => { pointer = null; if (!held) delete canvas.dataset.tag; });
  canvas.addEventListener("keydown", (e) => {
    const step = { ArrowLeft: -25, ArrowRight: 25 }[e.key];
    if (!step || e.ctrlKey || e.metaKey || e.altKey) return;
    e.preventDefault();
    turn(step, 0);
  });

  canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); gl = null; });
  canvas.addEventListener("webglcontextrestored", () => { setUp(); paint(); });
  setUp();
  if (!gl) canvas.parentElement.classList.add("no-3d");
  new ResizeObserver(paint).observe(canvas);
  return (deg) => {
    angle = deg % 360;
    paint();
  };
};
