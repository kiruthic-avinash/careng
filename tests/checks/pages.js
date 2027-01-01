// Every page, in the browser: layout in six windows, controls, hover names and reduced motion.
const { PAGES, openBrowser, chaptersOf } = require("../browser");
const WINDOWS = [[1920, 1000], [1440, 900], [1280, 1300], [1100, 900], [768, 1024], [375, 740]]; // tall ones too, as some drawings follow the height

// Opens every chapter of a page and hands it over
const eachChapter = async (file, fail, options, look) => {
  const page = await openBrowser(options);
  try {
    for (const id of chaptersOf(file)) {
      await page.go(id ? `${file}#${id}` : file);
      await look(page, (text) => fail(`${id || file}: ${text}`));
    }
    page.errors.forEach((text) => fail("error: " + text));
  } finally { await page.close(); }
};

/* ---------- These run inside the page ---------- */
// Things that stick out of the window, text that is cut off, and numbers that went wrong
const layoutProblems = () => {
  const wide = document.documentElement.clientWidth, found = [], root = document.querySelector(".chapter:not([hidden])") ?? document.body;
  if (document.documentElement.scrollWidth > wide) found.push(`the page scrolls sideways, ${document.documentElement.scrollWidth - wide} px too wide`);
  const scrolls = new Set([...root.querySelectorAll("*")].filter((el) => /auto|scroll/.test(getComputedStyle(el).overflowX)));
  for (const el of root.querySelectorAll("*")) {
    if (el.closest("svg")) continue;
    let up = el;
    while (up && !scrolls.has(up)) up = up.parentElement;
    const box = el.getBoundingClientRect(), name = `${el.tagName.toLowerCase()}.${el.className}`;
    if (!up && box.width && (box.right > wide + 1 || box.left < -1)) found.push(`${name} sticks out of the window`);
    if (!up && !el.children.length && el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).display !== "inline") found.push(`${name} is cut off: "${el.textContent.trim().slice(0, 30)}"`);
  }
  // Numbers in tables get longer and shorter while the engine turns
  const cells = new Set();
  for (const stage of root.querySelectorAll(".stage")) {
    const boxes = stage.querySelectorAll("td, thead th");
    if (boxes.length) for (let angle = 0; angle < 720; angle += 15) {
      stage.dispatchEvent(new CustomEvent("turn", { detail: angle }));
      for (const el of boxes) if (el.scrollWidth > el.clientWidth + 1) cells.add(el);
    }
  }
  if (cells.size) found.push(`${cells.size} table cells are too narrow for their numbers, such as "${[...cells][0].textContent.trim()}"`);
  const wrong = root.outerHTML.match(/.{0,40}\b(NaN|undefined|Infinity)\b.{0,20}/);
  if (wrong) found.push("broken number: " + wrong[0]);
  return found.slice(0, 6);
};

// Moves every slider to both ends, presses every button, turns the crank all the way round, then tries Pause and Play
const useControls = async () => {
  const found = [], sleep = (ms) => new Promise((done) => setTimeout(done, ms)), frame = () => sleep(30);
  const root = document.querySelector(".chapter:not([hidden])") ?? document.body;
  for (const stage of root.querySelectorAll(".stage")) {
    stage.scrollIntoView({ block: "center", behavior: "instant" });
    await sleep(500); // 3D models are built when they come into view
    const name = stage.querySelector("h2, h3")?.textContent.trim().slice(0, 40) ?? "stage";
    const broken = (after) => { const wrong = stage.outerHTML.match(/.{0,40}\b(NaN|undefined|Infinity)\b.{0,20}/); if (wrong) found.push(`"${name}" after ${after}: ${wrong[0]}`); };
    for (const slider of stage.querySelectorAll("input[type=range]")) {
      const start = slider.value;
      for (const value of [slider.min, slider.max, start]) {
        slider.value = value;
        slider.dispatchEvent(new Event("input", { bubbles: true }));
        await frame();
        broken(`slider ${slider.className || slider.getAttribute("aria-label") || ""} at ${value}`);
      }
    }
    for (const button of stage.querySelectorAll("button:not(.play)")) {
      if (!button.getClientRects().length || button.disabled) continue;
      button.click();
      await frame();
      broken(`button "${button.textContent.trim().slice(0, 30)}"`);
    }
    for (let angle = 0; angle < 720; angle += 7) { // js/engine-animation.js listens for this
      stage.dispatchEvent(new CustomEvent("turn", { detail: angle }));
      broken(`turning to ${angle}°`);
    }
    const play = stage.querySelector(".play"), drawings = [...stage.querySelectorAll("svg")], picture = () => drawings.map((svg) => svg.outerHTML).join("");
    if (!play || !play.getClientRects().length || !stage.querySelector("svg[data-engine], svg[data-pair]")) continue;
    if (play.textContent.trim() === "Pause") play.click();
    let moving = true, still; // a part may finish its short way first, such as the pins of VTEC, but then everything must stand still
    for (const until = performance.now() + 3000; moving && performance.now() < until;) { await sleep(120); still = picture(); await sleep(250); moving = picture() !== still; }
    if (moving) found.push(`"${name}" keeps moving after Pause`);
    play.click();
    await sleep(700);
    if (picture() === still) found.push(`"${name}" does not move after Play`);
    broken("Play");
  }
  return found.slice(0, 12);
};

