// Two things under the 3D model of the complete 6-speed, for the gear that is picked. Both come from POWER in js/automatics.js.
// - data-ways: each way the force takes from the input to the output, as a line of parts, with its share of the power.
//   While a step explains one way, only that one is bright, here and on the model.
// - data-sets: what goes into each planetary set and what comes out: speed × force = power.
// All gears lie on top of each other and only one is shown, so that nothing below moves.
const PowerFlow = (stage, { GEARS, FLOW, PIECES, DOES, IDLE_SET, ENDS }, names) => {
  const make = (tag, name, text, into) => { const el = document.createElement(tag); if (name) el.className = name; if (text !== undefined) el.textContent = text; into?.append(el); return el; };
  const pages = { ways: {}, sets: {} }, number = (v) => `${v < 0 ? "−" : ""}${Math.abs(v).toFixed(2)}`;
  const page = (kind, g, title) => { const el = make("div", "flow-page", undefined, stage.querySelector(`[data-${kind}]`)); make("h3", "flow-title", title, el); (pages[kind][g] = { el, rows: [] }); return pages[kind][g]; };
  for (const g of Object.keys(names)) {
    const gear = GEARS[g], ways = page("ways", g, gear ? `The way of the power in ${names[g]}` : "No way through");
    if (!gear) {
      make("p", "flow-held", "Clutches C1 and C2 are open, and nothing holds ring 1. So the power ends at the clutch drum and sun 1.", ways.el);
      const sets = page("sets", g, `In ${names[g]}`);
      make("p", "flow-held", "No power reaches any of the three sets, so there is nothing to change or to hand on.", sets.el);
      continue;
    }
    const list = make("ul", "flow-ways", undefined, ways.el);
    gear.ways.forEach(([share, parts, note]) => {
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
      ways.rows.push(row);
    });
    const held = make("p", "flow-held", "Held still: ", ways.el);
    make("span", gear.held === "Nothing" ? "" : "is-held", gear.held, held);
    held.append(".");
    const sets = page("sets", g, `In ${names[g]}`), cards = make("div", "flow-cards", undefined, sets.el);
    FLOW[g].sets.forEach((members, n) => {
      const card = make("section", members.length ? "" : "is-idle", undefined, cards);
      make("h4", "", `Set ${n + 1}`, card);
      if (members.length) {
        const table = make("table", "", undefined, card), head = make("tr", "", undefined, make("thead", "", undefined, table)), body = make("tbody", "", undefined, table);
        make("td", "", undefined, head);
        ["Speed", "Force", "Power"].forEach((text) => { make("th", "", text, head).scope = "col"; });
        const kind = (m) => (m.power > 0 ? 0 : m.power < 0 ? 2 : 1);
        [...members].sort((a, b) => kind(a) - kind(b)).forEach((m) => {
          const row = make("tr", "", undefined, body), th = make("th", ["is-driven", "is-held", m.part === "Carrier 3" ? "is-output" : "is-driven"][kind(m)], `${["In", "Held", "Out"][kind(m)]}: ${m.part.toLowerCase()}`, row);
          th.scope = "row";
          make("small", "", [`from ${ENDS.from(g, m.part)}`, "by a brake", `to ${ENDS.to(m.part)}`][kind(m)], th);
          [number(m.speed), number(Math.abs(m.force)), kind(m) === 1 ? "0 %" : `${Math.round(Math.abs(m.power) * 100)} %`].forEach((text) => make("td", "", text, row));
        });
      }
      make("p", "", DOES[g][n] || IDLE_SET(n + 1), card);
    });
  }
  let was = "";
  return (S, { now, picked }) => { // the gear that was picked last is shown at once, and stays pale until the model is in it
    const ready = now === picked, step = ready ? GEARS[picked]?.steps[S.way - 1] : undefined, key = [picked, ready, step && S.way].join();
    if (key === was) return;
    was = key;
    for (const kind in pages) for (const g in pages[kind]) pages[kind][g].el.classList.toggle("is-now", g === picked);
    pages.ways[picked].el.classList.toggle("is-changing", !!GEARS[picked] && !ready);
    pages.ways[picked].rows.forEach((row, i) => {
      row.li.classList.toggle("is-dim", !!step && step.way !== i);
      row.parts.forEach((el) => el.classList.toggle("is-dim", !!step?.parts && !step.parts.split(" ").includes(el.dataset.key)));
    });
  };
};
