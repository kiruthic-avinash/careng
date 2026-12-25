// Small kit for building 3D shapes from outlines. Used by js/engine-model.js and js/car-model.js.
// A shape is { fill, lines }: triangles as x y z nx ny nz per corner, and edge lines as x y z.
// Lengths are in centimetres: x across the engine, y up, z along it (front is +).
const Solid = (() => {
  const RAD = Math.PI / 180;

  /* ---------- Flat outlines, as lists of [u, v] ---------- */
  const arc = (cu, cv, r, from, to, n = 16) => Array.from({ length: n + 1 }, (_, i) => {
    const a = (from + (to - from) * i / n) * RAD;
    return [cu + r * Math.cos(a), cv + r * Math.sin(a)];
  });
  const circle = (r, n = 32, cu = 0, cv = 0) => arc(cu, cv, r, 0, 360, n).slice(0, -1);
  // Rounds every corner of an outline
  const rounded = (points, r, n = 4) => points.flatMap((p, i) => {
    const toward = (q) => {
      const d = Math.hypot(q[0] - p[0], q[1] - p[1]), k = Math.min(r, d / 2.01) / d;
      return [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k];
    };
    const a = toward(points.at(i - 1)), b = toward(points[(i + 1) % points.length]);
    return Array.from({ length: n + 1 }, (_, j) => {
      const t = j / n, s = 1 - t;
      return [0, 1].map((k) => s * s * a[k] + 2 * s * t * p[k] + t * t * b[k]);
    });
  });
  const rect = (u0, u1, v0, v1, r = 0) => {
    const corners = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
    return r ? rounded(corners, r) : corners;
  };
  const area = (p) => p.reduce((sum, a, i) => {
    const b = p[(i + 1) % p.length];
    return sum + (a[0] * b[1] - b[0] * a[1]) / 2;
  }, 0);
  const wound = (p, sign) => (area(p) * sign < 0 ? [...p].reverse() : p);
  // Moves an outline inwards by d, keeping the same number of points
  const inset = (points, d) => {
    const p = wound(points, 1);
    return p.map((b, i) => {
      const a = p.at(i - 1), c = p[(i + 1) % p.length];
      const normal = (s, e) => { const l = Math.hypot(e[0] - s[0], e[1] - s[1]); return [(s[1] - e[1]) / l, (e[0] - s[0]) / l]; };
      const m = normal(a, b), n = normal(b, c), k = d / (1 + m[0] * n[0] + m[1] * n[1]);
      return [b[0] + (m[0] + n[0]) * k, b[1] + (m[1] + n[1]) * k];
    });
  };
  // Toothed wheel outline, four points to a tooth
  const teeth = (n, root, tip) => Array.from({ length: n * 4 }, (_, i) => {
    const a = (Math.floor(i / 4) + [0, 0.18, 0.5, 0.68][i % 4]) * 2 * Math.PI / n, r = i % 4 === 1 || i % 4 === 2 ? tip : root;
    return [r * Math.cos(a), r * Math.sin(a)];
  });
  const hexagon = (r, cu = 0, cv = 0) => circle(r, 6, cu, cv);

  /* ---------- Cutting an outline with holes into triangles (ear clipping) ---------- */
  const cross = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  const same = (a, b) => Math.abs(a[0] - b[0]) < 1e-9 && Math.abs(a[1] - b[1]) < 1e-9;
  const within = (p, a, b, c) => cross(a, b, p) >= -1e-10 && cross(b, c, p) >= -1e-10 && cross(c, a, p) >= -1e-10;
  // Is m inside the corner that the outline makes at index i?
  const faces = (poly, i, m) => {
    const a = poly.at(i - 1), b = poly[i], c = poly[(i + 1) % poly.length];
    return cross(a, b, c) >= 0
      ? cross(a, b, m) >= 0 && cross(b, c, m) >= 0
      : cross(a, b, m) >= 0 || cross(b, c, m) >= 0;
  };
  const triangulate = (outline, holes = []) => {
    let poly = wound(outline, 1);
    const cuts = holes.map((h) => {
      const hole = wound(h, -1);
      const first = hole.reduce((best, p, i) => (p[0] > hole[best][0] ? i : best), 0);
      return [...hole.slice(first), ...hole.slice(0, first)];
    }).sort((a, b) => b[0][0] - a[0][0]);
    for (const hole of cuts) { // join each hole to the outline with a seam
      const m = hole[0];
      let x = Infinity, seam = -1;
      poly.forEach((a, i) => {
        const b = poly[(i + 1) % poly.length];
        if (a[1] > m[1] || b[1] < m[1] || a[1] === b[1]) return;
        const at = a[0] + (m[1] - a[1]) * (b[0] - a[0]) / (b[1] - a[1]);
        if (at >= m[0] && at < x) { x = at; seam = a[0] > b[0] ? i : (i + 1) % poly.length; }
      });
      const hit = [x, m[1]], far = poly[seam];
      let flattest = Infinity;
      poly.forEach((p, i) => {
        if (p[0] < m[0] || !faces(poly, i, m)) return;
        const inside = far[1] > m[1] ? within(p, m, hit, far) : within(p, m, far, hit);
        if (!inside && !same(p, far)) return;
        const slope = Math.abs(p[1] - m[1]) / (p[0] - m[0] + 1e-12) + (p[0] - m[0]) * 1e-9;
        if (slope < flattest) { flattest = slope; seam = i; }
      });
      poly = [...poly.slice(0, seam + 1), ...hole, m, ...poly.slice(seam)];
    }
    const out = [], left = [...poly];
    let i = 0, tried = 0;
    while (left.length > 3) {
      const n = left.length, a = left[(i + n - 1) % n], b = left[i % n], c = left[(i + 1) % n];
      const turn = cross(a, b, c), stuck = tried > n;
      const ear = Math.abs(turn) < 1e-12 || (turn > 0 && (stuck
        || !left.some((p) => !same(p, a) && !same(p, b) && !same(p, c) && within(p, a, b, c))));
      if (ear) {
        if (turn > 1e-12) out.push([a, b, c]);
        left.splice(i % n, 1);
        i = (i % n) + (tried ? 0 : 1); // spread the cuts out
        tried = 0;
      } else { i++; tried++; }
      i %= left.length;
      if (tried > n * 2) break;
    }
    if (left.length === 3) out.push(left);
    return out;
  };

  /* ---------- Loose triangles to finished shape: smooth curves, lines on sharp edges ---------- */
  const finish = (tris) => {
    const ids = new Map(), corner = [], face = [], around = [], edges = new Map();
    // Corners within a hundredth of a millimetre count as one, up to 65 cm from the middle.
    // Larger shapes, such as car panels, use a coarser grid that holds up to 3 metres.
    const fine = tris.every((t) => t.every((p) => p.every((v) => Math.abs(v) < 65))) ? 1000 : 200;
    const grid = (v) => Math.round(v * fine) + 65536;
    const idOf = (p) => {
      const key = (grid(p[0]) * 131072 + grid(p[1])) * 131072 + grid(p[2]);
      if (!ids.has(key)) { ids.set(key, ids.size); around.push([]); }
      return ids.get(key);
    };
    for (const t of tris) {
      const [a, b, c] = t, u = b.map((v, k) => v - a[k]), w = c.map((v, k) => v - a[k]);
      const n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
      const size = Math.hypot(...n);
      if (size < 1e-9) continue;
      const f = face.length, own = t.map(idOf);
      face.push({ n, unit: n.map((v) => v / size) });
      corner.push({ t, own });
      own.forEach((v, k) => {
        around[v].push(f);
        const next = own[(k + 1) % 3], key = v < next ? v * 1048576 + next : next * 1048576 + v;
        if (!edges.has(key)) edges.set(key, { ends: [t[k], t[(k + 1) % 3]], faces: [] });
        edges.get(key).faces.push(f);
      });
    }
    const alike = (f, g) => face[f].unit.reduce((s, v, k) => s + v * face[g].unit[k], 0) > 0.8;
    const fill = [], lines = [];
    corner.forEach(({ t, own }, f) => own.forEach((v, k) => {
      const n = [0, 0, 0];
      for (const g of around[v]) if (alike(f, g)) face[g].n.forEach((q, j) => { n[j] += q; });
      const l = Math.hypot(...n);
      fill.push(...t[k], n[0] / l, n[1] / l, n[2] / l);
    }));
    for (const { ends, faces: near } of edges.values()) {
      if (near.length === 1 || near.some((f) => !alike(near[0], f))) lines.push(...ends[0], ...ends[1]);
    }
    return { fill, lines };
  };

  /* ---------- Solids ---------- */
  // Where an outline's u, v and depth w end up for each axis
  const place = {
    x: (u, v, w) => [w, v, u], // u is z, v is y
    y: (u, v, w) => [u, w, v], // u is x, v is z
    z: (u, v, w) => [u, v, w],
  };
  const quad = (a, b, c, d) => [[a, b, c], [a, c, d]];
  const extrude = (axis, outline, from, to, holes = []) => {
    const at = place[axis], tris = [];
    for (const [a, b, c] of triangulate(outline, holes)) {
      tris.push([at(...a, to), at(...b, to), at(...c, to)], [at(...c, from), at(...b, from), at(...a, from)]);
    }
    for (const loop of [wound(outline, 1), ...holes.map((h) => wound(h, -1))]) {
      loop.forEach((a, i) => {
        const b = loop[(i + 1) % loop.length];
        tris.push(...quad(at(...a, from), at(...b, from), at(...b, to), at(...a, to)));
      });
    }
    return finish(tris);
  };
  // A strip between two lines with the same number of points: frames, gears, chains, belts
  const band = (axis, outer, inner, from, to, closed = true) => {
    const at = place[axis], tris = [], n = outer.length;
    for (let i = 0; i < (closed ? n : n - 1); i++) {
      const j = (i + 1) % n, [a, b, c, d] = [outer[i], outer[j], inner[j], inner[i]];
      tris.push(...quad(at(...a, from), at(...b, from), at(...b, to), at(...a, to)),
        ...quad(at(...c, from), at(...d, from), at(...d, to), at(...c, to)),
        ...quad(at(...a, to), at(...b, to), at(...c, to), at(...d, to)),
        ...quad(at(...b, from), at(...a, from), at(...d, from), at(...c, from)));
    }
    if (!closed) {
      const m = n - 1;
      tris.push(...quad(at(...inner[0], from), at(...outer[0], from), at(...outer[0], to), at(...inner[0], to)),
        ...quad(at(...outer[m], from), at(...inner[m], from), at(...inner[m], to), at(...outer[m], to)));
    }
    return finish(tris);
  };
  const frame = (axis, outline, wall, from, to) => band(axis, wound(outline, 1), inset(outline, wall), from, to);
  // Spins a profile of [radius, height] around an axis
  const lathe = (axis, profile, n = 32, closed = false) => {
    const tris = [], count = closed ? profile.length : profile.length - 1;
    const at = (r, h, i) => {
      const a = (i % n) * 2 * Math.PI / n;
      return place[axis](r * Math.cos(a), r * Math.sin(a), h);
    };
    for (let k = 0; k < count; k++) {
      const [r0, h0] = profile[k], [r1, h1] = profile[(k + 1) % profile.length];
      for (let i = 0; i < n; i++) tris.push(...quad(at(r0, h0, i), at(r0, h0, i + 1), at(r1, h1, i + 1), at(r1, h1, i)));
    }
    return finish(tris);
  };
  const rod = (axis, r, from, to, n = 24) => lathe(axis, [[0, from], [r, from], [r, to], [0, to]], n);
  const pipe = (axis, inner, outer, from, to, n = 32) => lathe(axis, [[inner, from], [outer, from], [outer, to], [inner, to]], n, true);
  const box = (x0, x1, y0, y1, z0, z1, r = 0) => extrude("y", rect(x0, x1, z0, z1, r), y0, y1);
  // Joins two outlines of equal length at different heights, with a floor
  const tray = (top, y0, bottom, y1) => {
    const tris = [], a = wound(top, 1), b = wound(bottom, 1);
    a.forEach((p, i) => {
      const j = (i + 1) % a.length;
      tris.push(...quad([p[0], y0, p[1]], [a[j][0], y0, a[j][1]], [b[j][0], y1, b[j][1]], [b[i][0], y1, b[i][1]]));
    });
    for (const [p, q, r] of triangulate(b)) tris.push([[p[0], y1, p[1]], [q[0], y1, q[1]], [r[0], y1, r[1]]]);
    return finish(tris);
  };
  // Curve through 3D points, then a round tube along it. radius may depend on t from 0 to 1
  const curve = (p, per = 6) => {
    const out = [];
    for (let i = 0; i < p.length - 1; i++) {
      const [a, b, c, d] = [p[Math.max(0, i - 1)], p[i], p[i + 1], p[Math.min(p.length - 1, i + 2)]];
      for (let j = 0; j < per; j++) {
        const t = j / per;
        out.push([0, 1, 2].map((k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3)));
      }
    }
    return [...out, p.at(-1)];
  };
  const tube = (path, radius, n = 14) => {
    const size = typeof radius === "function" ? radius : () => radius;
    const unit = (v) => { const l = Math.hypot(...v); return v.map((q) => q / l); };
    const times = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    let side = null;
    const rings = path.map((p, i) => {
      const before = path[Math.max(0, i - 1)], after = path[Math.min(path.length - 1, i + 1)];
      const along = unit(after.map((v, k) => v - before[k]));
      if (!side) side = unit(times(along, Math.abs(along[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]));
      const lean = side.reduce((s, v, k) => s + v * along[k], 0);
      side = unit(side.map((v, k) => v - along[k] * lean)); // carried along, so the tube never twists
      const up = times(along, side), r = size(i / (path.length - 1));
      return Array.from({ length: n }, (_, j) => {
        const a = j * 2 * Math.PI / n;
        return p.map((v, k) => v + r * (Math.cos(a) * side[k] + Math.sin(a) * up[k]));
      });
    });
    const tris = [];
    rings.slice(1).forEach((ring, i) => ring.forEach((_, j) => {
      const k = (j + 1) % n;
      tris.push(...quad(rings[i][j], rings[i][k], ring[k], ring[j]));
    }));
    [[rings[0], path[0]], [rings.at(-1), path.at(-1)]].forEach(([ring, centre], end) => ring.forEach((p, j) => {
      const q = ring[(j + 1) % n];
      tris.push(end ? [centre, p, q] : [centre, q, p]);
    }));
    return finish(tris);
  };

  // Skin over rows of points with the same number of points in each
  const skin = (rows) => finish(rows.slice(1).flatMap((row, i) => row.slice(1).flatMap((p, j) => quad(rows[i][j], rows[i][j + 1], p, row[j]))));
  // Lays a flat outline onto a curved surface. It is cut into cells first, so that it can bend.
  const patch = (outline, cell, onto) => {
    const clip = (poly, k, limit, sign) => {
      const out = [];
      poly.forEach((a, i) => {
        const b = poly[(i + 1) % poly.length], da = (a[k] - limit) * sign, db = (b[k] - limit) * sign;
        if (da >= 0) out.push(a);
        if ((da > 0 && db < 0) || (da < 0 && db > 0)) {
          const t = da / (da - db), p = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
          p[k] = limit;
          out.push(p);
        }
      });
      return out;
    };
    const tidy = (poly) => poly.filter((p, i) => Math.hypot(p[0] - poly.at(i - 1)[0], p[1] - poly.at(i - 1)[1]) > 1e-6);
    const range = (poly, k) => { const v = poly.map((p) => p[k]); return [Math.floor(Math.min(...v) / cell), Math.ceil(Math.max(...v) / cell)]; };
    const tris = [], flat = new Map(), [from, to] = range(outline, 0);
    for (let i = from; i < to; i++) {
      const strip = tidy(clip(clip(outline, 0, i * cell, 1), 0, (i + 1) * cell, -1));
      if (strip.length < 3) continue;
      const [low, high] = range(strip, 1);
      for (let j = low; j < high; j++) {
        const piece = tidy(clip(clip(strip, 1, j * cell, 1), 1, (j + 1) * cell, -1));
        if (piece.length < 3 || Math.abs(area(piece)) < 1e-6) continue;
        for (const t of triangulate(piece)) tris.push(t.map(([u, v]) => { const p = onto(u, v); flat.set(p.map((q) => q.toFixed(3)).join(), [u, v]); return p; }));
      }
    }
    // Shade by the surface itself, so that the light runs on evenly from one panel to the next
    const shape = finish(tris), { fill } = shape;
    for (let i = 0; i < fill.length; i += 6) {
      const at = flat.get([fill[i], fill[i + 1], fill[i + 2]].map((q) => q.toFixed(3)).join());
      if (!at) continue;
      const [u, v] = at, across = (a, b) => a.map((q, k) => b[k] - q);
      const a = across(onto(u - 0.3, v), onto(u + 0.3, v)), b = across(onto(u, v - 0.3), onto(u, v + 0.3));
      const n = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
      const way = Math.sign(n[0] * fill[i + 3] + n[1] * fill[i + 4] + n[2] * fill[i + 5]) / Math.hypot(...n);
      n.forEach((q, k) => { fill[i + 3 + k] = q * way; });
    }
    // The surface is smooth, so only its outline gets a line
    const uv = (i) => flat.get(shape.lines.slice(i, i + 3).map((q) => q.toFixed(3)).join());
    const onOutline = (p) => outline.some((a, i) => {
      const b = outline[(i + 1) % outline.length], w = [b[0] - a[0], b[1] - a[1]], long = w[0] ** 2 + w[1] ** 2;
      const t = long ? Math.max(0, Math.min(1, ((p[0] - a[0]) * w[0] + (p[1] - a[1]) * w[1]) / long)) : 0;
      return Math.hypot(a[0] + w[0] * t - p[0], a[1] + w[1] * t - p[1]) < 0.004;
    });
    const lines = [];
    for (let i = 0; i < shape.lines.length; i += 6) {
      const a = uv(i), b = uv(i + 3);
      if (!a || !b || onOutline([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2])) lines.push(...shape.lines.slice(i, i + 6));
    }
    return { fill, lines };
  };

  /* ---------- Moving and joining finished shapes ---------- */
  const change = (shape, point, turn) => {
    const fill = new Array(shape.fill.length), lines = new Array(shape.lines.length);
    for (let i = 0; i < fill.length; i += 3) {
      const v = (i % 6 ? turn : point)(shape.fill[i], shape.fill[i + 1], shape.fill[i + 2]);
      fill[i] = v[0]; fill[i + 1] = v[1]; fill[i + 2] = v[2];
    }
    for (let i = 0; i < lines.length; i += 3) {
      const v = point(shape.lines[i], shape.lines[i + 1], shape.lines[i + 2]);
      lines[i] = v[0]; lines[i + 1] = v[1]; lines[i + 2] = v[2];
    }
    return { fill, lines };
  };
  const move = (shape, dx, dy, dz) => change(shape, (x, y, z) => [x + dx, y + dy, z + dz], (x, y, z) => [x, y, z]);
  // Turns around z, anticlockwise seen from the front
  const lean = (shape, deg) => {
    const c = Math.cos(deg * RAD), s = Math.sin(deg * RAD), spin = (x, y, z) => [x * c - y * s, x * s + y * c, z];
    return change(shape, spin, spin);
  };
  // Turns around x: positive tips the top forwards, towards +z
  const tip = (shape, deg) => {
    const c = Math.cos(deg * RAD), s = Math.sin(deg * RAD), spin = (x, y, z) => [x, y * c - z * s, y * s + z * c];
    return change(shape, spin, spin);
  };
  // Turns around y: positive takes the front towards +x
  const spin = (shape, deg) => {
    const c = Math.cos(deg * RAD), s = Math.sin(deg * RAD), at = (x, y, z) => [x * c + z * s, y, z * c - x * s];
    return change(shape, at, at);
  };
  // The same shape on the other side of the car
  const mirror = (shape) => change(shape, (x, y, z) => [-x, y, z], (x, y, z) => [-x, y, z]);
  const join = (...shapes) => {
    const all = shapes.flat(Infinity), out = { fill: [], lines: [] };
    for (const s of all) for (const key of ["fill", "lines"]) for (const v of s[key]) out[key].push(v);
    return out;
  };

  // Path of a chain or belt around circles [u, v, r], given anticlockwise: points and outward directions
  const wrap = (circles, step) => {
    const normals = circles.map(([u, v, r], i) => {
      const [p, q, s] = circles[(i + 1) % circles.length], du = p - u, dv = q - v, d = Math.hypot(du, dv);
      const k = (r - s) / d, h = Math.sqrt(1 - k * k);
      return Math.atan2((dv * k - du * h) / d, (du * k + dv * h) / d);
    });
    const path = [];
    circles.forEach(([u, v, r], i) => {
      const from = normals.at(i - 1);
      let to = normals[i];
      while (to < from) to += 2 * Math.PI;
      const bend = Math.max(1, Math.round((to - from) * r / step));
      for (let j = 0; j <= bend; j++) {
        const a = from + (to - from) * j / bend, n = [Math.cos(a), Math.sin(a)];
        path.push({ p: [u + r * n[0], v + r * n[1]], n });
      }
      const [p, q, s] = circles[(i + 1) % circles.length], n = [Math.cos(to), Math.sin(to)];
      const a = [u + r * n[0], v + r * n[1]], b = [p + s * n[0], q + s * n[1]];
      const count = Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / step);
      for (let j = 1; j < count; j++) path.push({ p: a.map((w, k) => w + (b[k] - w) * j / count), n });
    });
    return path;
  };
  const beside = (path, d) => path.map(({ p, n }, i) => {
    const by = typeof d === "function" ? d(i) : d;
    return [p[0] + n[0] * by, p[1] + n[1] * by];
  });

  return { finish, arc, circle, rounded, rect, area, inset, teeth, hexagon, triangulate, extrude, band, frame, lathe, rod, pipe, box, tray, curve, tube, skin, patch, move, lean, tip, spin, mirror, join, wrap, beside };
})();
