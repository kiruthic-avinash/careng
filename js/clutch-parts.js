// What every part of the clutches on transmission.html does, and the box that shows it. The names are the ones the
// models in js/clutches.js and the flat drawings in js/clutch-drawings.js use. A part missing here is found by the checks.
const CLUTCH_PARTS = {
  // ---- Pedal to plates
  "Crankshaft": "The engine's main shaft. Everything the engine gives comes in here, through the flywheel bolted to its end.",
  "Flywheel": "A heavy disc that always turns with the engine. Its smooth back is one of the two faces that grip the clutch disc. It also soaks up much of the heat when the clutch slips.",
  "Clutch disc": "The plate in the middle that gets gripped. Squeezed, it turns with the engine. Released, it is free. It carries a rough lining on both sides.",
  "Splined hub": "The middle of the clutch disc. The grooves in it, called splines, fit the gearbox shaft. They make the shaft turn along but let the disc slide a little, so it can come free on both sides.",
  "Damper spring": "The engine pushes in pulses. These springs are the only link between the outside of the disc and its hub, so they squash a little with every pulse. That keeps the gears from rattling.",
  "Pressure plate": "A thick iron ring that turns with the engine. The spring behind it presses it on the clutch disc and traps the disc against the flywheel.",
  "Clutch cover": "A steel lid bolted to the flywheel. The spring needs something firm to push against, and this is it.",
  "Pivot ring": "The point the diaphragm spring tilts on, like the middle of a seesaw. Push the inner tips one way and the outer edge goes the other way.",
  "Diaphragm spring": "One dished steel disc, slotted into fingers. Its outer edge presses on the pressure plate. The fingers are the levers that take that pressure away again.",
  "Gearbox input shaft": "Takes the turning from the clutch disc into the gearbox.",
  "Guide tube": "A fixed sleeve around the shaft. The release bearing slides along it.",
  "Release bearing": "Presses on the fingers of the spring when you push the pedal. The fingers spin and the fork does not, so there has to be a bearing between them.",
  "Release fork": "A lever inside the housing. The slave cylinder pushes one end, and the other end pushes the release bearing.",
  "Fork pivot": "The ball that the release fork swings on.",
  "Slave cylinder": "Sits at the clutch. Fluid from the pedal pushes its piston out. It is wider than the master cylinder, so it pushes harder but moves less.",
  "Slave piston": "Pushed out by the fluid. Its rod pushes the release fork.",
  "Master cylinder": "Sits at the pedal. It turns the push of your foot into pressure in the fluid.",
  "Master piston": "The pedal's rod pushes it forward, and it pushes the fluid into the pipe.",
  "Brake fluid": "Carries the push from the pedal to the clutch. A liquid can't be squeezed smaller, so what goes in at one end comes out at the other.",
  "Fluid pipe": "Joins the two cylinders. It can bend around anything in the way, which a rod could not.",
  "Reservoir": "Holds spare fluid, so that the cylinder stays full as the linings wear. Many cars share it with the brakes.",
  "Clutch pedal": "A long lever. It makes your foot several times stronger. Pressing it opens the clutch.",
  "Bell housing": "The shell around the clutch. It bolts the gearbox to the engine and keeps dirt out.",
  // ---- Inside the disc
  "Friction lining": "The rough ring that does the gripping, made of fibres, resin and a little metal. The grooves carry off dust and heat and stop it from sticking. It wears away slowly, so the steel parts don't have to.",
  "Cushion spring": "A thin, wavy piece of spring steel between the two linings. It has to be pressed flat before the disc is held with full force, so the grip builds up gently.",
  "Flat plate": "What the disc would be without cushion springs: linings on a flat steel plate. There is nothing to press flat, so all the grip comes at once.",
  "Side plate": "One on each side of the hub. They hold the damper springs in their windows and pass the turning on to them.",
  // ---- Several plates
  "Crankshaft gear": "A small gear on the end of the engine's crankshaft. It drives the clutch.",
  "Primary gear": "The big gear fixed to the basket. It turns slower than the engine, but with more force.",
  "Clutch basket": "A drum with slots in its wall. The tabs of the friction plates sit in the slots, so the basket takes them along. The plates can still slide in and out.",
  "Basket bearing": "Lets the basket turn on the gearbox shaft without driving it. Only the plates can join the two.",
  "Friction plate": "Turns with the basket and the engine. It has a thin rough lining on both sides, so it rubs on two faces at once.",
  "Steel plate": "Turns with the hub and the gearbox. It gives the friction plates something smooth to grip, and it takes in the heat and hands it to the oil.",
  "Clutch hub": "Its outer teeth hold the steel plates and its middle turns the gearbox shaft. The wide rim is the end stop that the plates are pressed against.",
  "Gearbox shaft": "Takes the turning into the gearbox. It is hollow, so that the push rod can run through it.",
  "Coil spring": "Pushes the pressure plate against the stack. Several stand in a ring and share the work. This kind is also called a thrust spring.",
  "Spring post": "Fixed to the hub. The spring sits around it and pushes against its wide head.",
  "Push rod": "Runs through the hollow shaft. Pull the lever and it pushes the pressure plate away, which opens the clutch.",
};
// The same name does a slightly different job in a stack of plates
const CLUTCH_PACK_PARTS = {
  ...CLUTCH_PARTS,
  "Pressure plate": "The springs pull it towards the hub, and it squeezes all the plates in between. It turns with the hub, so its face works like one more steel plate.",
};
// The same two materials, seen very close
const CLOSE_UP_PARTS = {
  "Friction lining": "Fibres, resin and tiny holes make it rough. It hangs on the plate that turns with the engine, so here it slides over the steel.",
  "Steel plate": "It is ground smooth and feels like glass. Close up, it still has peaks and valleys, only lower ones than the lining.",
  "Touching peak": "A spot where a peak of the lining catches a peak of the steel. This is where dry faces grip, and where heat and wear begin.",
  "Oil film": "Fills the valleys of both faces and keeps most of the peaks apart. It also carries off the heat and gives a gentle pull of its own.",
};

