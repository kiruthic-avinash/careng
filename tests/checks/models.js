// The 3D car and the 3D engine: every part has a shape, a text and the right button, and clicks do what they should.
const { openBrowser } = require("../browser");

// Goes through all parts with the "Next part" button
const walk = async (isCar) => {
  const found = [], parts = isCar ? CAR_PARTS : ENGINE_PARTS, shapes = new Set((isCar ? buildCar() : buildEngine()).map((piece) => piece.id));
  const about = document.querySelector(".about"), further = document.querySelector(".part-page"), read = (s) => about.querySelector(s).textContent.trim();
  const said = Number(document.querySelector(".hints").textContent.match(/(\d+) kinds of parts/)?.[1]);
  if (said !== parts.length) found.push(`the hint says ${said} kinds of parts, but there are ${parts.length}`);
  for (const id of shapes) if (!parts.some((p) => p.id === id)) found.push(`the shape "${id}" has no text`);
  document.querySelector(".begin").click();
  for (const part of parts) {
    if (!shapes.has(part.id)) found.push(`"${part.id}" has no shape`);
    if (read("h3") !== part.name) found.push(`the panel shows "${read("h3")}" instead of "${part.name}"`);
    if (!read(".what") || !read(".fails")) found.push(`"${part.name}" has an empty text`);
    if ((further.hidden ? undefined : further.getAttribute("href")) !== part.page) found.push(`"${part.name}" has the wrong "Explore further" button`);
    document.querySelector(".next").click();
    await new Promise(requestAnimationFrame);
  }
  return found;
};
// Moves over the model until the hover tag shows a name, and says where that was
const find = (name) => {
  const canvas = document.querySelector(".explorer canvas"), box = canvas.getBoundingClientRect();
  for (let y = box.bottom - 6; y > box.y; y -= 7) for (let x = box.x + 5; x < box.right; x += 7) {
    canvas.dispatchEvent(new PointerEvent("pointermove", { clientX: x, clientY: y, pointerType: "mouse", pointerId: 1, isPrimary: true, bubbles: true }));
    if (canvas.dataset.tag === name) return [x, y];
  }
  return null;
};
const where = () => location.pathname.split("/").pop() + location.hash;
const withPage = (task) => async (fail) => {
  const page = await openBrowser();
  try { await task(page, fail); page.errors.forEach((text) => fail("error: " + text)); } finally { await page.close(); }
};
const press = (page, selector) => page.run((s) => document.querySelector(s).click(), selector);

// From a click on the model to the part's own page, and back
const visit = async (page, fail, { start, group, name, target, back }) => {
  await page.go(start, 1500);
  await press(page, `[data-group="${group}"]`);
  await page.wait(1300);
  const spot = await page.run(find, name);
  if (!spot) return fail(`${name} can't be found on the model`);
  const before = await page.run(where);
  await page.click(...spot);
  await page.wait(400);
  if (await page.run(where) !== before) return fail(`a click on ${name} left the page`);
  await press(page, ".part-page");
  await page.wait(900);
  if (await page.run(where) !== target) return fail(`${name} opened ${await page.run(where)}, not ${target}`);
  await press(page, ".back");
  await page.wait(1200);
  if (await page.run(where) !== back) fail(`Back from ${target} went to ${await page.run(where)}, not ${back}`);
};

module.exports = {
  "models car parts": withPage(async (page, fail) => { await page.go("index.html", 1500); (await page.run(walk, true)).forEach(fail); }),
  "models engine parts": withPage(async (page, fail) => { await page.go("engine.html", 1500); (await page.run(walk, false)).forEach(fail); }),
  "models clicks": withPage(async (page, fail) => {
    await visit(page, fail, { start: "index.html", group: "drive", name: "Transmission", target: "transmission.html", back: "index.html" });
    await visit(page, fail, { start: "index.html", group: "drive", name: "Differential", target: "differential.html", back: "index.html" });
    await visit(page, fail, { start: "engine.html", group: "crank", name: "Flywheel", target: "flywheel.html", back: "engine.html" });
    // The hood is the only part that does something straight from a click
    await page.go("index.html", 1500);
    const hood = await page.run(find, "Open hood");
    if (!hood) return fail("the hood can't be found");
    await page.click(...hood);
    await page.wait(1500);
    if (await page.run(where) !== "index.html#engine-bay") fail("a click on the hood does not open the engine bay");
    await page.run(() => history.back());
    await page.wait(1000);
    if (await page.run(where) !== "index.html") fail("Back does not close the engine bay");
  }),
};
