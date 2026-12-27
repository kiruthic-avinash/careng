// Runs the checks: node tests/run.js            all of them
//                  node tests/run.js layout     only those whose name contains "layout"
//                  node tests/run.js flywheel   everything about one page
// Each check runs in a process of its own, several at a time. The files in tests/checks say what they look at.
const { spawn } = require("child_process"), fs = require("fs"), os = require("os"), path = require("path");
const AT_ONCE = Math.max(2, Math.min(8, Math.floor(os.cpus().length / 2))); // half the processor, so the timing stays honest
const LONGEST = 240000; // milliseconds

// Every file returns { "name of the check": async (fail) => { ... fail("what is wrong") ... } }
const checks = Object.assign({}, ...fs.readdirSync(path.join(__dirname, "checks")).map((f) => require("./checks/" + f)));

const one = async (name) => {
  const problems = [];
  try { await checks[name]((text) => problems.push(text)); } catch (error) { problems.push("stopped: " + error.stack); }
  process.stdout.write([...new Set(problems)].join("\n"), () => process.exit(problems.length ? 1 : 0));
};

const all = async (words) => {
  const names = Object.keys(checks).filter((name) => !words.length || words.some((word) => name.includes(word)));
  if (!names.length) { console.log("No check has that in its name. There are:\n" + Object.keys(checks).join("\n")); process.exit(1); }
  // The longest ones first, so that none is left running alone at the end
  const long = (name) => /transmission|forced|extra|primary|clicks|dct/.test(name);
  const queue = [...names.filter(long), ...names.filter((name) => !long(name))], started = Date.now();
  let failed = 0;
  const work = async () => {
    for (let name; (name = queue.shift());) {
      const child = spawn(process.execPath, [__filename, "--one", name], { stdio: ["ignore", "pipe", "pipe"] });
      const began = Date.now();
      let says = "";
      for (const stream of [child.stdout, child.stderr]) stream.on("data", (text) => { says += text; });
      const timer = setTimeout(() => { says += "\ntook too long"; child.kill(); }, LONGEST);
      const code = await new Promise((done) => child.on("close", done));
      clearTimeout(timer);
      if (code !== 0) failed++;
      console.log(`${code === 0 ? "ok    " : "WRONG "} ${name} (${Math.round((Date.now() - began) / 1000)} s)${code === 0 ? "" : "\n         " + says.trim().split("\n").slice(0, 20).join("\n         ")}`);
    }
  };
  await Promise.all(Array.from({ length: AT_ONCE }, work));
  console.log(`\n${names.length - failed} of ${names.length} checks passed in ${Math.round((Date.now() - started) / 1000)} s`);
  process.exit(failed ? 1 : 0);
};

if (process.argv[2] === "--one") one(process.argv[3]); else all(process.argv.slice(2));
