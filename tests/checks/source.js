// Reads the files without a browser: links, names, and the rules from CLAUDE.md that can be read off the code.
const fs = require("fs"), path = require("path"), { ROOT, PAGES, read } = require("../browser");
const SCRIPTS = fs.readdirSync(path.join(ROOT, "js")).map((f) => "js/" + f);
const all = (text, pattern) => [...text.matchAll(pattern)].map((m) => m[1]);

module.exports = {
  "source links": async (fail) => {
    for (const file of PAGES) {
      const html = read(file), ids = all(html, /\sid="([^"]+)"/g);
      for (const id of ids) if (ids.indexOf(id) !== ids.lastIndexOf(id)) fail(`${file}: id "${id}" is used twice`);
      for (const link of all(html, /\s(?:href|src)="([^"]+)"/g)) {
        const [target, hash] = link.split("#");
        if (/^[a-z]+:/.test(link)) { if (!html.includes(`<a href="${link}"`)) fail(`${file}: loads ${link} from the web`); continue; }
        if (target && !fs.existsSync(path.join(ROOT, target))) { fail(`${file}: ${link} does not exist`); continue; }
        // #engine-bay is a view of the car, made by js/model-viewer.js
        if (hash && link !== "index.html#engine-bay" && !(target ? read(target) : html).includes(` id="${hash}"`)) fail(`${file}: ${link} leads to nothing`);
      }
      if (file !== "index.html" && !/<a class="back" href="[^"]+">Back to /.test(html)) fail(`${file}: no "Back to ..." link`);
      if (/<script[^>]+type="module"/.test(html)) fail(`${file}: a module does not load from disk`);
    }
  },
  "source parts": async (fail) => {
    for (const file of ["js/engine-parts.js", "js/car-parts.js"]) for (const target of all(read(file).replace(/\/\/.*/g, ""), /page: "([^"]+)"/g)) {
      if (!PAGES.includes(target)) fail(`${file}: page ${target} does not exist`);
    }
  },
  "source rules": async (fail) => {
    const guide = read("CLAUDE.md");
    for (const file of PAGES) if (!guide.includes("| `" + file + "` |")) fail(`${file} is missing from the page map in CLAUDE.md`);
    for (const file of SCRIPTS) {
      if (!guide.includes("`" + file + "`") && !guide.includes("`" + file.slice(3, -3) + "`")) fail(`${file} is not mentioned in CLAUDE.md`);
      if (/\bfetch\(|^\s*import\s|^export\s/m.test(read(file))) fail(`${file}: fetch and modules do not work from disk`);
    }
    for (const file of [...PAGES, ...SCRIPTS, ...fs.readdirSync(path.join(ROOT, "css")).map((f) => "css/" + f)]) {
      if (/<(linear|radial)Gradient|(linear|radial|conic)-gradient\(/.test(read(file))) fail(`${file}: has a gradient`);
    }
  },
};
