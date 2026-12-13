// Checks for the mmdc --watch mod (mermaid-cli #930).
//   node watch.mjs proof      : `mmdc --watch` keeps running and re-renders on every save
//   node watch.mjs concise    : a render error while watching is shown without stack frames
//   node watch.mjs unchanged  : without --watch, outputs and exit codes equal stock (live stock tree + recorded baseline)
//   node watch.mjs record <f> : write the stock baseline (run on the untouched app)
// Runs from the app root, offline, only Node built-ins. Every process it starts is stopped in the end.
import { spawn, execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";

const APP = process.cwd();
const HERE = path.dirname(new URL(import.meta.url).pathname);
const mode = process.argv[2];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const started = new Set();
let failed = false;

const work = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), "mmdc-watch-"));
const childTmp = path.join(work, "tmp");
fs.mkdirSync(childTmp);

// ModJolt's browser for isolated checks accepts only a short list of switches, and puppeteer's default
// switches are not all on it, so every mmdc run here gets a puppeteer config (-p, an mmdc option) that
// replaces them with allowed ones. Stock and mod get the same config.
const PCFG = path.join(work, "puppeteer.json");
fs.writeFileSync(
  PCFG,
  JSON.stringify({
    ignoreDefaultArgs: true,
    args: ["--headless=new", "--no-sandbox", "--disable-gpu", "--disable-crash-reporter", "--disable-breakpad", "--hide-scrollbars", "--mute-audio", "--disable-background-networking", "--disable-component-update", "--disable-default-apps", "--disable-sync", "--no-first-run", "--no-default-browser-check"],
  }),
);
const P = ["-p", PCFG];

function fail(msg) {
  failed = true;
  throw new Error(msg);
}

/** Text a reader sees in an SVG: styles dropped, tags removed, entities decoded. */
function svgText(svg) {
  return svg
    .replace(/<style[\s\S]*?<\/style>/g, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();
}
const words = (file) => {
  try {
    return new Set(svgText(fs.readFileSync(file, "utf8")).split(" "));
  } catch {
    return new Set();
  }
};

function start(cli, args, cwd) {
  const child = spawn(process.execPath, [cli, ...args], {
    cwd,
    detached: true,
    env: { ...process.env, TMPDIR: childTmp + "/", FORCE_COLOR: "0" },
    stdio: ["ignore", "pipe", "pipe"],
  });
  const st = { child, out: "", err: "", exit: null };
  child.stdout.on("data", (d) => (st.out += d));
  child.stderr.on("data", (d) => (st.err += d));
  child.on("exit", (code, signal) => (st.exit = { code, signal }));
  started.add(child);
  return st;
}

async function waitFor(what, fn, st, ms = 60000) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    if (await fn()) return;
    if (st && st.exit) {
      fail(
        `${what}: mmdc exited (code ${st.exit.code}, signal ${st.exit.signal}) instead of watching.\n` +
          `stderr: ${st.err.trim().split("\n").slice(0, 6).join("\n")}`,
      );
    }
    await sleep(100);
  }
  fail(`${what}: not seen within ${ms / 1000}s.\nstdout: ${st?.out.trim()}\nstderr: ${st?.err.trim()}`);
}

function hasWords(file, want, gone = []) {
  const w = words(file);
  return want.every((x) => w.has(x)) && gone.every((x) => !w.has(x));
}

/**
 * Browser processes we caused that are still alive. Uses `ps` when allowed; inside a sandbox that forbids it,
 * falls back to Chrome's profile lock: every browser mmdc starts keeps a profile in our TMPDIR with a
 * SingletonLock link "<host>-<pid>" while it runs.
 */
