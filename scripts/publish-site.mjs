import { readFile, mkdir, open, rm, copyFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { createRequire } from "node:module";
import { importWiki } from "./wiki-content.mjs";
import { run, makeCandidate, publishCandidate, publicPath, writeJson } from "./site-release.mjs";

const root = path.resolve(fileURLToPath(new URL("..", import.meta.url)));
const releaseRoot = path.join(root, "outputs/site-publish");
const repository = "rastan187/campaign-gazetteer";
const liveUrl = "https://rastan187.github.io/campaign-gazetteer/";
const args = process.argv.slice(2);
const check = args.includes("--check");
const snapshot = args.includes("--snapshot");
const includes = [];
let message = "Update campaign site";
for (let i = 0; i < args.length; i++) {
  if (["--check", "--snapshot"].includes(args[i])) continue;
  if (args[i] === "--include" && args[i + 1]) includes.push(publicPath(args[++i]));
  else if (args[i] === "--message" && args[i + 1]) message = args[++i];
  else throw new Error(`Unknown or incomplete option: ${args[i]}. Use --check, --snapshot, --include PATH, or --message TEXT.`);
}
const childEnv = { ...process.env, PATH: path.dirname(process.execPath) + path.delimiter + process.env.PATH };
async function command(program, arguments_, cwd = root, options = {}) { return run(program, arguments_, cwd, { env: childEnv, ...options }); }
async function jsonOr(file, fallback) { try { return JSON.parse(await readFile(file, "utf8")); } catch (error) { if (error.code === "ENOENT") return fallback; throw error; } }
const wait = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds));

async function acquireLock() {
  await mkdir(releaseRoot, { recursive: true });
  const file = path.join(releaseRoot, "publishing.lock");
  try {
    const handle = await open(file, "wx");
    await handle.writeFile(JSON.stringify({ pid: process.pid, started: new Date().toISOString() }));
    await handle.close();
  } catch (error) {
    if (error.code !== "EEXIST") throw error;
    const prior = await jsonOr(file, {});
    try { process.kill(prior.pid, 0); } catch (probe) {
      if (probe.code === "ESRCH") { await rm(file); return acquireLock(); }
    }
    throw new Error("Another Publish Site process is running. Let it finish; ask Codex to inspect outputs/site-publish/publishing.lock if an interrupted run left it behind.");
  }
  return () => rm(file, { force: true });
}

async function publicSnapshot() {
  const folder = path.join(releaseRoot, "selected-notes");
  if (snapshot) return null; // Explicitly use the checked-in public notes, as CI does.
  const local = await jsonOr(path.join(root, ".wiki.local.json"), null);
  if (!local?.source) throw new Error("No local Obsidian publishing folder is configured. On this PC use .wiki.local.json; a remote Codex session can explicitly use --snapshot for the public notes in this repository.");
  await command(process.execPath, ["scripts/wiki.mjs", "setup"], root, { inherit: true });
  const settings = await jsonOr(path.join(root, "wiki/config.json"));
  const engine = path.join(root, "wiki-engine/upstream", `quartz-${settings.engineCommit}`);
  const require = createRequire(path.join(engine, "package.json"));
  const yaml = require("yaml");
  const { slugifyFilePath } = await import(pathToFileURL(path.join(engine, "node_modules/@quartz-community/utils/dist/index.js")).href);
  const map = await jsonOr(path.join(root, "content/region1-player-map.json"));
  const result = await importWiki({ source: local.source, publication:local.publication, destination: path.join(folder, "wiki/content"), yaml, slugify: slugifyFilePath, validHexes: new Set(map.cells.map((cell) => cell.coordinate)) });
  await writeJson(path.join(folder, "wiki/map-links.json"), { records: result.records });
  const calendar = createRequire(import.meta.url)("../prototypes/calendar/records.cjs");
  await writeJson(path.join(folder, "wiki/calendar.json"), calendar.player(calendar.read()));
  console.log(`Selected ${result.noteCount} public notes and ${result.assetCount} referenced assets from Obsidian.`);
  return folder;
}

async function validate(checkout) {
  const npmCandidates = [process.env.npm_execpath, path.join(root, "wiki-engine/tooling/node_modules/npm/bin/npm-cli.js"), path.join(process.env.ProgramFiles ?? "C:/Program Files", "nodejs/node_modules/npm/bin/npm-cli.js")];
  const npm = npmCandidates.find((candidate) => candidate && existsSync(candidate));
  if (!npm) throw new Error("Could not locate npm. Run through npm run site:publish or install Node.js 22+.");
  console.log("Installing dependencies in the isolated release checkout…");
  await command(process.execPath, [npm, "ci", "--no-audit", "--no-fund"], checkout, { inherit: true });
  // Reuse the verified download, but install a separate engine so the writing
  // preview and release build never mutate one another's configuration/output.
  const archive = path.join(root, "wiki-engine/quartz-upstream.zip");
  if (existsSync(archive)) { await mkdir(path.join(checkout, "wiki-engine"), { recursive: true }); await copyFile(archive, path.join(checkout, "wiki-engine/quartz-upstream.zip")); }
  console.log("Building exactly the files selected for publication…");
  await command(process.execPath, ["scripts/wiki.mjs", "site-build", "--snapshot"], checkout, { inherit: true });
  await command(process.execPath, [npm, "run", "test:pages"], checkout, { inherit: true });
}