// The box at the right edge of the screen, or under the drawing where the screen is narrow. holder gets it as its last child, hosts are the drawings that can have the keyboard's
// attention, names() gives the parts in order, and mark(name) lights up a part, or none.
const PartBox = (holder, hosts, names, texts, mark) => {
  const make = (tag, className, text) => { const el = document.createElement(tag); if (className) el.className = className; if (text) el.textContent = text; return el; };
  const box = make("div", "part-box"), says = make("div"), title = make("h3"), what = make("p"), tools = make("div", "part-box-tools"), next = make("button", "chip", "Next part"), close = make("button", "chip", "Close");
  says.setAttribute("aria-live", "polite");
  says.append(title, what);
  next.type = close.type = "button";
  tools.append(next, close);
  box.append(says, tools);
  box.hidden = true;
  holder.append(box);
  let now = null;
  const show = (name) => {
    now = name && texts[name] ? name : null;
    title.textContent = now ?? "";
    what.textContent = now ? texts[now] : "";
    box.hidden = !now;
    holder.classList.toggle("has-box", !!now);
    mark(now);
  };
  const shut = () => { show(null); hosts[0].focus({ preventScroll: true }); };
  next.addEventListener("click", () => { const list = names(); show(list[(list.indexOf(now) + 1) % list.length]); });
  close.addEventListener("click", shut);
  holder.addEventListener("keydown", (e) => { if (e.key === "Escape" && now) shut(); });
  hosts.forEach((host) => host.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); show(now ?? names()[0]); } }));
  return { show, shown: (list) => now === null || list.includes(now) };
};

// The box for flat drawings. groups are their named parts, which say with data-tag what they are.
const explainDrawing = (holder, svgs, groups, texts) => {
  const names = () => [...new Set(groups.filter((g) => g.style.display !== "none").map((g) => g.dataset.tag))]; // only what can be seen in this step
  const box = PartBox(holder, svgs, names, texts, (name) => groups.forEach((g) => g.classList.toggle("is-chosen", g.dataset.tag === name)));
  svgs.forEach((svg) => svg.addEventListener("click", (e) => box.show(e.target.closest("[data-tag]")?.dataset.tag)));
};
