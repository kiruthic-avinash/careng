// The graph under the dual-clutch model on transmission.html: how fast a car gets from gear to gear, once with the dual-clutch
// and once with a manual. It stands still. Load js/gearboxes.js and js/clutch-drawings.js first.
// The car, the engine, the gears and the moment of each change are the same for both. Only the change itself differs.
const ShiftSpeed = (() => {
  const { mix, range } = GearKit, { DC, HALVES } = Gearboxes, { plot, frame, make, write, line } = ClutchDrawings;
  // torque in N·m, power in W, top: the engine speed at which the next gear is taken, drag in N at 1 m/s, roll in N
  const CAR = { mass: 1400, torque: 200, power: 94000, top: 6300, final: 4.1, wheel: 0.31, drag: 0.39, roll: 165, lasts: 14 };
  // Seconds a change takes. A manual: the clutch opens, the next gear goes in, the clutch closes. A good driver needs about this long.
  const CHANGE = { manual: [0.15, 0.4, 0.25], dual: 0.25 }, STEP = 0.01, TOP = CAR.top * Math.PI / 30;
  const turns = (v, gear) => v / CAR.wheel * CAR.final * DC.gears[gear].teeth[1] / DC.gears[gear].teeth[0]; // the engine, in rad/s
  // The push at the wheels in N
  const push = (v, gear) => Math.min(CAR.torque, CAR.power / Math.max(turns(v, gear), 1)) * turns(1, gear);

  // Every hundredth of a second: the time, the speed in m/s, the push in N, and the gear. A new gear counts from the moment its
  // change begins. The dual-clutch changes at the top engine speed. The manual gets those moments as "when".
  const drive = (when) => {
    const [opens, none, closes] = CHANGE.manual;
    let v = 0, gear = 1, since = Infinity; // since: seconds since the last change began
    return range(Math.round(CAR.lasts / STEP) + 1, (i) => {
      if (when ? when.includes(i) : turns(v, gear) >= TOP) { gear++; since = 0; }
      const now = push(v, gear), old = gear > 1 ? push(v, gear - 1) : now;
      const force = when ? (since < opens ? old * (1 - since / opens) : now * Math.min(Math.max(since - opens - none, 0) / closes, 1)) : mix(old, now, Math.min(since / CHANGE.dual, 1));
      const point = { time: i * STEP, speed: v, force, gear };
      v += (force - CAR.drag * v * v - CAR.roll) / CAR.mass * STEP;
      since += STEP;
      return point;
    });
  };
  const both = () => {
    const dual = drive(), when = dual.flatMap((p, i) => (i && p.gear !== dual[i - 1].gear ? [i] : []));
    return { dual, manual: drive(when), when };
  };

  const draw = (svg) => {
    const { dual, manual, when } = both(), starts = [0, ...when, dual.length - 1];
    plot(svg, 320, (wide) => {
      const box = { L: 84, R: wide - 16, T: 12, B: 282 }, x = (s) => mix(box.L, box.R, s / CAR.lasts), y = (v) => mix(box.B, box.T, v * 3.6 / 150), at = (list) => line(list.map((p) => [x(p.time), y(p.speed)]));
      frame(svg, box, [50, 100].map((v) => [y(v / 3.6), `${v} km/h`]));
      when.forEach((i) => make("path", { class: "grid", d: `M${x(i * STEP)} ${box.T}V${box.B}` }, svg));
      starts.slice(1).forEach((end, n) => {
        write(svg, x((starts[n] + end) / 2 * STEP), box.B + 25, ["1st", "2nd", "3rd", "4th"][n] + (wide < 720 ? "" : " gear"), { "text-anchor": "middle" });
        // The line of the dual-clutch has the colour of the clutch that drives
        make("path", { class: "curve dual", stroke: HALVES[DC.gears[n + 1].shaft].on, d: at(dual.slice(starts[n], end + 1)) }, svg);
      });
      make("path", { class: "curve by-hand", d: at(manual) }, svg);
      return () => {};
    });
  };

  globalThis.document?.querySelectorAll("[data-shift-speed]").forEach(draw);
  return { both, turns, CAR, CHANGE };
})();