// Every named part shows its name, and is named for screen readers too
const nameProblems = async () => {
  const found = [], root = document.querySelector(".chapter:not([hidden])") ?? document.body, tag = document.querySelector(".cursor-tag");
  const point = (el, x, y) => el.dispatchEvent(new PointerEvent("pointermove", { bubbles: true, clientX: x, clientY: y, pointerId: 1, pointerType: "mouse", isPrimary: true }));
  // A cylinder number or a symbol after the name is not a word: "Crank pins 1, 4", "Push on piston F"
  const tooLong = (name) => name.split(/[\s,]+/).filter((word) => word.length > 1 && !/^\d+$/.test(word)).length > 3;
  for (const el of root.querySelectorAll("[data-tag]:not(canvas)")) {
    const name = el.dataset.tag;
    if (!name || tooLong(name)) found.push(`"${name}" should be one to three words`);
    if (!el.getAttribute("aria-label")) found.push(`"${name}" has no aria-label`);
    if (!/^(a|button)$/i.test(el.tagName) && el.getAttribute("role") !== "img") found.push(`"${name}" has no role="img"`);
    point(el, 300, 300);
    if (!el.classList.contains("is-open") && (!tag.classList.contains("is-on") || tag.textContent !== el.dataset.tag)) found.push(`"${name}" does not show in the hover tag`);
  }
  for (const canvas of root.querySelectorAll("canvas")) {
    canvas.scrollIntoView({ block: "center", behavior: "instant" });
    await new Promise((done) => setTimeout(done, 900));
    const names = new Set(), box = canvas.getBoundingClientRect();
    for (let i = 1; i < 12; i++) for (let j = 1; j < 9; j++) {
      point(canvas, box.x + box.width * i / 12, box.y + box.height * j / 9);
      await new Promise(requestAnimationFrame);
      if (canvas.dataset.tag) names.add(canvas.dataset.tag);
    }
    if (!names.size) found.push(`no part of the model "${canvas.getAttribute("aria-label")?.slice(0, 40)}" shows its name`);
    for (const name of names) if (tooLong(name)) found.push(`"${name}" should be one to three words`);
  }
  return found;
};

const movesByItself = async () => {
  const found = [], sleep = (ms) => new Promise((done) => setTimeout(done, ms));
  for (const stage of (document.querySelector(".chapter:not([hidden])") ?? document.body).querySelectorAll(".stage")) {
    stage.scrollIntoView({ block: "center", behavior: "instant" });
    await sleep(400);
    const picture = () => [...stage.querySelectorAll("svg")].map((svg) => svg.outerHTML).join(""), before = picture();
    await sleep(250);
    const name = stage.querySelector("h2, h3")?.textContent.trim().slice(0, 40);
    if (picture() !== before) found.push(`"${name}" moves by itself`);
    if (stage.querySelector(".play")?.textContent.trim() === "Pause") found.push(`"${name}" starts playing`);
  }
  return found;
};

module.exports = Object.fromEntries(PAGES.flatMap((file) => [
  [`layout ${file}`, (fail) => eachChapter(file, fail, {}, async (page, say) => {
    for (const [width, height] of WINDOWS) {
      await page.size(width, height);
      await page.wait(250);
      (await page.run(layoutProblems)).forEach((text) => say(`${width} x ${height}: ${text}`));
    }
    await page.size(1440, 900);
  })],
  [`names ${file}`, (fail) => eachChapter(file, fail, {}, async (page, say) => (await page.run(nameProblems)).forEach(say))],
  // The car and the engine have their own check, in models.js
  ...(["index.html", "engine.html"].includes(file) ? [] : [
    [`controls ${file}`, (fail) => eachChapter(file, fail, {}, async (page, say) => (await page.run(useControls)).forEach(say))],
    [`calm ${file}`, (fail) => eachChapter(file, fail, { calm: true }, async (page, say) => (await page.run(movesByItself)).forEach(say))],
  ]),
]));