function leftovers() {
  try {
    const ps = execFileSync("ps", ["-ax", "-o", "pid=,command="], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
    return ps
      .split("\n")
      .filter((l) => l.includes(work) && !l.includes("watch.mjs"))
      .map((l) => parseInt(l.trim(), 10))
      .filter((p) => p && p !== process.pid);
  } catch {
    const pids = [];
    const walk = (d, depth) => {
      let entries = [];
      try {
        entries = fs.readdirSync(d, { withFileTypes: true });
      } catch {
        return;
      }
      for (const e of entries) {
        const p = path.join(d, e.name);
        if (e.name === "SingletonLock") {
          try {
            const pid = parseInt(fs.readlinkSync(p).split("-").pop(), 10);
            try {
              process.kill(pid, 0);
              pids.push(pid);
            } catch (e) {
              // EPERM: the process exists but belongs to another sandbox; it is still alive
              if (e?.code === "EPERM") pids.push(pid);
            }
          } catch {}
        } else if (e.isDirectory() && depth < 3) walk(p, depth + 1);
      }
    };
    walk(childTmp, 0);
    return pids;
  }
}

async function cleanup() {
  for (const c of started) {
    if (c.exitCode === null && c.signalCode === null) {
      try {
        process.kill(-c.pid, "SIGKILL");
      } catch {}
    }
  }
  await sleep(300);
  for (const pid of leftovers()) {
    try {
      process.kill(pid, "SIGKILL");
    } catch {}
  }
  fs.rmSync(work, { recursive: true, force: true });
}

const flow = (a, b) => `flowchart LR\n  ${a} --> ${b}\n`;

async function proof() {
  const cli = path.join(APP, "src", "cli.js");
  const dir = path.join(work, "proj");
  fs.mkdirSync(dir);
  const input = path.join(dir, "diagram.mmd");
  const out = path.join(dir, "diagram.svg");
  fs.writeFileSync(input, flow("Alpha", "Beta"));

  // 1. Without -i there is nothing to watch: refused with exit 1 (no hang on stdin).
  {
    const st = start(cli, ["--watch", "-o", path.join(dir, "x.svg"), ...P], dir);
    await waitFor("--watch without -i exits", () => st.exit !== null, null, 30000);
    if (st.exit.code !== 1) fail(`--watch without -i: exit code ${st.exit.code}, expected 1`);
    if (!/watch/i.test(st.err)) fail(`--watch without -i: stderr does not explain why: ${st.err.trim()}`);
  }

  const st = start(cli, ["-i", input, "-o", out, "--watch", ...P], dir);
  await waitFor("first render (Alpha, Beta)", () => hasWords(out, ["Alpha", "Beta"]), st);
  await sleep(800);
  if (st.exit) await waitFor("still running after the first render", () => false, st, 100);

  // 2. In-place save.
  fs.writeFileSync(input, flow("Gamma", "Delta"));
  await waitFor("re-render after edit 1 (Gamma, Delta)", () => hasWords(out, ["Gamma", "Delta"], ["Alpha", "Beta"]), st, 30000);

  // 3. Save by replacing the file (vim, many editors): write a temp file, rename over.
  await sleep(300);
  fs.writeFileSync(input + ".tmp", flow("Epsilon", "Zeta"));
  fs.renameSync(input + ".tmp", input);
  await waitFor("re-render after edit 2, a replace-save (Epsilon, Zeta)", () => hasWords(out, ["Epsilon", "Zeta"], ["Gamma", "Delta"]), st, 30000);

  // 4. A burst of 5 saves 30 ms apart is debounced: at most 2 renders, the last content wins.
  await sleep(500);
  const mtimes = new Set();
  let polling = true;
  const poll = (async () => {
    while (polling) {
      try {
        mtimes.add(fs.statSync(out).mtimeMs);
      } catch {}
      await sleep(15);
    }
  })();
  const before = fs.statSync(out).mtimeMs;
  for (const [i, w] of ["One", "Two", "Three", "Four", "Theta"].entries()) {
    fs.writeFileSync(input, flow(w, "Iota"));
    if (i < 4) await sleep(30);
  }
  await waitFor("re-render after a burst of saves (Theta, Iota)", () => hasWords(out, ["Theta", "Iota"], ["Epsilon"]), st, 30000);
  await sleep(2500);
  polling = false;
  await poll;
  mtimes.delete(before);
  if (!hasWords(out, ["Theta", "Iota"])) fail(`after the burst the output is not the last save: ${svgText(fs.readFileSync(out, "utf8")).slice(0, 200)}`);
  if (mtimes.size > 2) fail(`a burst of 5 saves caused ${mtimes.size} renders, expected at most 2 (debounce)`);

  // 5. A syntax error is reported, the old output stays, mmdc keeps running.
  const errBefore = st.err.length;
  const outBefore = fs.readFileSync(out, "utf8");
  fs.writeFileSync(input, "flowchart LR\n  Theta -->\n");
  await waitFor("syntax error reported on stderr", () => /Parse error/.test(st.err.slice(errBefore)), st, 30000);
  await sleep(2000);
  if (st.exit) await waitFor("still running after a syntax error", () => false, st, 100);
  if (fs.readFileSync(out, "utf8") !== outBefore) fail("the output file changed after a failed render");

  // 6. Recovers on the fix.
  fs.writeFileSync(input, flow("Kappa", "Lambda"));
  await waitFor("re-render after the fix (Kappa, Lambda)", () => hasWords(out, ["Kappa", "Lambda"], ["Theta"]), st, 30000);

  // 7. Ctrl-C (SIGINT) stops it, and the browser it started.
  process.kill(st.child.pid, "SIGINT");
  await waitFor("exit after Ctrl-C", () => st.exit !== null, null, 15000);
  if (!(st.exit.code === 130 || st.exit.signal === "SIGINT")) fail(`after Ctrl-C: exit ${JSON.stringify(st.exit)}, expected 130`);
  await sleep(1000);
  const left = leftovers();
  if (left.length) fail(`after Ctrl-C ${left.length} browser process(es) are still running`);

  // 8. Short form -w, PNG output.
  const png = path.join(dir, "diagram.png");
  const st2 = start(cli, ["-w", "-i", input, "-o", png, ...P], dir);
  await waitFor("-w: first PNG", () => fs.existsSync(png) && fs.statSync(png).size > 100, st2);
  await sleep(800);
  const m0 = fs.statSync(png).mtimeMs;
  const b0 = fs.readFileSync(png);
  fs.writeFileSync(input, flow("Mu", "Nu"));
  await waitFor("-w: PNG re-rendered", () => {
    const s = fs.statSync(png);
    return s.mtimeMs !== m0 && s.size > 100 && !fs.readFileSync(png).equals(b0);
  }, st2, 30000);
  if (!fs.readFileSync(png).subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) fail("-w: output is not a PNG");
  process.kill(st2.child.pid, "SIGINT");
  await waitFor("-w: exit after Ctrl-C", () => st2.exit !== null, null, 15000);

  console.log("watch proof: first render, in-place save, replace-save, debounced burst, syntax error kept running, fix recovered, Ctrl-C exit 130, -w with PNG: all ok");
}

// A render error in watch mode reads like a message, not a stack trace: the parse error itself, without
// stack frames or the paths of the installed files (the same error is printed on every bad save).
async function conciseError() {
  const cli = path.join(APP, "src", "cli.js");
  const dir = path.join(work, "proj");
  fs.mkdirSync(dir);
  const input = path.join(dir, "diagram.mmd");
  fs.writeFileSync(input, "flowchart LR\n  Alpha -->\n");
  const st = start(cli, ["-i", input, "-o", path.join(dir, "diagram.svg"), "--watch", ...P], dir);
  await waitFor("syntax error reported on stderr", () => /Parse error on line/.test(st.err) && /Expecting/.test(st.err), st);
  await sleep(1000);
  const lines = st.err.split("\n").filter((l) => l.trim());
  const frames = lines.filter((l) => /^\s*at\s/.test(l) || /\((https?|file):\/\/[^)]*\)$/.test(l) || l.includes(APP));
  if (frames.length) fail(`the watch-mode error shows ${frames.length} stack frame line(s), e.g.: ${frames[0].slice(0, 160)}`);
  if (!lines.some((l) => /^-+\^$/.test(l.trim()))) fail(`the error lost the pointer to the mistake: ${st.err.trim()}`);
  process.kill(st.child.pid, "SIGINT");
  await waitFor("exit after Ctrl-C", () => st.exit !== null, null, 15000);
  console.log(`concise error: ${lines.length} lines, the parse error with its pointer, no stack frames`);
}

