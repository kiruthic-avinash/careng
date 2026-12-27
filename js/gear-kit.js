// Shapes and placing for the 3D transmissions on transmission.html. Builds on js/solid.js.
// Lengths are centimetres: x across, y up, z along the shafts (the engine is at +). Angles are in degrees,
// anticlockwise seen from the engine. A gear's first tooth points along angle 0 before it is turned.
const GearKit = (() => {
  const { finish, arc, circle, rect, extrude, band, lathe, rod, pipe, move, join, tube } = Solid;
  const RAD = Math.PI / 180;
  const clamp = (n, low = 0, high = 1) => Math.max(low, Math.min(high, n));
  const span = (n, from, to) => clamp((n - from) / (to - from));
  const ease = (t) => t * t * (3 - 2 * t);
  const mix = (p, q, t) => p + (q - p) * t;
  const range = (n, f) => Array.from({ length: n }, (_, i) => f(i));
  const polar = (r, deg) => [r * Math.cos(deg * RAD), r * Math.sin(deg * RAD)];
  const quad = (a, b, c, d) => [[a, b, c], [a, c, d]];

  const COLOR = {
    power: "#f2ae1c", held: "#4f97bd", // carrying the drive, and standing still on purpose
    shaft: "#7f949c", fixed: "#96a6ab", loose: "#b4c2c6", collar: "#dce6e8", fork: "#5b7683", dark: "#34474f",
    ring: "#d08a4e", lining: "#8a5a44", light: "#d3dcde", spring: "#6fb3d3", oil: "#e0a13a", red: "#c8402f",
  };

  /* ---------- Gears ---------- */
  // Four points to a tooth. The teeth of two gears with the same r / teeth fit together.
  const toothed = (teeth, r, inward = false) => {
    const m = 2 * r / teeth, pitch = 360 / teeth, root = inward ? r + 1.2 * m : r - 1.2 * m, tip = inward ? r - 0.95 * m : r + 0.95 * m;
    return range(teeth, (i) => [[root, -0.35], [tip, -0.13], [tip, 0.13], [root, 0.35]].map(([q, k]) => polar(q, (i + k) * pitch))).flat();
  };
  // Straight or slanted teeth on a disc with a hole. slant is how far the rim shifts sideways for each cm of width.
  // web makes the disc thinner between the rim and the hub: [rim radius, hub radius, how deep on each side].
  const gear = (teeth, r, from, to, { bore, slant = 0, web } = {}) => {
    const outline = toothed(teeth, r), n = outline.length, middle = (from + to) / 2, cuts = slant ? 4 : 1, tris = [];
    const angles = outline.map(([x, y]) => Math.atan2(y, x) / RAD), radii = outline.map(([x, y]) => Math.hypot(x, y));
    const twist = (z) => slant * (z - middle) / r / RAD;
    const outer = range(cuts + 1, (k) => { const z = mix(from, to, k / cuts); return angles.map((a, i) => [...polar(radii[i], a + twist(z)), z]); });
    const loop = (q, z, face) => angles.map((a) => [...polar(q, a + twist(face)), z]);
    const skin = (low, high) => low.forEach((_, i) => { const j = (i + 1) % n; tris.push(...quad(low[i], low[j], high[j], high[i])); });
    for (let k = 0; k < cuts; k++) skin(outer[k], outer[k + 1]);
    const steps = (face, inwards) => web
      ? [loop(web[0], face, face), loop(web[0] - 0.12, face + inwards * web[2], face), loop(web[1] + 0.12, face + inwards * web[2], face), loop(web[1], face, face), loop(bore, face, face)]
      : [loop(bore, face, face)];
    const front = [outer[cuts], ...steps(to, -1)], back = [outer[0], ...steps(from, 1)];
    for (let k = 1; k < front.length; k++) { skin(front[k - 1], front[k]); skin(back[k], back[k - 1]); }
    skin(front.at(-1), back.at(-1));
    return finish(tris);
  };
  // A ring with teeth on the inside
  const ringGear = (teeth, r, outer, from, to) => {
    const inside = toothed(teeth, r, true);
    return band("z", inside.map(([x, y]) => { const l = Math.hypot(x, y); return [x / l * outer, y / l * outer]; }), inside, from, to);
  };
  // Short teeth all round, for splines and for the dogs that a collar slides over
  const splined = (teeth, root, tip, wide = 0.25) => range(teeth, (i) => [[root, -0.27], [tip, -wide + 0.03], [tip, wide - 0.03], [root, 0.27]].map(([q, k]) => polar(q, (i + k) * 360 / teeth))).flat();
  const around = (points, r) => points.map(([x, y]) => { const l = Math.hypot(x, y); return [x / l * r, y / l * r]; });
  // The angle of a gear that meshes with another one. toward is the direction from the turning gear to it.
  const meshed = (toward, teeth, angle, other) => toward + 180 - 180 / other + (toward - angle) * teeth / other;
  // The angle of a planet inside a ring gear
  const inRing = (toward, teeth, angle, planet) => toward + 180 / planet - (toward - angle) * teeth / planet;

  // The angle of the gear in the middle that a planet meshes with
  const sunFrom = (toward, teeth, planetAngle, planet) => toward - (planetAngle - toward - 180 + 180 / planet) * planet / teeth;
  // Points round a circle, to tell the view how big something is
  const hoop = (r, z, x = 0, y = 0) => range(12, (i) => { const [u, v] = polar(r, i * 30); return [u + x, v + y, z]; });

  const sector = (inner, outer, at, half, n = 6) => [...arc(0, 0, outer, at - half, at + half, n), ...arc(0, 0, inner, at + half, at - half, n)];
  // Like Solid.box, but its corners run the right way round for a part that is cut open
  const block = (x0, x1, y0, y1, z0, z1, r = 0) => extrude("z", rect(x0, x1, y0, y1, r), z0, z1);
  // A coil spring along z
  const coil = (r, from, to, turns, wire = 0.12) => tube(range(turns * 12 + 1, (i) => [...polar(r, i * 30), mix(from, to, i / (turns * 12))]), wire, 6);
  // A part turned on a lathe, closed so that it can be cut open: [radius, z] all the way round its section
  const turned = (profile, n = 56) => lathe("z", Solid.area(profile) > 0 ? profile : [...profile].reverse(), n, true);

  /* ---------- Placing: a turn or stretch r (three columns) and a shift t ---------- */
  const STILL = { r: [1, 0, 0, 0, 1, 0, 0, 0, 1], t: [0, 0, 0] };
  const spinZ = (deg, x = 0, y = 0, z = 0) => { const c = Math.cos(deg * RAD), s = Math.sin(deg * RAD); return { r: [c, s, 0, -s, c, 0, 0, 0, 1], t: [x, y, z] }; };
  const shift = (x, y, z) => ({ r: STILL.r, t: [x, y, z] });
  const stretch = (x, y, z) => ({ r: [x, 0, 0, 0, y, 0, 0, 0, z], t: [0, 0, 0] });
  const applied = ({ r, t }, [x, y, z]) => [0, 1, 2].map((k) => r[k] * x + r[k + 3] * y + r[k + 6] * z + t[k]);
  const swing = ([x, y, z], deg, pivot = [0, 0, 0]) => {
    const c = Math.cos(deg * RAD), s = Math.sin(deg * RAD), k = 1 - c;
    const r = [c + x * x * k, x * y * k + z * s, x * z * k - y * s, x * y * k - z * s, c + y * y * k, y * z * k + x * s, x * z * k + y * s, y * z * k - x * s, c + z * z * k];
    const p = applied({ r, t: [0, 0, 0] }, pivot);
    return { r, t: pivot.map((v, i) => v - p[i]) };
  };
  // First the first one, then the next
  const then = (...list) => list.reduce((p, q) => ({
    r: [0, 3, 6].flatMap((c) => { const v = p.r.slice(c, c + 3); return [0, 1, 2].map((k) => q.r[k] * v[0] + q.r[k + 3] * v[1] + q.r[k + 6] * v[2]); }),
    t: applied(q, p.t),
  }));

  return {
    RAD, COLOR, clamp, span, ease, mix, range, polar, quad,
    toothed, gear, ringGear, splined, around, meshed, inRing, sunFrom, hoop, sector, coil, turned,
    STILL, spinZ, shift, stretch, swing, then, applied,
    finish, arc, circle, extrude, band, rod, pipe, move, join, block, tube,
  };
})();
