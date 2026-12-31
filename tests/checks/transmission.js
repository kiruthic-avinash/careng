// The transmission page in the browser: every gear button, the sums of the basics chapter, and the 3D pictures.
const { openBrowser, chaptersOf } = require("../browser");
const PICKERS = { manual: "manual", sequential: "sequential", automatic: "automatic", amt: "amt", dct: "dual-clutch", cvt: "cvt" }; // rig: chapter

// Presses every gear button and waits for the change to end
const pickAll = async (rig) => {
  const found = [], stage = document.querySelector(`[data-rig="${rig}"]`), { S, player, rig: box } = transmissionStages[rig].peek();
  const sleep = (ms) => new Promise((done) => setTimeout(done, ms));
  stage.dataset.pace = 8;
  const ends = async (what, gear) => {
    for (let i = 0; i < 200; i++) {
      await sleep(50);
      if (!player.busy && S.gear === S.aim) {
        if (gear && S.gear !== gear) return found.push(`${what} ended in ${S.gear}`);
        const said = parseFloat(stage.querySelector("[data-out=ratio]").textContent), real = /^[NP]$/.test(S.gear) || rig === "cvt" ? NaN : Math.abs(box.ratioOf(S.gear));
        if (real && Math.abs(said - real) > 0.006) found.push(`${what}: the page says ${said}, the teeth say ${real.toFixed(3)}`);
        return;
      }
    }
    found.push(`${what} never ends`);
  };
  const buttons = [...stage.querySelectorAll("[data-pick]")];
  for (const button of buttons) { button.click(); await ends("gear " + button.dataset.pick, rig === "automatic" && button.dataset.pick === "D" ? "1" : button.dataset.pick); } // D pulls away in 1st
  if (!buttons.length) for (const way of [1, 1, 1, 1, 1, -1, -1, -1, -1, -1, -1]) { stage.querySelector(`[data-shift="${way}"]`).click(); await ends("shift " + way); }
  return found;
};

const withPage = (task) => async (fail) => {
  const page = await openBrowser();
  try { await task(page, fail); page.errors.forEach((text) => fail("error: " + text)); } finally { await page.close(); }
};

module.exports = {
  ...Object.fromEntries(Object.entries(PICKERS).map(([rig, chapter]) => [`transmission gears ${rig}`, withPage(async (page, fail) => {
    await page.go("transmission.html#" + chapter);
    await page.run((name) => document.querySelector(`[data-rig="${name}"] canvas`).scrollIntoView({ block: "center", behavior: "instant" }), rig);
    for (let i = 0; i < 100 && !await page.run((name) => !!transmissionStages[name].peek().player, rig); i++) await page.wait(100); // built when it comes into view, which takes longer on a busy computer
    await page.wait(300);
    (await page.run(pickAll, rig)).forEach(fail);
  })])),
  "transmission basics": withPage(async (page, fail) => {
    await page.go("transmission.html");
    const sums = (teeth) => {
      const slider = document.querySelector("#basics [data-set=teeth]");
      slider.value = teeth;
      slider.dispatchEvent(new Event("input"));
      return Object.fromEntries([...document.querySelectorAll("#basics [data-out]")].map((el) => [el.dataset.out, parseFloat(el.textContent)]));
    };
    for (const teeth of [16, 24, 48, 60]) {
      const { force2, way2, work2, turn2, speed2 } = await page.run(sums, teeth), near = (a, b) => Math.abs(a - b) < b * 0.03; // the page rounds them
      if (!near(force2 * way2, 100) || work2 !== 100) fail(`${teeth} teeth: the work is not the same on both sides`);
      if (!near(turn2 * speed2, 20 * 60)) fail(`${teeth} teeth: turning force × speed is not the same on both sides`);
    }
    if (await page.run(() => document.querySelectorAll("#basics canvas").length)) fail("the basics chapter should be a flat drawing");
  }),
  // Browsers allow only a few 3D pictures at once, so closed chapters give theirs back
  "transmission chapters": withPage(async (page, fail) => {
    await page.go("transmission.html");
    const show = async (id) => {
      await page.run((name) => document.querySelector(`.chapters a[href="#${name}"]`).click(), id);
      await page.wait(700);
      if (await page.run(() => document.querySelector(".chapter:not([hidden])").id) !== id) fail(`${id} does not open`);
    };
    const chapters = chaptersOf("transmission.html");
    for (const id of [...chapters, "manual"]) await show(id);
    await page.run(() => document.querySelector('[data-rig="manual"] canvas').scrollIntoView({ block: "center", behavior: "instant" }));
    await page.wait(900);
    if (await page.run(() => document.querySelector('[data-rig="manual"] canvas').getContext("webgl").isContextLost())) fail("the manual stays empty when its chapter is opened again");
    const busy = await page.run(() => [...document.querySelectorAll(".chapter[hidden] canvas")].filter((c) => c.width > 300 && !c.getContext("webgl")?.isContextLost()).length);
    if (busy) fail(`${busy} closed 3D pictures were not given back`);
  }),
};