// ---------- guard: without --watch nothing changes ----------

const hash = (b) => crypto.createHash("sha256").update(b).digest("hex").slice(0, 16);
function normalise(file, buf) {
  if (file.endsWith(".pdf")) {
    // Chrome stamps the time and its own version into every PDF.
    let s = buf.toString("latin1");
    s = s.replace(/\/(CreationDate|ModDate) \(D:[^)]*\)/g, "/$1 (D:0)");
    return Buffer.from(s, "latin1");
  }
  return buf;
}
function cleanText(s, dir) {
  return s
    .split(dir).join("<DIR>")
    .split(APP).join("<APP>")
    .split(PCFG).join("<PCFG>")
    .split("\n")
    // stack frames carry install paths and line numbers; keep the messages
    .filter((l) => !/^\s+at /.test(l) && !/\(https?:\/\/[^)]*\)$/.test(l) && !/\(file:\/\/[^)]*\)$/.test(l))
    .join("\n")
    .trim();
}

const CASES = [
  { name: "svg", args: (d) => ["-i", `${d}/flow.mmd`, "-o", `${d}/out.svg`] },
  { name: "png", args: (d) => ["-i", `${d}/flow.mmd`, "-o", `${d}/out.png`] },
  { name: "pdf", args: (d) => ["-i", `${d}/flow.mmd`, "-o", `${d}/out.pdf`] },
  { name: "default-output", args: (d) => ["-i", `${d}/flow.mmd`] },
  { name: "svg-config-bg-quiet", args: (d) => ["-q", "-i", `${d}/flow.mmd`, "-o", `${d}/out.svg`, "-c", `${d}/config.json`, "-b", "lightgray", "-t", "dark"] },
  { name: "markdown", args: (d) => ["-i", `${d}/doc.md`, "-o", `${d}/out.md`] },
  { name: "stdin-to-stdout", args: () => ["-i", "-", "-o", "-", "-e", "svg"], stdin: "flow.mmd" },
  { name: "syntax-error", args: (d) => ["-i", `${d}/bad.mmd`, "-o", `${d}/bad.svg`] },
  { name: "missing-input", args: (d) => ["-i", `${d}/nope.mmd`, "-o", `${d}/out.svg`] },
  { name: "bad-output-ext", args: (d) => ["-i", `${d}/flow.mmd`, "-o", `${d}/out.gif`] },
  { name: "version", args: () => ["--version"] },
];

