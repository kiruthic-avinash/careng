// Opens a hidden Chrome and drives it over the DevTools protocol. Needs Node 22 or newer and Chrome, nothing else.
// Pages are opened from disk, the way a double-click would. Set CHROME to the program if it isn't found.
const { spawn } = require("child_process"), fs = require("fs"), os = require("os"), path = require("path"), { pathToFileURL } = require("url");

const ROOT = path.join(__dirname, "..");
const PLACES = [
  process.env.CHROME,
  ...[process.env.PROGRAMFILES, process.env["PROGRAMFILES(X86)"], process.env.LOCALAPPDATA].filter(Boolean).map((dir) => path.join(dir, "Google/Chrome/Application/chrome.exe")),
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/usr/bin/google-chrome", "/usr/bin/google-chrome-stable", "/usr/bin/chromium", "/usr/bin/chromium-browser",
];
// Hidden Chrome on Linux has no WebGL unless you ask for the graphics card. Without a card it draws in software, which is slow.
const DRAWING = process.platform === "linux" ? ["--use-angle=gl-egl", "--ignore-gpu-blocklist", "--enable-unsafe-swiftshader"] : [];
const wait = (ms) => new Promise((done) => setTimeout(done, ms));

const openBrowser = async ({ width = 1440, height = 900, calm = false } = {}) => {
  const program = PLACES.find((place) => place && fs.existsSync(place));
  if (!program) throw Error("Chrome was not found. Set CHROME to the full path of the program.");
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), "careng-test-"));
  // An extension that opens a welcome tab would push the page into the background, where Chrome all but stops it
  // Port 0 lets Chrome pick a free one, which it writes into its profile
  const chrome = spawn(program, ["--headless=new", "--remote-debugging-port=0", "--no-first-run", "--disable-extensions", ...DRAWING, `--user-data-dir=${profile}`, "about:blank"], { stdio: "ignore" });
  const note = path.join(profile, "DevToolsActivePort");
  let target;
  for (let i = 0; i < 80 && !target; i++) {
    await wait(250);
    try {
      const port = fs.readFileSync(note, "utf8").split("\n")[0];
      target = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((t) => t.type === "page");
    } catch { /* not ready yet */ }
  }
  if (!target) { chrome.kill(); throw Error("Chrome did not start"); }

  const socket = new WebSocket(target.webSocketDebuggerUrl), waiting = new Map(), errors = [];
  await new Promise((done) => { socket.onopen = done; });
  let count = 0, loaded = () => {};
  socket.onmessage = ({ data }) => {
    const { id, method, params, result, error } = JSON.parse(data);
    if (id) { waiting.get(id)(result ?? { error }); waiting.delete(id); }
    if (method === "Page.loadEventFired") loaded();
    if (method === "Runtime.exceptionThrown") errors.push(params.exceptionDetails.exception?.description ?? params.exceptionDetails.text);
    if (method === "Log.entryAdded" && params.entry.level === "error") errors.push(`${params.entry.text} ${params.entry.url ?? ""}`);
  };
  const send = (method, params = {}) => new Promise((done) => { waiting.set(++count, done); socket.send(JSON.stringify({ id: count, method, params })); });
  await Promise.all(["Page", "Runtime", "Log"].map((domain) => send(domain + ".enable")));
  if (calm) await send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "reduce" }] });

  const page = {
    errors, wait,
    size: (w, h) => send("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: 1, mobile: false }),
    // Always a fresh load, also when only the #chapter differs
    async go(address, settle = 600) {
      for (const url of ["about:blank", pathToFileURL(ROOT).href + "/" + address]) {
        const ready = new Promise((done) => { loaded = done; });
        await send("Page.navigate", { url });
        await ready;
      }
      await wait(settle);
    },
    // Runs a function inside the page and returns what it returns
    async run(task, ...args) {
      const { result, exceptionDetails } = await send("Runtime.evaluate", { expression: `(${task})(...${JSON.stringify(args)})`, returnByValue: true, awaitPromise: true });
      if (exceptionDetails) throw Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
      return result.value;
    },
    async click(x, y) {
      for (const type of ["mouseMoved", "mousePressed", "mouseReleased"]) await send("Input.dispatchMouseEvent", { type, x, y, button: type === "mouseMoved" ? "none" : "left", clickCount: 1 });
    },
    // A picture of the first element that matches, or of the window
    async shot(file, selector) {
      const clip = selector && await page.run((s) => {
        const box = document.querySelector(s).getBoundingClientRect();
        return { x: box.x + scrollX, y: box.y + scrollY, width: box.width, height: box.height, scale: 1 };
      }, selector);
      const { data } = await send("Page.captureScreenshot", clip ? { captureBeyondViewport: true, clip } : {});
      fs.writeFileSync(file, Buffer.from(data, "base64"));
    },
    async close() {
      const ended = new Promise((done) => chrome.once("exit", done));
      send("Browser.close");
      await Promise.race([ended, wait(4000)]);
      chrome.kill();
      try { fs.rmSync(profile, { recursive: true, force: true, maxRetries: 8, retryDelay: 250 }); } catch { /* the system clears its temp folder */ }
    },
  };
  await page.size(width, height);
  return page;
};

// Every page of the site with the ids of its chapters
const read = (file) => fs.readFileSync(path.join(ROOT, file), "utf8");
const PAGES = fs.readdirSync(ROOT).filter((f) => f.endsWith(".html"));
const chaptersOf = (file) => {
  const ids = [...read(file).matchAll(/<section class="chapter[^>]*?\sid="([^"]+)"/g)].map((m) => m[1]);
  return ids.length ? ids : [""];
};

module.exports = { ROOT, PAGES, openBrowser, chaptersOf, read, wait };
