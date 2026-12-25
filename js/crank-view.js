// The turning 3D crankshaft on crankshaft.html: the same shape as in the 3D engine, from js/engine-model.js.
// js/engine-animation.js calls the function this returns with the crank angle, so it turns with the piston
// beside it. Drag it to look from another side. The hover tag names whichever piece is under the cursor.
const crankView = (canvas) => {
  const { rgb, programs, bind, wipe, lineInk, axes, look, fit, hit, orbit } = Flat3D;
  const camera = { yaw: 0.95, pitch: 0.3 };
  // Circles the turning shaft always stays inside: [place along it, radius]
  const OUTLINE = [[30, 1.7], [18.4, 7.2], [-18.4, 7.2], [-22.6, 4.2]].flatMap(([z, r]) =>
    Array.from({ length: 24 }, (_, i) => [r * Math.cos(i * Math.PI / 12), r * Math.sin(i * Math.PI / 12), z]));
  const shape = buildCrankshaft(), color = rgb(CRANK.color);
  let gl = null, solid, plain, buffers, angle = 0, view = null, middle;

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

  const paint = () => {
    if (!gl || !canvas.clientWidth || !canvas.clientHeight) return;
    let size;
    ({ size, middle } = fit(canvas, camera, OUTLINE, [0, 0, 3.7]));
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
    const d = to.map((v, k) => v - from[k]), far = hit(shape.fill, from, d);
    return far < Infinity ? from.map((v, k) => v + d[k] * far) : null;
  };
  const nameOf = ([, y, z]) => {
    if (z > CRANK.end + 0.21) return "Front end";
    if (z < -CRANK.end) return "Flywheel flange";
    const i = CRANK.rows.findIndex((row) => Math.abs(z - row) < 3.501);
    if (i < 0) return "Main journal";
    if (Math.abs(z - CRANK.rows[i]) < 1.399) return "Crank pin";
    return y * CRANK.up[i] < -2.7 ? "Counterweight" : "Crank web";
  };
  orbit(canvas, camera, paint, (x, y) => {
    const spot = view && touched(x, y);
    return spot && nameOf(spot);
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