function fixtures(d) {
  fs.mkdirSync(d, { recursive: true });
  fs.writeFileSync(`${d}/flow.mmd`, "flowchart TD\n  Start[Order received] --> Check{In stock?}\n  Check -->|yes| Ship[Ship it]\n  Check -->|no| Wait[Back-order]\n");
  fs.writeFileSync(`${d}/bad.mmd`, "flowchart LR\n  Alpha -->\n");
  fs.writeFileSync(`${d}/config.json`, JSON.stringify({ deterministicIds: true }));
  fs.writeFileSync(
    `${d}/doc.md`,
    "# Demo\n\n```mermaid\nsequenceDiagram\n  Alice->>Bob: Hello\n  Bob-->>Alice: Hi\n```\n\nText.\n\n```mermaid\npie title Pets\n  \"Dogs\" : 3\n  \"Cats\" : 2\n```\n",
  );
}

async function runCase(cli, c, d) {
  fixtures(d);
  const before = new Set(fs.readdirSync(d));
  const st = start(cli, c.name === "version" ? c.args(d) : [...c.args(d), ...P], d);
  await waitFor(`${c.name} finishes`, () => st.exit !== null, null, 120000);
  const files = {};
  for (const f of fs.readdirSync(d).sort()) {
    if (before.has(f)) continue;
    files[f] = hash(normalise(f, fs.readFileSync(path.join(d, f))));
  }
  // Markdown charts render in parallel, so their log lines come in any order.
  const stdout = cleanText(st.out, d).split("\n").sort().join("\n");
  return { exit: st.exit.code, stdout, stderr: cleanText(st.err, d), files };
}

