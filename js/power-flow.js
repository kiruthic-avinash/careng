// The way of the power, under the 3D model of the complete 6-speed (data-ways), for the gear that is picked: each way the force
// takes from the input to the output, as a line of parts, with its share of the power. It comes from POWER in js/automatics.js.
// While a step explains one way, only that one is bright, here and on the model.
// All gears lie on top of each other and only one is shown, so that nothing below moves.
const PowerFlow = (stage, { GEARS, PIECES }, names) => {
  const make = (tag, name, text, into) => { const el = document.createElement(tag); if (name) el.className = name; if (text !== undefined) el.textContent = text; into?.append(el); return el; };
  const pages = {}, box = stage.querySelector("[data-ways]");
  const page = (g, title) => { const el = make("div", "flow-page", undefined, box); make("h3", "flow-title", title, el); return (pages[g] = { el, rows: [] }); };
  for (const g of Object.keys(names)) {
    const gear = GEARS[g], ways = page(g, gear ? `The way of the power in ${names[g]}` : "No way through");
    if (!gear) {
      make("p", "flow-held", "Clutches C1 and C2 are open, and nothing holds ring 1. So the power ends at the clutch drum and sun 1.", ways.el);
      continue;
    }
    const list = make("ul", "flow-ways", undefined, ways.el);
    gear.ways.forEach(([share, parts, note, effect]) => {
      const li = make("li", "", undefined, list), keys = parts.split(" ");
      make("b", "", `${Math.round(share * 100)} %`, li);
      const line = make("span", "flow-line", undefined, li);
      if (note) line.append(`${note}: `);
      const row = { li, parts: keys.map((key, i) => {
        if (i) line.append(" ", make("i", "", "→"), " ");
        const el = make("span", key === "o" || key === "out" ? "is-output" : "is-driven", PIECES[key], line);
        el.dataset.key = key;
        return el;
      }) };
      if (effect) line.append(` (${effect})`);
      ways.rows.push(row);
    });
    const held = make("p", "flow-held", "Held still: ", ways.el);
    make("span", gear.held === "Nothing" ? "" : "is-held", gear.held, held);
    held.append(".");
  }
  let was = "";
  return (S, { now, picked }) => { // the gear that was picked last is shown at once, and stays pale until the model is in it
    const ready = now === picked, step = ready ? GEARS[picked]?.steps[S.way - 1] : undefined, key = [picked, ready, step && S.way].join();
    if (key === was) return;
    was = key;
    for (const g in pages) pages[g].el.classList.toggle("is-now", g === picked);
    pages[picked].el.classList.toggle("is-changing", !!GEARS[picked] && !ready);
    pages[picked].rows.forEach((row, i) => {
      row.li.classList.toggle("is-dim", !!step && step.way !== i);
      row.parts.forEach((el) => el.classList.toggle("is-dim", !!step?.parts && !step.parts.split(" ").includes(el.dataset.key)));
    });
  };
};
