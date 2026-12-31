// Plain WebGL drawing shared by the 3D car, the 3D engine, the 3D crankshaft and the 3D superchargers: flat colours, ink lines, camera.
// Shapes come from js/solid.js: x across the engine, y up, z along it (front is +).
const Flat3D = (() => {
  const LENS = Math.tan(13 * Math.PI / 180); // half the viewing angle
  const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const INK = rgb("#16323b");

  const compile = (gl, vertex, fragment) => {
    const program = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    }
    gl.bindAttribLocation(program, 0, "point");
    gl.bindAttribLocation(program, 1, "normal");
    gl.linkProgram(program);
    const at = {};
    for (let i = 0; i < gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS); i++) {
      const { name } = gl.getActiveUniform(program, i);
      at[name] = gl.getUniformLocation(program, name);
    }
    return { program, at };
  };

  // Every shape can be shifted, and turned by swing (in radians) around an axis through pivot: doors, hood, trunk
  const PLACE = `
      attribute vec3 point; uniform mat4 view; uniform vec3 shift, pivot, axis; uniform float swing;
      vec3 swung(vec3 p) { return p * cos(swing) + cross(axis, p) * sin(swing) + axis * dot(axis, p) * (1.0 - cos(swing)); }
      vec3 placed() { return pivot + swung(point - pivot) + shift; }`;
  const programs = (gl) => ({
    // Four flat tones instead of a smooth gradient, to match the drawings on the other pages
    solid: compile(gl, `${PLACE}
      attribute vec3 normal; varying vec3 facing, spot;
      void main() { spot = placed(); facing = swung(normal); gl_Position = view * vec4(spot, 1.0); }`, `
      precision highp float; uniform vec3 color, eye, light; uniform float alpha; varying vec3 facing, spot;
      void main() {
        vec3 n = normalize(facing);
        if (dot(n, eye - spot) < 0.0) n = -n;
        float lit = dot(n, light);
        float tone = 0.62 + 0.16 * smoothstep(0.08, 0.1, lit) + 0.14 * smoothstep(0.42, 0.44, lit) + 0.12 * smoothstep(0.78, 0.8, lit);
        gl_FragColor = vec4(min(color * tone, 1.0), alpha);
      }`),
    plain: compile(gl, `${PLACE}
      void main() { gl_Position = view * vec4(placed(), 1.0); }`, `
      precision mediump float; uniform vec4 color;
      void main() { gl_FragColor = color; }`),
  });

  // Binds a buffer for one of the programs. withNormals: x y z nx ny nz per corner, otherwise x y z.
  const bind = (gl, { program }, buffer, withNormals, usesNormals) => {
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    const stride = withNormals ? 24 : 12;
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, stride, 0);
    if (usesNormals) {
      gl.enableVertexAttribArray(1);
      gl.vertexAttribPointer(1, 3, gl.FLOAT, false, stride, 12);
    } else gl.disableVertexAttribArray(1);
  };

  // Matches the drawing size to the canvas and clears it
  const wipe = (gl, canvas) => {
    const scale = Math.min(devicePixelRatio || 1, 2), w = Math.round(canvas.clientWidth * scale), h = Math.round(canvas.clientHeight * scale);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, w, h);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    // Once everything is drawn, wait for the graphics card. Without this, some NVIDIA drivers show a picture whose size has
    // just changed before all its faces are in it, and a paused drawing would stay that way.
    queueMicrotask(() => gl.finish());
  };

  // Edge lines fade as the model gets smaller, so fine parts don't turn into dark blots
  const lineInk = (view) => [...INK, Math.max(0.22, Math.min(0.8, 0.09 / view.perPixel))];

  const axes = ({ yaw, pitch }) => {
    const sy = Math.sin(yaw), cy = Math.cos(yaw), sp = Math.sin(pitch), cp = Math.cos(pitch);
    return { back: [sy * cp, sp, cy * cp], right: [cy, 0, -sy], up: [-sy * sp, cp, -cy * sp] };
  };

  // Looks at target, with size centimetres from the middle of the view to its top.
  // deep is how far in front of and behind the target things are still drawn.
  const look = (canvas, angles, target, size, deep = 260) => {
    const { back, right, up } = axes(angles), distance = size / LENS;
    const eye = target.map((v, k) => v + back[k] * distance);
    const near = Math.max(distance * 0.05, distance - deep), far = distance + deep, ratio = canvas.clientWidth / canvas.clientHeight;
    const dot = (a) => a[0] * eye[0] + a[1] * eye[1] + a[2] * eye[2];
    const f = 1 / LENS, a = (far + near) / (near - far), b = 2 * far * near / (near - far);
    const matrix = new Float32Array(16);
    for (let k = 0; k < 3; k++) {
      matrix[k * 4] = right[k] * f / ratio;
      matrix[k * 4 + 1] = up[k] * f;
      matrix[k * 4 + 2] = back[k] * a;
      matrix[k * 4 + 3] = -back[k];
    }
    matrix[12] = -dot(right) * f / ratio;
    matrix[13] = -dot(up) * f;
    matrix[14] = -dot(back) * a + b;
    matrix[15] = dot(back);
    const light = [0, 1, 2].map((k) => back[k] * 0.62 + up[k] * 0.66 - right[k] * 0.42);
    return { matrix, eye, light, perPixel: 2 * size / canvas.clientHeight };
  };

  // Centres points in the view and returns the size that just holds them. Near things look bigger, which
  // depends on the size itself, so it takes a few rounds to settle. Always starts from the same middle, or
  // the centre would drift as the view turns.
  const fit = (canvas, camera, points, start) => {
    const { back, right, up } = axes(camera), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    const ratio = canvas.clientHeight / canvas.clientWidth;
    let size = 20, middle = start;
    for (let round = 0; round < 6; round++) {
      const seen = points.map((p) => {
        const q = p.map((v, k) => v - middle[k]), near = 1 / (1 - dot(q, back) * LENS / size);
        return [dot(q, right) * near, dot(q, up) * near];
      });
      const [x, y] = [0, 1].map((k) => [Math.min(...seen.map((s) => s[k])), Math.max(...seen.map((s) => s[k]))]);
      const dx = (x[0] + x[1]) / 2, dy = (y[0] + y[1]) / 2;
      middle = middle.map((v, k) => v + right[k] * dx + up[k] * dy);
      size = 1.05 * Math.max((y[1] - y[0]) / 2, (x[1] - x[0]) / 2 * ratio);
    }
    return { size, middle };
  };

  // How far along a line (from, direction d) it first meets a shape, or Infinity
  const hit = (f, from, d) => {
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
    return nearest;
  };

  // Drag or arrow keys turn a small model's camera. nameAt(x, y) names the piece under the cursor for the
  // hover tag. A click or a tap that doesn't turn the model gives that name to chosen, if there is one.
  // Returns a function that looks up the name again, for when the model has moved.
  const orbit = (canvas, camera, paint, nameAt, chosen) => {
    let pointer = null, held = null, moved = 0;
    const nameUnder = () => {
      const name = pointer && !held && nameAt(...pointer);
      if (name) canvas.dataset.tag = name; else delete canvas.dataset.tag;
    };
    const turn = (dx, dy) => {
      camera.yaw -= dx * 0.008;
      camera.pitch = Math.max(-1.2, Math.min(1.2, camera.pitch + dy * 0.008));
      canvas.dispatchEvent(new Event("turned"));
      paint();
    };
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
      if (moved < 5) chosen?.(canvas.dataset.tag ?? null);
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
    return nameUnder;
  };

  return { LENS, rgb, compile, programs, bind, wipe, lineInk, axes, look, fit, hit, orbit };
})();