async function deployment(sha) {
  console.log(`Waiting for GitHub Pages for commit ${sha.slice(0, 8)}…`);
  const deadline = Date.now() + 15 * 60_000;
  let lastStatus = "";
  while (Date.now() < deadline) {
    const result = await command("gh", ["run", "list", "--repo", repository, "--workflow", "deploy-pages.yml", "--commit", sha, "--limit", "5", "--json", "databaseId,headSha,status,conclusion,url"]);
    const found = JSON.parse(result.output).find((run) => run.headSha === sha);
    const status = found ? `${found.status}${found.conclusion ? `: ${found.conclusion}` : ""}` : "Waiting for the deployment workflow to start";
    if (status !== lastStatus) { console.log(status); lastStatus = status; }
    if (found?.status === "completed") {
      if (found.conclusion !== "success") throw new Error(`The changes reached GitHub, but deployment ${found.conclusion}. Logs: ${found.url}. Ask Codex to fix/re-run the deployment; do not undo unrelated changes.`);
      return { status: "success", runUrl: found.url, siteUrl: liveUrl };
    }
    await wait(8000);
  }
  throw new Error(`The changes reached GitHub, but deployment is still unverified after 15 minutes. Check https://github.com/${repository}/actions before retrying.`);
}

async function pruneDependencies(candidate) {
  if (!candidate) return;
  for (const name of ["node_modules", "wiki-engine"]) {
    const target = path.resolve(candidate.checkout, name);
    if (path.dirname(target) !== path.resolve(candidate.checkout) || !path.resolve(candidate.directory).startsWith(path.resolve(releaseRoot) + path.sep)) throw new Error("Invalid release cleanup path.");
    await rm(target, { recursive: true, force: true, maxRetries: 4, retryDelay: 250 });
  }
}

async function main() {
  if (Number(process.versions.node.split(".")[0]) < 22) throw new Error("Use Publish Site.cmd or Node.js 22+. The launcher finds this PC's bundled Node 24.");
  const remote = (await command("git", ["remote", "get-url", "origin"])).output.trim();
  if (!/^https:\/\/github\.com\/rastan187\/campaign-gazetteer(?:\.git)?\/?$/.test(remote) && remote !== "git@github.com:rastan187/campaign-gazetteer.git") throw new Error("This publisher is configured for rastan187/campaign-gazetteer. The origin URL differs; nothing was published.");
  await command("gh", ["auth", "status"], root); // Report only failures, never print stored credentials.
  const unlock = await acquireLock();
  let candidate;
  const report = { checkedAt: new Date().toISOString(), checkOnly: check, pushed: false, siteUrl: liveUrl };
  try {
    const snapshotRoot = await publicSnapshot();
    await command("git", ["fetch", "origin", "main"]);
    const installed = await command("git", ["cat-file", "-e", "FETCH_HEAD:scripts/publish-site.mjs"], root, { allowFailure: true });
    const bootstrap = installed.code !== 0 ? await jsonOr(path.join(root, "scripts/site-release-files.json")) : [];
    if (bootstrap.length) console.log("The first publication includes the reviewed Quartz/map setup and publisher from the explicit release file list.");
    const stateFile = path.join(releaseRoot, "published-state.json");
    const state = await jsonOr(stateFile, { files: {} });
    candidate = await makeCandidate({ root, releaseRoot, paths: [...bootstrap, "wiki/content", "wiki/map-links.json", ...(!snapshotRoot?[]:["wiki/calendar.json"]), ...includes], snapshotRoot, state });
    Object.assign(report, { candidate: candidate.checkout, changedFiles: candidate.changed, base: candidate.base });
    console.log(`${candidate.changed.length} file(s) selected for this release:`);
    for (const file of candidate.changed) console.log(`  ${file}`);
    const result = await publishCandidate(candidate, { validate, message, check });
    Object.assign(report, result);
    if (check) { console.log(`${result.unchanged ? "The selection already matches main." : "Checks passed."} Nothing was pushed. Release files: ${candidate.checkout}`); return; }
    await writeJson(stateFile, { files: { ...state.files, ...candidate.observations }, sha: result.sha });
    await writeJson(path.join(releaseRoot, "last-publication.json"), report);
    Object.assign(report, { deployment: await deployment(result.sha) });
    console.log(`Live: ${liveUrl}\nWiki: ${liveUrl}wiki/`);
  } catch (error) {
    report.error = error.message;
    throw error;
  } finally {
    await writeJson(path.join(releaseRoot, check ? "last-check.json" : "last-publication.json"), report);
    await pruneDependencies(candidate).catch((error) => console.warn(`Release passed/failed as reported above; temporary dependency cleanup: ${error.message}`));
    await unlock();
  }
}

main().catch((error) => { console.error(`Publication stopped: ${error.message}`); process.exitCode = 1; });
