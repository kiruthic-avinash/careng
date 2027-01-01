// What every part of the gearboxes, the converter and the CVT on transmission.html does. The names are the ones the models in
// js/gearboxes.js and js/automatics.js use. RIG_PARTS gives the texts for each data-rig. The clutch chapter's texts and the
// box that shows them all are in js/clutch-parts.js. A part missing here is found by the checks.
const { RIG_PARTS, PAIR_PARTS, TEETH_PARTS, VANE_PARTS, ROUND_PARTS } = (() => {
  /* ---------- Shared by the gearboxes with gears on parallel shafts ---------- */
  const CLUTCH = {
    "Flywheel": CLUTCH_PARTS["Flywheel"],
    "Clutch disc": "Gripped between the flywheel and the pressure plate. It sits on the input shaft, so when it is gripped, the engine turns the gearbox.",
    "Pressure plate": "Presses the clutch disc against the flywheel. When it moves back, the disc is free and the engine is cut off.",
    "Release bearing": "Slides forward to press on the spring fingers, which pulls the pressure plate back. It is a bearing because the fingers spin and it does not.",
    "Bell housing": "The shell around the clutch. It bolts the gearbox to the engine.",
  };
  const COLLARS = {
    "Hub": "Fixed to the output shaft. The collar slides on its outer teeth, so the shaft always turns with the collar.",
    "Collar": "A ring that slides from side to side on the hub. Pushed onto the small teeth of a gear, it locks that gear to the shaft. In the middle, it touches neither neighbour.",
    "Blocker ring": "A bronze ring that rubs on the gear's cone and brings both to the same speed. Until then, its teeth stand in the collar's way.",
    "Shift fork": "Reaches round the collar and sits in its groove. The collar spins inside the fork, and the fork pushes it to the side.",
    "Selector rail": "A rod that carries a fork. When it slides, the fork and its collar go along.",
  };
  const REVERSE = {
    "Reverse gear": "Locked to the output shaft for reverse. It turns the other way from the forward gears, because one more gear sits in between.",
    "Reverse idler": "A gear between the two reverse gears. Every pair of gears flips the direction, so one more gear makes the car go backwards. It doesn't change the ratio.",
    "Idler shaft": "A short fixed pin. The reverse idler spins on it.",
  };
  const CASE = { "Gearbox housing": "Holds the bearings of the shafts, so that the gears stay at the right distance. It also keeps the oil in." };
  // [gear, its teeth, the teeth of the gear that drives it, what it is for]
  const gears = (list, from) => Object.fromEntries(list.map(([g, teeth, driver, use]) => [`Gear ${g}`, `It has ${teeth} teeth and is driven by ${driver} teeth on the ${from}. ${use} It spins freely on the output shaft until it is locked to it.`]));

  /* ---------- Manual, and the same gearbox worked by a computer ---------- */
  const manual = {
    ...CLUTCH, ...COLLARS, ...REVERSE, ...CASE,
    ...gears([[1, 39, 15, "This is the biggest step down: the most force, to get the car moving."], [2, 32, 22, "Still a strong pull, for low speed."], [3, 26, 28, "About as many teeth on both sides, for town speed."], [5, 19, 35, "The big one drives the small one, so the output turns faster than the engine. That saves fuel on long roads."]], "layshaft"),
    "Input shaft": "Takes the turning from the clutch disc into the gearbox. The gear on its end always drives the layshaft. In 4th, a collar joins it straight to the output shaft.",
    "Output shaft": "Leads to the wheels. The gears on it spin freely, until a collar locks one of them to it.",
    "Layshaft": "A second shaft below the first. It turns whenever the input shaft does and carries one gear for each pair.",
    "Layshaft gear": "Fixed to the layshaft, so all of these turn together. Each drives its own partner above, except the largest at the front. That one is driven by the input shaft.",
    "Gear lever": "Moving it sideways picks a rail, and moving it forwards or back pushes that rail. It swings on a ball, so the lower end goes the opposite way to your hand.",
  };
  const amt = {
    ...manual,
    "Release bearing": "Presses on the spring fingers to open the clutch. Here the clutch piston moves it, not a pedal.",
    "Shift actuator": "A small cylinder that takes the place of your hand. The computer lets oil in on one side or the other to move a rail. Some cars use an electric motor.",
    "Piston": "Pushed back and forth by the oil in the actuator. It moves the selector rail, and with it the fork.",
    "Clutch actuator": "A cylinder that takes the place of the clutch pedal. The computer decides how fast it opens and closes the clutch.",
    "Clutch piston": "Pushed out by the oil. It opens the clutch, as your foot would.",
  };

  /* ---------- The synchronizer (a flat drawing) and the dog rings, close up ---------- */
  const synchro = {
    "Output gear": "Spins freely on the input shaft. It always meshes with another gear on the output shaft, which isn't drawn here. So the rolling car sets its speed, and the input shaft has to match it.",
    "Dog teeth": "A row of small teeth on the side of the gear. The collar slides onto them and locks the output gear to the input shaft.",
    "Cone": "A smooth, sloping face on the side of the gear. The blocker ring rubs on it.",
    "Blocker ring": "A bronze ring that turns with the hub. Pressed onto the cone, it is dragged along by the gear and brings the input shaft up to speed. It is red while it rubs. Until the speeds match, its teeth stand in the collar's way.",
    "Hub": "Fixed to the input shaft. The collar slides on its outer teeth, so the two always turn together.",
    "Collar": "Slides on the hub and always turns with the input shaft. Its teeth are on the inside. Pushed over the ring and onto the dog teeth, it joins the input shaft to the gear.",
    "Shift fork": "Sits in the groove of the collar and pushes it to the side. It is moved by the gear lever and doesn't spin.",
    "Input shaft": "Comes from the engine through the clutch. While the clutch is open, nothing drives it, so the ring can bring it to the speed of the output gear. It runs right through that gear, but turns it only once the collar has locked.",
    "Gear speed": "The longer this arrow is, the faster the output gear turns. It stays the same, because the car rolls on.",
    "Input speed": "The longer this arrow is, the faster the input shaft turns, with the hub and the collar on it.",
  };
  const dogs = {
    "Output shaft": "Leads to the wheels. It turns with the hub and the dog ring at all times.",
    "Hub": "Fixed to the shaft. Its teeth take the dog ring along but let it slide.",
    "Dog ring": "Does the job of the collar, with six big dogs on each side. It has no blocker ring to wait for, so it drops straight into the next gear.",
    "Gear 1": "Spins freely until the dogs on its side are caught by the ring. It has 36 teeth.",
    "Gear 2": "Turns faster than gear 1 at the same engine speed. It has 32 teeth, and its dogs face the ring from the other side.",
    "Shift fork": "Sits in the groove of the dog ring and slides it from one gear to the other.",
  };

  /* ---------- Sequential ---------- */
  const sequential = {
    ...CLUTCH, ...REVERSE, ...CASE,
    ...gears([[1, 36, 14, "The most force, to start from a standstill."], [2, 32, 18, "The next step up."], [3, 29, 21, "The ratios of a race gearbox lie close together, so the engine stays where it is strongest."], [4, 27, 23, "Here both sides turn at nearly the same speed."], [5, 25, 25, "The same size on both sides, so the output turns as fast as the engine."], [6, 23, 27, "The big one drives the small one, for the highest speed."]], "input shaft"),
    "Input shaft": "Turned by the clutch disc. All the driving gears are fixed to it, so it needs no layshaft.",
    "Input gear": "Fixed to the input shaft. Each one drives its partner above it all the time.",
    "Output shaft": "Leads to the wheels. The dog rings lock one gear at a time to it.",
    "Hub": "Fixed to the output shaft. Its teeth take the dog ring along but let it slide.",
    "Dog ring": "Slides on the hub. Its big square teeth, the dogs, drop between those of a gear and lock it to the shaft.",
    "Shift fork": "Slides a dog ring. The pin at its top sits in a groove of the drum, so the fork goes where the groove leads it.",
    "Fork rail": "A fixed rod that all the forks slide on.",
    "Shift drum": "Turns by one step for each pull of the lever. Its grooves decide which fork moves, and when.",
    "Groove": "Straight where its fork should rest, and bent where it should move. There is one for each fork.",
    "Shift lever": "Turns the drum by one step up or down, then comes back to the middle.",
  };

  const ratchet = {
    "Shift lever": "Carries both pawls. It swings to one side for a higher gear and to the other for a lower one. A spring, which isn't drawn, always brings it back to the middle.",
    "Shift drum": "Its grooves move the forks. Here you see its end, with one notch for each step. It only turns when a pawl pushes it.",
    "Star wheel": "Fixed to the end of the drum. It has a dip for each gear. The pale pin sits off the middle, so you can see how far the drum has turned.",
    "Detent roller": "Drops into a dip of the star wheel and holds the drum there. When a pawl pushes hard enough, it rolls over the bump into the next dip.",
    "Detent spring": "Presses the roller into the dip. It is much stronger than the light rub of a pawl that slips over the drum.",
    "Guide plate": "A fixed ring with a window at the top. In the window, the pawls can reach the drum. Outside it, the ramp lifts them clear.",
    "Up pawl": "A hinged finger that pushes the drum to the next higher gear. A small spring, which isn't drawn, presses it down. Its front is steep and grips, and its back slopes and slips.",
    "Down pawl": "The mirror image of the up pawl. It pushes the drum the other way, to the next lower gear.",
  };

  /* ---------- Dual-clutch ---------- */
  const dct = {
    ...COLLARS, ...REVERSE, ...CASE,
    ...gears([[1, 44, 12, "The lowest gear, for pulling away with clutch 1."], [2, 39, 17, "It waits locked in while you drive in 1st."], [3, 34, 22, "On the odd half, with clutch 1."], [4, 30, 26, "On the even half, with clutch 2."], [5, 26, 30, "From here on, the output turns faster than the engine."], [6, 23, 33, "On the even half, for calm driving."], [7, 21, 35, "The highest gear. The engine turns slowly and uses little fuel."]], "shaft of its clutch"),
    "Reverse gear": "Locked to the output shaft for reverse. It is on the even half, so clutch 2 drives it.",
    "Bell housing": "The shell around the two clutches. It bolts the gearbox to the engine.",
    "Engine shaft": "Brings the turning of the engine to the clutch drum.",
    "Clutch drum": "Always turns with the engine. It takes along the steel plates of both clutches.",
    "Odd clutch hub": "Turned by the friction plates of the outer clutch, clutch 1. It drives the inner shaft with gears 1, 3, 5 and 7.",
    "Even clutch hub": "Turned by the friction plates of the inner clutch, clutch 2. It drives the hollow shaft with gears 2, 4, 6 and reverse.",
    "Steel plate": "Turns with the drum and the engine. The friction plates lie in between.",
    "Friction plate": "Turns with the hub of its own clutch. Squeezed between steel plates, it takes that hub along.",
    "Odd clutch piston": "Oil pushes it against the outer stack of plates. That closes clutch 1.",
    "Even clutch piston": "Oil pushes it against the inner stack of plates. That closes clutch 2.",
    "Inner shaft": "A thin shaft that runs right through the hollow one. It belongs to clutch 1.",
    "Hollow shaft": "A tube around the inner shaft. It belongs to clutch 2 and can turn at a speed of its own.",
    "Odd gear": "Fixed to the inner shaft. There is one each for gears 1, 3, 5 and 7.",
    "Even gear": "Fixed to the hollow shaft. There is one each for gears 2, 4, 6 and reverse.",
    "Output shaft": "Leads to the wheels. Both halves of the gearbox drive this one shaft, so either can take over from the other.",
    "Collar": "Locks a gear to the output shaft. It is pale while its gear is locked in and waiting for its clutch.",
  };

  /* ---------- Automatic ---------- */
  const converter = {
    "Engine shaft": "The end of the crankshaft. It always turns the converter, through the flexplate.",
    "Flexplate": "A thin steel disc that joins the crankshaft to the converter. It is stiff for turning, but it can bend a little when the converter swells or moves under the oil pressure. An automatic has it in place of a flywheel, because the converter itself is heavy enough.",
    "Starter ring gear": "The teeth round the flexplate. The starter motor turns the engine by them.",
    "Bolts": "The inner ones hold the flexplate to the crankshaft. The outer ones hold it to the cover.",
    "Cover": "Bolted to the flexplate and welded to the pump. Together they are a closed shell full of oil.",
    "Pump": "Half of the shell, with vanes inside. It turns with the engine and flings the oil outwards, like a fan.",
    "Turbine": "Faces the pump but doesn't touch it. The oil from the pump hits its vanes and turns it, and it turns the gearbox.",
    "Gearbox input shaft": "Takes the turning from the turbine to the gears.",
    "Stator": "Turns the oil round on its way back to the pump, so that it helps the engine instead of slowing it. That is where the extra force comes from.",
    "One-way clutch": "Rollers that let the stator turn one way only. When the oil pushes it backwards, they jam and hold it still. When it comes from behind, they let it turn along.",
    "Fixed tube": "Bolted to the transmission housing. The stator braces itself against it.",
    "Lock-up plate": "Turns with the turbine. Pressed against the cover, it joins the engine to the gearbox, so that the oil no longer has to carry the force.",
    "Friction ring": "The lining on the lock-up plate. It grips the inside of the cover.",
    "Damper spring": "Passes the turning from the lock-up plate on to the turbine. It gives a little, and that softens the jerks of the engine.",
  };
  const planets = {
    "Sun gear": "The small gear in the middle. It pushes on all three planets at once, so the load is shared.",
    "Ring gear": "The big outer gear, with its teeth on the inside. The planets roll along it.",
    "Planet carrier": "Holds the pins that the planets turn on. When the planets roll round the sun, the carrier goes with them.",
    "Planet gear": "Sits between the sun and the ring and touches both. It can spin on its pin and travel round the sun at the same time.",
  };
  const rolling = {
    "Sun gear": "Drawn as a smooth roller. Its edge is the line where the teeth would meet.",
    "Planet gear": "Rolls on the sun without slipping. How far it turns in the end is what these steps work out.",
    "Planet carrier": "The arm that takes the planet round the sun. The planet turns on the pin at its end.",
    "Planet's path": "The room that the planet needs on its way round the sun. In a real set, the ring gear is around it.",
    "Mark": "Two dots, one on each gear. They start where the gears touch, so you can see how far each gear has turned.",
    "Sun radius": "From the middle of the sun to its edge. The diameter d is twice as long.",
    "Planet radius": "From the middle of the planet to its edge. The diameter d is twice as long.",
    "Way a": "The part of the sun's edge that the planet has touched.",
    "Way b": "The part of the planet's edge that has touched the sun. It is as long as the way a, because nothing slips.",
    "Angle φ": "Phi: how far the carrier has turned.",
    "Angle ε": "Epsilon: how far the sun has turned.",
    "Angle α": "Alpha: how far the planet turns because the carrier takes it along.",
    "Angle β": "Beta: how far the planet turns on its pin, because it rolls on the sun.",
    "Angle γ": "Gamma: how far the turning sun pushes the planet back.",
    "Angle δ": "Delta: how far the planet has really turned, with everything added up.",
  };
  const speeds = {
    "Sun gear": "Its edge moves as fast as the inner edge of the planet.",
    "Ring gear": "Its inner edge moves as fast as the outer edge of the planet.",
    "Planet carrier": "Its pins take the planets along. The middle of each planet moves as fast as its pin.",
    "Planet gear": "Spins and travels at the same time. Each point of it has a speed of its own.",
    "Ring speed": "How fast the teeth of the ring move. A longer arrow means faster.",
    "Sun speed": "How fast a point of the sun moves. It is fastest at the edge and zero in the middle.",
    "Carrier speed": "How fast the pin moves, and with it the whole planet.",
    "Planet speed": "How fast a point of the planet moves. Where the arrows start at the dashed line, they show its full speed or its spin alone. Where they start at the carrier's arrow, they show what the spin adds or takes away.",
    "Sun radius": "From the middle of the sun to where its teeth meet the planet.",
    "Planet radius": "From the middle of the planet to its edge. Twice this length fits between the sun and the ring.",
    "Ring radius": "From the middle of the set to where the teeth of the ring meet the planet.",
  };
  const ratios = {
    "Sun gear": "It has 24 teeth. It is the input when the ring or the carrier is held.",
    "Ring gear": "It has 60 teeth on the inside. It is the output when the carrier is held, and then it turns backwards.",
    "Planet carrier": "The output when the ring or the sun is held. It always turns slower than the gear that drives.",
    "Planet gear": "It has 18 teeth. It passes the motion on, but its size doesn't change the ratio.",
  };
  const pack = (id, does) => `The plates of ${id}. ${does} Half of them turn with one part and half with the other. A piston with oil behind it squeezes them together.`;
  const automatic = {
    "Input shaft": "Comes from the torque converter. It turns the clutch drum, and nothing else.",
    "Clutch drum": "Always turns with the input shaft. The outer plates of clutches C1 and C2 sit in it, and the first sun is fixed to its back.",
    "C1 hub": "Sits on the main shaft. When clutch C1 closes, the main shaft turns with the input.",
    "C2 hub": "Leads through the first sun to the second carrier. When clutch C2 closes, that carrier turns with the input.",
    "Main shaft": "Carries the second and the third sun, so those two always turn together.",
    "Sun gear 1": "It has 61 teeth. It is fixed to the clutch drum. The two turn as one piece, always at the same speed. It is not attached to the main shaft, which only runs through its middle. It only passes force on when brake C3 holds the ring around it.",
    "Planet gear 1": "Has 25 teeth. Four of them roll between the first sun and the first ring, and take carrier 1 along.",
    "Ring gear 1": "It has 111 teeth inside. Brake C3 can hold it. When nothing holds it, it turns freely and the first set does nothing.",
    "Carrier 1": "Holds the first planets. It is fixed to the second ring, so both always turn together.",
    "Sun gear 2": "It has 57 teeth and sits on the main shaft. In 1st to 4th gear it is driven. In 5th, 6th and reverse it drives the main shaft instead.",
    "Planet gear 2": "Has 27 teeth. Four of them roll between the second sun and the second ring.",
    "Ring gear 2": "It has 111 teeth inside and belongs to carrier 1. Brake C4 can hold it.",
    "Carrier 2": "Holds the second planets and is fixed to the third ring. Clutch C2 can drive it, and brake C5 can hold it.",
    "Sun gear 3": "It has 49 teeth and sits at the end of the main shaft. It passes on force in every gear.",
    "Planet gear 3": "Has 27 teeth. Four of them roll between the third sun and the third ring, and take the output along in every gear.",
    "Ring gear 3": "It has 103 teeth inside and belongs to carrier 2. The faster it turns, the faster the output turns.",
    "Carrier 3": "Holds the third planets. It is the output of the whole transmission, in every gear.",
    "Output shaft": "Leads to the wheels. It is fixed to carrier 3.",
    "Parking gear": "A ring of 22 teeth on the back of carrier 3. It carries no force. Its notches are only there for the parking pawl.",
    "Parking pawl": "A hinged arm with a steel tooth. In Park, the tooth drops into a notch of the parking gear, so the car can't roll. In all other positions, a spring, which isn't drawn, holds it clear.",
    "Case wall": "Part of the housing, so it never turns. Keys lock it in place. The outer plates of brakes C3, C4 and C5 sit in it, so whatever they grip stands still.",
    "Clutch C1 plate": pack("clutch C1", "It drives the main shaft, in 1st to 4th gear."),
    "Clutch C2 plate": pack("clutch C2", "It drives carrier 2, in 4th to 6th gear."),
    "Brake C3 plate": "The plates of brake C3, which holds the first ring in 3rd, 5th and reverse. It works like a clutch, but half of its plates are fixed to the housing.",
    "Brake C4 plate": "The plates of brake C4, which holds the second ring in 2nd and 6th. Half of them are fixed to the housing.",
    "Brake C5 plate": "The plates of brake C5, which holds the third ring and carrier 2. It is used in 1st and reverse, and stays closed in neutral.",
    "Transmission housing": "Carries everything and holds the oil. The brakes push against it.",
  };

  /* ---------- CVT ---------- */
  const cvt = {
    "Input shaft": "Brings the turning of the engine, usually through a torque converter.",
    "First shaft": "Carries the first pulley. It turns with the planet carrier.",
    "Second shaft": "Carries the second pulley and leads on to the wheels.",
    "Fixed cone": "One half of a pulley. It is part of the shaft and can't slide.",
    "Sliding cone": "The other half of a pulley. Oil pushes it towards the fixed cone. That squeezes the belt outwards, onto a bigger circle.",
    "Fixed wall": "Turns with the shaft but can't slide. The oil is trapped between this wall and the sliding cone, so the cone has to move.",
    "Oil pressure": "The space filled with oil behind a sliding cone. More pressure closes the pulley, and less lets the belt sink in. It also gives the belt its grip.",
    "Steel element": "A thin steel plate with slanted sides that fit the cones. Hundreds of them stand in a row and push each other along.",
    "Steel rings": "Two packs of thin steel bands. They hold the elements in line and keep them from bursting outwards.",
    "Sun gear": "The middle of the planetary set. It always turns with the input shaft.",
    "Ring gear": "The outside of the planetary set. In reverse, the brake holds it still.",
    "Planet carrier": "The output of the planetary set. It drives the first pulley.",
    "Clutch drum": "Fixed to the front of the planet carrier. The outer plates of the forward clutch sit in it.",
    "Inner planet": "Meshes with the sun and with an outer planet.",
    "Outer planet": "Meshes with an inner planet and the ring. With two planets in a row, the carrier turns backwards when the ring is held.",
    "Clutch hub": "Fixed to the input shaft. It carries the inner plates of the forward clutch.",
    "Forward clutch plate": "Squeezed together, these plates join the input shaft to the carrier. The planetary set then turns as one block, and the car goes forward.",
    "Reverse brake plate": "Squeezed together, these plates hold the ring gear still, and the car goes backwards.",
  };

  /* ---------- Flat drawings ---------- */
  /* ---------- Straight-cut and helical gears ---------- */
  const teeth = {
    "Driving shaft": "The engine turns this shaft. It drives one gear of each kind, so both pairs always turn at the same speed.",
    "Driven shaft": "Both larger gears sit on it. They have 24 teeth and the smaller ones 18, so this shaft turns slower. The slant makes no difference to that.",
    "Straight-cut gear": "Its teeth run parallel to the shaft. Each tooth meets the other gear along its whole width at once. It is also called a spur gear.",
    "Helical gear": "Its teeth run across the rim at a slant of 30 degrees. Each tooth starts to touch at one end, and the contact moves across to the other. Two gears that mesh lean opposite ways.",
  };
  const TEETH_PARTS = {
    "Gear rim": "The outside of one gear, rolled out flat. The teeth stand on it and move to the right as the gear turns.",
    "Tooth": "Seen from above. Its front edge pushes the tooth of the other gear.",
    "Contact zone": "The narrow space between the two gears where their teeth can touch. Outside it, the round gears are too far apart.",
    "Line of contact": "Where a tooth presses on the other gear at this moment. The longer all lines are together, the further the load is spread.",
  };
  const PAIR_PARTS = {
    "First gear": "The gear that drives. It has 24 teeth. The falling weight turns it.",
    "Second gear": "The gear that is driven. Its teeth are the same size as those of the first gear, so more teeth make it bigger.",
    "Rope": "Hangs from the side of the drum. The weight on it pulls the drum round.",
    "Drum": "Fixed to its gear, so both turn together. The rope winds up on it. The two drums are the same size, so any difference comes from the gears.",
    "Radius": "The distance from the middle of the gear to the point where the teeth push. The longer it is, the harder the same push turns the shaft.",
    "Weight": "Pulls on its rope with a force F. The left one drives, and the right one is lifted. It is drawn larger when it is heavier.",
    "Distance moved": "How far the weight goes up or down in one run.",
  };
  const VANE_PARTS = {
    "Pump": converter["Pump"], "Turbine": "Its vanes are curved. They catch the oil and turn it round, and the push from that drives the car.", "Stator": converter["Stator"],
    "Oil": "Each dot is a bit of oil, and a pale dot is a fast one. The oil bends most when the turbine stands still. That is when the push is strongest.",
  };
  const ROUND_PARTS = {
    ...converter,
    "Oil": "Runs in a circle, over and over: outwards in the pump, inwards in the turbine and back through the stator. It carries the engine's force to the turbine.",
  };
  return { PAIR_PARTS, TEETH_PARTS, VANE_PARTS, ROUND_PARTS, RIG_PARTS: { teeth, pedal: CLUTCH_PARTS, disc: CLUTCH_PARTS, plates: CLUTCH_PACK_PARTS, manual, amt, synchro, dogs, sequential, ratchet, dct, converter, planets, rolling, speeds, ratios, automatic, cvt } };
})();
