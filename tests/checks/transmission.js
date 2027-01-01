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
  // The 6-speed: a picked gear goes in at once and shows its last step, and nothing goes on by itself. The steps only change
  // what is explained. The circles say which clutches and brakes are engaged.
  ...Object.fromEntries(Object.entries({ picks: [], "steps 3 to 5": ["3", "R", "P", "5"], "steps 6 to 2": ["6", "N", "4", "1", "2"] }).map(([part, byHand]) => [`transmission manual automatic ${part}`, withPage(async (page, fail) => {
    await page.go("transmission.html#automatic");
    await page.run(() => document.querySelector("[data-rig=automatic] canvas").scrollIntoView({ block: "center", behavior: "instant" }));
    for (let i = 0; i < 100 && !await page.run(() => !!transmissionStages.automatic.peek().player); i++) await page.wait(100);
    await page.wait(300);
    (await page.run(async (byHand) => {
      const ON = { 1: "15", 2: "14", 3: "13", 4: "12", 5: "23", 6: "24", R: "35", N: "5", P: "5" };
      const found = [], stage = document.querySelector("[data-rig=automatic]"), { S, player, rig } = transmissionStages.automatic.peek(), sleep = (ms) => new Promise((done) => setTimeout(done, ms));
      const until = async (true_, ms) => { const from = performance.now(); while (!true_()) { if (performance.now() - from > ms) return false; await sleep(20); } return true; };
      const shown = () => [...stage.querySelectorAll(".flow-page.is-now .flow-title")].map((el) => el.textContent), buttons = () => [...stage.querySelectorAll("[data-steps] button")];
      const at = () => buttons().findIndex((b) => b.getAttribute("aria-current") === "step"), pick = (gear) => stage.querySelector(`[data-pick="${gear}"]`).click();
      const lamps = () => [...stage.querySelectorAll("[data-lamp]")].filter((el) => el.querySelector("small").textContent === "engaged" && el.matches(".is-on")).map((el) => el.dataset.lamp).join("");
      const said = (gear) => buttons().map((b) => b.textContent).join() === rig.explain(gear).map((s) => s.title + s.text).join();
      if (stage.querySelector("[data-tour], [data-resume]")) found.push("has a button to go on by itself");
      if (at() !== buttons().length - 1 || !said("1")) found.push("doesn't start at the last step of 1st gear");
      if (!byHand.length) for (const [gear, pause] of [["2", 0], ["3", 300], ["4", 1500], ["5", 300], ["6", 2500], ["4", 100], ["R", 1500], ["1", 300], ["P", 1000], ["3", 500], ["N", 300], ["5", 300], ["2", 0]]) {
        await sleep(pause);
        pick(gear);
        if (!said(gear) || at() !== buttons().length - 1) found.push(`gear ${gear}: doesn't show its last step at once`);
        if (!await until(() => shown().every((text) => text.includes(rig.names[gear]) || ("PN".includes(gear) && text === "No way through")), 250)) found.push(`gear ${gear}: the explanation still shows ${shown().join(" and ")}`);
      }
      for (const gear of byHand) {
        pick(gear);
        if (!await until(() => !player.busy && S.gear === gear, 4000)) { found.push(`gear ${gear}: takes too long`); continue; }
        await sleep(60);
        if (lamps() !== ON[gear]) found.push(`gear ${gear}: the circles say ${lamps()} instead of ${ON[gear]}`);
        for (const n of buttons().keys()) {
          buttons()[n].click();
          await sleep(60);
          if (at() !== n || S.gear !== gear || player.busy) found.push(`gear ${gear}: step ${n + 1} doesn't stay, or moves something`);
          const pale = stage.querySelectorAll("[data-ways] .flow-page.is-now li.is-dim").length, rows = stage.querySelectorAll("[data-ways] .flow-page.is-now li").length;
          if (pale !== (n < buttons().length - 1 ? rows - 1 : 0)) found.push(`gear ${gear}, step ${n + 1}: ${pale} of ${rows} ways are pale`);
        }
        buttons()[0].click();
        await sleep(500);
        if (at() !== 0 || S.aim !== gear) found.push(`gear ${gear}: goes on by itself`);
      }
      return found;
    }, byHand)).forEach(fail);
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
      const { force2, way2, work2, turn2, speed2, times } = await page.run(sums, teeth), near = (a, b) => Math.abs(a - b) < b * 0.03; // the page rounds them
      if (!near(times, teeth / 24)) fail(`${teeth} teeth: the gear ratio says ${times}`);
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