async function runAll(cli, tag) {
  const res = {};
  for (const c of CASES) {
    const d = path.join(work, tag, c.name);
    if (c.stdin) {
      fixtures(d);
      const child = spawn(process.execPath, [cli, ...c.args(d), ...P], {
        cwd: d,
        detached: true,
        env: { ...process.env, TMPDIR: childTmp + "/", FORCE_COLOR: "0" },
        stdio: ["pipe", "pipe", "pipe"],
      });
      started.add(child);
      const st = { out: Buffer.alloc(0), err: "", exit: null };
      child.stdout.on("data", (b) => (st.out = Buffer.concat([st.out, b])));
      child.stderr.on("data", (b) => (st.err += b));
      child.on("exit", (code) => (st.exit = { code }));
      child.stdin.end(fs.readFileSync(`${d}/${c.stdin}`));
      await waitFor(`${c.name} finishes`, () => st.exit !== null, null, 120000);
      res[c.name] = { exit: st.exit.code, stdout: hash(st.out), stderr: cleanText(st.err, d), files: {} };
    } else {
      res[c.name] = await runCase(cli, c, d);
    }
  }
  return res;
}

function stockTree() {
  const apex = JSON.parse(fs.readFileSync(path.join(APP, ".apex", "apex.json"), "utf8"));
  const sha = apex?.base?.sha;
  if (!/^[0-9a-f]{40}$/.test(sha || "")) fail("cannot find the base commit in .apex/apex.json");
  const s = path.join(work, "stock");
  fs.mkdirSync(s);
  const tar = execFileSync("git", ["-C", APP, "archive", sha, "src", "package.json"], { maxBuffer: 64 << 20 });
  execFileSync("tar", ["-x", "-C", s], { input: tar });
  fs.symlinkSync(path.join(APP, "node_modules"), path.join(s, "node_modules"));
  fs.symlinkSync(path.join(APP, "dist"), path.join(s, "dist"));
  return { dir: s, sha };
}

function diff(a, b, label) {
  const out = [];
  for (const k of Object.keys({ ...a, ...b })) {
    if (JSON.stringify(a[k]) !== JSON.stringify(b[k])) out.push(`${label} ${k}:\n  stock: ${JSON.stringify(a[k])}\n  now:   ${JSON.stringify(b[k])}`);
  }
  return out;
}

async function unchanged() {
  const { dir } = stockTree();
  const stock = await runAll(path.join(dir, "src", "cli.js"), "s");
  const mod = await runAll(path.join(APP, "src", "cli.js"), "m");
  const problems = diff(stock, mod, "case");
  // The recorded baseline (stock 12.2.0, recorded twice, identical). Exit codes, messages and the files written
  // must always match it; the bytes of rendered files only when this machine's browser renders stock
  // byte-identically to the recording (another Chrome version may lay text out differently).
  const rec = JSON.parse(fs.readFileSync(path.join(HERE, "stock-outputs.json"), "utf8"));
  const shape = (cases) =>
    Object.fromEntries(Object.entries(cases).map(([k, v]) => [k, { ...v, stdout: k === "stdin-to-stdout" ? "<bytes>" : v.stdout, files: Object.keys(v.files) }]));
  problems.push(...diff(shape(rec.cases), shape(stock), "recorded-vs-stock"));
  problems.push(...diff(shape(rec.cases), shape(mod), "recorded"));
  const sameBytes = JSON.stringify(rec.cases) === JSON.stringify(stock);
  if (sameBytes) problems.push(...diff(rec.cases, mod, "recorded bytes"));
  const recNote = sameBytes
    ? "and the recorded baseline byte for byte"
    : "and the recorded baseline in exit codes, messages and files written (this browser renders stock bytes differently from the recording)";
  if (problems.length) fail(`without --watch the output differs from stock:\n${problems.join("\n")}`);
  console.log(`unchanged: ${CASES.length} cases equal live stock (exit codes, stdout, stderr messages, output file bytes) ${recNote}`);
}

async function record(file) {
  const { dir } = stockTree();
  const cases = await runAll(path.join(dir, "src", "cli.js"), "r");
  fs.writeFileSync(file, JSON.stringify({ app: "mermaid-cli 12.2.0", node: process.version, cases }, null, 2) + "\n");
  console.log(`recorded ${Object.keys(cases).length} cases to ${path.basename(file)}`);
}

try {
  if (mode === "proof") await proof();
  else if (mode === "concise") await conciseError();
  else if (mode === "unchanged") await unchanged();
  else if (mode === "record") await record(path.resolve(process.argv[3]));
  else fail("usage: watch.mjs proof|concise|unchanged|record <file>");
} catch (e) {
  failed = true;
  console.error(String(e?.message || e));
} finally {
  await cleanup();
}
process.exit(failed ? 1 : 0);
