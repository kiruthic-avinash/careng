// Takes pictures, because most mistakes on this site are visible ones that raise no error.
// node tests/look.js <page.html#chapter> <folder> [width] [selector] [code to run in the page first]
//   node tests/look.js "transmission.html#manual" C:/temp/pictures 1440 "[data-rig=manual]"
//   node tests/look.js flywheel.html C:/temp/pictures 375
// Without a selector you get one picture of every .stage in the chapter. Keep the pictures outside the project.
const fs = require("fs"), path = require("path"), { openBrowser } = require("./browser");
const [address, folder, width = 1440, selector, code] = process.argv.slice(2);
if (!folder) { console.log("node tests/look.js <page.html#chapter> <folder> [width] [selector] [code]"); process.exit(1); }

(async () => {
  fs.mkdirSync(folder, { recursive: true });
  const page = await openBrowser({ width: Number(width), height: 1000 });
  try {
    await page.go(address, 1200);
    const count = await page.run((s) => {
      const found = s ? [document.querySelector(s)] : [...document.querySelectorAll(".chapter:not([hidden]) .stage")];
      found.forEach((el, i) => { el.dataset.picture = i; });
      return found.length;
    }, selector);
    await page.run(() => document.querySelectorAll(".chapters, .jump").forEach((bar) => { bar.style.position = "static"; })); // they would cover part of the picture
    const name = address.replace(/\.html/, "").replace(/[^\w-]+/g, "-");
    for (let i = 0; i < Math.max(1, count); i++) {
      const one = count ? `[data-picture="${i}"]` : undefined;
      if (one) await page.run((s) => document.querySelector(s).scrollIntoView({ block: "center", behavior: "instant" }), one);
      if (code) await page.run(`() => { ${code} }`);
      await page.wait(1500); // 3D models are built when they come into view
      const file = path.join(folder, `${name}-${width}-${i}.png`);
      await page.shot(file, one);
      console.log(file);
    }
    if (page.errors.length) console.log("Errors:\n" + page.errors.join("\n"));
  } finally { await page.close(); }
})();
