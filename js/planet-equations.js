// The steps of the two drawings "Where the ratios come from" and "From the planet to the ring" on transmission.html, and the
// equations that are worked out below them, line by line. js/planet-sums.js draws the gears and js/transmission-drawings.js
// plays the steps.
// A step has a title, a text and its lines. view is the picture of the gears, moves is how many seconds that picture moves (0:
// it stands still, as it was at the end), and from is when the first line comes.
// A line with "know" is one you already have. A line with "do" says what happens to the lines above it, and its pieces move
// there from the line they come from. Pieces are divided by "|". "R>d_r" is a piece with the key R: it comes from the nearest
// earlier piece with the same key. "A<R>(d_r" has the key A, but comes from R. mark lists the keys that light up, because they
// are what the line is about. Several short formulas in one line are a list. The checks put numbers into every line.
// Formulas elsewhere in the page are text with data-sum, such as "i = {n_s/n_c}". write() gives them their colours and fractions.
const PlanetEquations = (() => {
  const { span, ease } = GearKit;
  const SUN = "− d_s · n_s", HALF = "{d_r · n_r − d_s · n_s/2}", D = "{d_s/d_p}";
  const rolls = (angle, turn, back) => [ // the same sum for the rolling planet and for the turning sun
    { know: "Way along the sun", eq: `a>a | = | f>${turn} | s>· r_s` },
    { know: "Way along the planet", eq: `b>b | = | g>${angle} | p>· r_p` },
    { do: "Nothing slips, so a and b are equal", eq: `f>${turn} | s>· r_s | = | g>${angle} | p>· r_p`, mark: "f s g p" },
    { do: "Divide both sides by r_p, and swap the sides", eq: `g>${angle} | = | s>{r_s/r_p} | f>· ${turn}`, mark: "p s" },
    { do: "Diameters in place of radii: both are twice as long", eq: `g>${angle} | = | s>${D} | f>· ${turn}`, mark: "s", result: true },
    { do: "In the drawing, with 24 and 18 teeth", eq: `g>${angle} | = | s>{24/18} | f>· ${back[0]}° | = ${back[1]}°` },
  ];
  const ROLLING = [
    { title: "The carrier turns", view: 0, moves: 5, from: 3.5, text: "Think of the planet as locked to the carrier, while the sun stands still. The carrier turns by the angle φ. It takes the planet along, and turns it by the angle α.", lines: [
      { know: "Both turn equally far", eq: "a>α | = | f>φ", result: true },
      { do: "In the drawing", eq: "a>α | = | f>45°" },
    ] },
    { title: "The planet rolls", view: 1, moves: 7.5, from: 5, text: "Now the planet is free on its pin, so it rolls along the sun. That turns it further, by the angle β. The white lines show the way it has rolled: a along the sun, and b along the planet.", lines: rolls("β", "φ", [45, 60]) },
    { title: "The sun turns", view: 2, moves: 7.5, from: 5, text: "This time the carrier stands still, and the sun turns by the angle ε. It pushes the planet round the other way, by the angle γ. The sum is the same as before.", lines: rolls("γ", "ε", [30, 40]) },
    { title: "All at once", view: 3, moves: 7.5, from: 5, text: "In a real set all of this happens together. The carrier and the rolling turn the planet forwards, and the sun turns it back. What is left is the angle δ.", lines: [
      { know: "Forwards, forwards and back", eq: "d>δ | = | a>α | b>+ β | g>− γ" },
      { know: "From steps 1 to 3", eq: ["α | = | A>φ", `β | = | B>${D} · φ`, `γ | = | G>${D} · ε`] },
      { do: "Put them in for α, β and γ", eq: `d>δ | = | a<A>φ | b<B>+ ${D} · φ | g<G>− ${D} · ε`, mark: "a b g A B G", result: true },
      { do: "In the drawing", eq: "d>δ | = | a>45° | b>+ 60° | g>− 40° | = 65°" },
    ] },
    { title: "From angles to speeds", view: 4, moves: 14, from: 2.5, text: "A gear that turns twice as far in the same time is twice as fast. So every angle can be swapped for a speed in rpm.", lines: [
      { know: "From the last step", eq: `d>δ | = | c>φ | q>+ ${D} | e>· φ | w>− ${D} | s>· ε` },
      { know: "Speeds in place of angles", eq: ["δ → | P>n_p", "φ → | C>n_c", "ε → | S>n_s"] },
      { do: "Put them in", eq: `d<P>n_p | = | c<C>n_c | q>+ ${D} | e<C>· n_c | w>− ${D} | s<S>· n_s`, mark: "d c e s P C S" },
      { do: "Multiply both sides by d_p", eq: "d>d_p · n_p | = | c>d_p · n_c | q>+ d_s | e>· n_c | w>− d_s | s>· n_s", mark: "d c q w" },
      { do: "Take n_c out of both, with a bracket", eq: "d>d_p · n_p | = | q>(d_p + d_s) | e>· n_c | w>− d_s | s>· n_s", mark: "c q e", result: true },
      { do: "In the drawing, with teeth for diameters", eq: "d>18 · 130 | = | q>(18 + 24) | e>· 90 | w>− 24 | s>· 60" },
    ] },
  ];
  const SPEEDS = [
    { title: "Teeth together", view: 0, moves: 9, from: 1.5, rest: 4, text: "Where two gears touch, a tooth can't be faster or slower than the one it pushes. So both edges move equally fast there. The gears turn much slower here than in a car.", lines: [
      { know: "Planet's outer edge, at the ring", eq: "v_po | = | v_r" },
      { know: "Planet's inner edge, at the sun", eq: "v_pi | = | v_s" },
    ] },
    { title: "Only the spin", view: 1, moves: 7, from: 2, text: "Smooth rollers now stand for the gears, and the carrier is held still. The planet spins on the spot. Its middle doesn't move, and its two edges move equally fast in opposite directions.", lines: [
      { know: "Outer edge", eq: "+ v_p" },
      { know: "Inner edge", eq: "− v_p" },
    ] },
    { title: "Only the carrier", view: 2, moves: 7, from: 4.5, text: "Now the carrier takes the planet along, and the planet doesn't spin. Every point of it moves just as fast as the pin in its middle.", lines: [
      { know: "Both edges", eq: "v_c" },
    ] },
    { title: "Both together", view: 3, moves: 10, from: 6, text: "The real planet does both, so the arrows add up. At the ring, the spin adds to the carrier's speed. At the sun, it takes some away.", lines: [
      { know: "Outer edge", eq: "o>v_po | = | c>v_c | p>+ v_p" },
      { do: "It moves with the ring, so put in v_r", eq: "o>v_r | = | c>v_c | p>+ v_p", mark: "o", result: true },
      { know: "Inner edge", eq: "i>v_pi | = | k>v_c | q>− v_p" },
      { do: "It moves with the sun, so put in v_s", eq: "i>v_s | = | k>v_c | q>− v_p", mark: "i", result: true },
    ] },
    { title: "Set them equal", view: 4, moves: 8, from: 5.5, text: "The ring's arrow is as long as the sun's arrow and two spins of the planet. The equations say the same. Both have the carrier's speed in them, so it can be taken out.", lines: [
      { know: "From the last step", eq: ["r>v_r | = | c>v_c | p>+ v_p", "s>v_s | = | k>v_c | q>− v_p"] },
      { do: "Get v_c alone: take v_p away on the left, add it on the right", eq: ["c>v_c | = | r>v_r | p>− v_p", "k>v_c | = | s>v_s | q>+ v_p"], mark: "p q" },
      { do: "Both are v_c, so they are equal", eq: "s>v_s | q>+ v_p | = | r>v_r | p>− v_p", mark: "s q r p" },
      { do: "Add v_p to both sides", eq: "s>v_s | q>+ v_p | p>+ v_p | = | r>v_r", mark: "p" },
      { do: "Take v_s away from both sides", eq: "q>2 · v_p | = | r>v_r | s>− v_s", mark: "s", result: true },
    ] },
    { title: "Speeds in rpm", view: 4, moves: 0, from: 0, text: "An edge goes once round its circle, which is π · d long, with every turn. So its speed is v = π · d · n.", lines: [
      { know: "From the last step", eq: "t>2 · | p>v_p | = | r>v_r | m>− | s>v_s" },
      { know: "The speed of each edge", eq: ["v_p | = | P>π · d_p · n_p", "v_r | = | R>π · d_r · n_r", "v_s | = | S>π · d_s · n_s"] },
      { do: "Put them in for v_p, v_r and v_s", eq: "t>2 · | P>π · d_p · n_p | = | R>π · d_r · n_r | m>− | S>π · d_s · n_s", mark: "p r s P R S" },
      { do: "Divide both sides by π", eq: "t>2 · | P>d_p · n_p | = | R>d_r · n_r | m>− | S>d_s · n_s", mark: "P R S" },
      { do: "Divide both sides by 2", eq: "P>d_p · n_p | = | R>" + HALF, mark: "t", result: true },
    ] },
    { title: "Planet's speed gone", view: 4, moves: 0, from: 0, text: "The first equation, from \"Where the ratios come from\", also begins with the planet's d · n. So the last result can take its place.", lines: [
      { know: "The first equation, from above", eq: "P>d_p · n_p | = | B>(d_p + d_s) | N>· n_c | S>" + SUN },
      { know: "From the last step", eq: "Q>d_p · n_p | = | F>" + HALF },
      { do: "Put it in for d_p · n_p", eq: `F>${HALF} | = | B>(d_p + d_s) | N>· n_c | S>${SUN}`, mark: "P Q F" },
      { do: "Multiply both sides by 2", eq: `F>d_r · n_r | G<F>${SUN} | = | t>2 · | B>(d_p + d_s) | N>· n_c | S>− 2 · d_s · n_s`, mark: "F" },
      { do: "Add d_s · n_s to both sides", eq: `F>d_r · n_r | = | t>2 · | B>(d_p + d_s) | N>· n_c | S>${SUN}`, mark: "G S", result: true },
    ] },
    { title: "The planet's size", view: 5, moves: 8, from: 5.5, text: "The planet's diameter is still in there. But from the middle to the ring, you cross the sun's radius once and the planet's radius twice.", lines: [
      { know: "In the drawing", eq: "r>r_r | = | s>r_s | t>+ 2 · | p>r_p" },
      { know: "A radius is half a diameter", eq: ["r_r | = | R>{d_r/2}", "r_s | = | S>{d_s/2}", "r_p | = | P>{d_p/2}"] },
      { do: "Put them in for r_r, r_s and r_p", eq: "R>{d_r/2} | = | S>{d_s/2} | t>+ 2 · | P>{d_p/2}", mark: "r s p R S P" },
      { do: "Multiply both sides by 2", eq: "R>d_r | = | S>d_s | t>+ 2 · | P>d_p", mark: "R S P" },
      { do: "Take d_s away from both sides, and swap the sides", eq: "t>2 · | P>d_p | = | R>d_r | S>− d_s", mark: "S", result: true },
    ] },
    { title: "Planet's size gone", view: 5, moves: 0, from: 0, text: "Now the planet's size can be replaced as well. Only the ring, the sun and the carrier are left.", lines: [
      { know: "From step 7", eq: `F>d_r · n_r | = | t>2 · | B>(d_p + d_s) | N>· n_c | S>${SUN}` },
      { do: "Multiply out the bracket", eq: `F>d_r · n_r | = | o<B>( | a<B>2 · d_p | b<B>+ 2 · d_s) | N>· n_c | S>${SUN}`, mark: "t B" },
      { know: "From step 8", eq: "Q>2 · d_p | = | D>d_r − d_s" },
      { do: "Put it in for 2 · d_p", eq: `F>d_r · n_r | = | o>( | D>d_r − d_s | b>+ 2 · d_s) | N>· n_c | S>${SUN}`, mark: "a Q D" },
      { do: "Add up the sun: − d_s + 2 · d_s = + d_s", eq: `F>d_r · n_r | = | o>( | D>d_r | b>+ d_s) | N>· n_c | S>${SUN}`, mark: "D b", result: true },
    ] },
    { title: "The whole set", view: 6, moves: 9, from: 0, text: "Teeth that mesh are equally big. So a diameter is the number of teeth z times one size m, the same for every gear in the set. Know two of the speeds, and the last equation gives you the third.", lines: [
      { know: "From the last step", eq: "r>d_r | n>· n_r | = | a>(d_r | b>+ d_s) | N>· n_c | m>− | s>d_s | k>· n_s" },
      { know: "Diameters as teeth", eq: ["d_r | = | R>m · z_r", "d_s | = | S>m · z_s"] },
      { do: "Put them in for d_r and d_s", eq: "r<R>m · z_r | n>· n_r | = | a<R>(m · z_r | b<S>+ m · z_s) | N>· n_c | m>− | s<S>m · z_s | k>· n_s", mark: "r a b s R S" },
      { do: "Divide both sides by m", eq: "r>z_r | n>· n_r | = | a>(z_r | b>+ z_s) | N>· n_c | m>− | s>z_s | k>· n_s", mark: "r a b s", result: true },
      { do: "Try it with the speeds in the drawing", eq: "r>60 | n>· 102 | = | a>(60 | b>+ 24) | N>· 90 | m>− | s>24 | k>· 60 | = 6,120" },
    ] },
  ];
  // Seconds: a known line, a line that is worked out, and the rest at the end
  const KNOW = 1.6, DO = 4, REST = 2.5, GO = 1.3, LAND = 2.6;
  [...ROLLING, ...SPEEDS].forEach((step) => {
    let at = step.from;
    step.lines.forEach((l) => { l.at = at; at += l.do ? DO : KNOW; });
    step.time = Math.max(step.moves, at + (step.rest ?? REST));
  });
  /* ---------- Letters, colours and fractions ---------- */
  const OF = { s: "sun", p: "planet", po: "planet", pi: "planet", c: "carrier", r: "ring", α: "carrier", φ: "carrier", β: "planet", γ: "sun", ε: "sun", δ: "all" };
  const make = (tag, cls, ...inside) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...inside); return e; };
  const typeset = (text) => [...text.matchAll(/\{([^/}]+)\/([^}]+)\}|([a-z])_([a-z]+)|([αβγδεφ])|[^{αβγδεφ]/gu)].map(([all, top, bottom, big, small, greek]) => (
    top ? make("span", "frac", make("span", "", ...typeset(top)), make("span", "", ...typeset(bottom))) : big ? make("span", "of-" + OF[small], big, make("sub", "", small)) : greek ? make("span", "of-" + OF[greek], greek) : all));
  const write = (el) => {
    const sides = el.textContent.trim().split(/ (?==)/); // a line may only break before "="
    el.replaceChildren(...sides.flatMap((side, i) => [i ? " " : "", make("span", "side", ...typeset(side))]));
  };
  if (typeof document !== "undefined") document.querySelectorAll("[data-sum]").forEach(write);

  /* ---------- The lines below a drawing ---------- */
  // "A<R>(d_r" → { key: "A", from: "R", text: "(d_r" }
  const pieces = (eq) => eq.split(" | ").map((piece) => { const [, key, from, text] = piece.match(/^(?:(\w)(?:<(\w))?>)?(.*)$/u); return { key, from: from ?? key, text }; });

  const Board = (board, steps) => {
    const put = (cls, into, ...inside) => { const el = make("div", cls, ...inside); into.append(el); return el; };
    const sheets = steps.map(({ lines }) => {
      const sheet = put("sheet", board), rows = lines.map((l) => {
        const row = put("sheet-row" + (l.result ? " is-result" : ""), sheet), list = [].concat(l.eq), says = put("sheet-says", row, ...typeset(l.know ?? l.do)), holder = list.length > 1 ? put("sheet-cards", row) : row;
        const bits = list.flatMap((eq) => {
          const line = put("sheet-eq", holder), all = pieces(eq), middle = all.findIndex((p) => p.text === "="), sides = [put("side", line), put("is", line), put("side", line)];
          return all.map((p, i) => ({ ...p, el: put(p.text === "(" ? "bit is-open" : "bit", sides[i < middle ? 0 : i === middle ? 1 : 2], ...typeset(p.text)) }));
        });
        return { ...l, row, says, bits };
      });
      rows.forEach((r, i) => {
        const nearest = (key) => rows.slice(0, i).reverse().flatMap((q) => q.bits).find((b) => b.key === key);
        r.lit = (r.mark ?? "").split(" ").filter(Boolean).flatMap((key) => [nearest(key), r.bits.find((b) => b.key === key)]).filter(Boolean);
        // A piece moves if the line is about it, or if it comes straight from the line above. Others would cross the lines between.
        r.bits.forEach((b) => { const from = r.do && b.from && nearest(b.from); b.source = from && (r.lit.includes(b) || rows[i - 1].bits.includes(from)) ? from : undefined; });
      });
      return { sheet, rows };
    });
    let phase = 0, now = 0, measured = false;
    const measure = () => { // where every piece stands, without its movement
      if (!board.clientWidth) return;
      measured = true;
      sheets.forEach(({ rows }) => rows.forEach((r) => r.bits.forEach((b) => { b.x = b.el.offsetLeft + b.el.offsetWidth / 2; b.y = b.el.offsetTop + b.el.offsetHeight / 2; })));
    };
    const paint = () => {
      if (!measured) measure();
      sheets.forEach(({ sheet, rows }, i) => {
        sheet.classList.toggle("is-on", i === phase);
        if (i !== phase) return;
        const lit = new Set(rows.filter((r) => now >= r.at + 0.4 && now < r.at + DO).flatMap((r) => r.lit));
        rows.forEach((r, n) => {
          const since = now - r.at, here = span(since, 0, 0.35), went = ease(span(since, GO, LAND)), early = span(since, GO - 0.5, GO);
          r.says.style.opacity = here;
          r.row.classList.toggle("is-done", !r.do || since >= LAND);
          r.bits.forEach((b) => {
            b.el.style.opacity = r.know ? here : b.source ? span(since, GO, GO + 0.3) : early;
            b.el.style.transform = b.source && went < 1 ? `translate(${((b.source.x - b.x) * (1 - went)).toFixed(1)}px, ${((b.source.y - b.y) * (1 - went)).toFixed(1)}px)` : "";
            b.el.classList.toggle("is-lit", lit.has(b));
          });
        });
      });
    };
    new ResizeObserver(() => { measured = false; paint(); }).observe(board);
    document.fonts?.ready.then(() => { measured = false; paint(); });
    return (nth, seconds) => { phase = nth; now = seconds; paint(); };
  };
  return { ROLLING, SPEEDS, Board, pieces };
})();
