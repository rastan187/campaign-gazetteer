import { readFile, writeFile, mkdir, copyFile, watch } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { createHash } from "node:crypto";
import { createRequire } from "node:module";
import { spawn } from "node:child_process";
import { importWiki } from "./wiki-content.mjs";
import { finishPages } from "./player/finish.mjs";

const root = path.resolve(fileURLToPath(new URL("..", import.meta.url)));
const settings = JSON.parse(await readFile(path.join(root, "wiki/config.json"), "utf8"));
const cache = path.join(root, "wiki-engine");
const engine = path.join(cache, "upstream", `quartz-${settings.engineCommit}`);
const content = path.join(root, "wiki/content");
const output = path.join(root, "out/wiki");
const command = process.argv[2] ?? "preview";
if (Number(process.versions.node.split(".")[0]) < 22) throw new Error("Quartz needs Node.js 22+. On this PC use Preview Wiki.cmd, which finds the bundled Node 24 runtime.");
const childEnv = { ...process.env, PATH: path.dirname(process.execPath) + path.delimiter + process.env.PATH };

async function run(program, args, cwd = root, env = childEnv) {
  return new Promise((resolve, reject) => {
    const child = spawn(program, args, { cwd, env, stdio: "inherit", windowsHide: true });
    child.on("error", reject);
    child.on("exit", (code) => code === 0 ? resolve() : reject(new Error(`${path.basename(program)} exited with ${code}`)));
  });
}

async function setup() {
  await mkdir(cache, { recursive: true });
  if (!existsSync(path.join(engine, "package.json"))) {
    const archive = path.join(cache, "quartz-upstream.zip");
    if (!existsSync(archive)) {
      console.log("Downloading the pinned official Quartz source…");
      const response = await fetch(`https://codeload.github.com/jackyzha0/quartz/zip/${settings.engineCommit}`);
      if (!response.ok) throw new Error(`Quartz download failed: ${response.status}`);
      await writeFile(archive, Buffer.from(await response.arrayBuffer()));
    }
    const digest = createHash("sha256").update(await readFile(archive)).digest("hex");
    if (digest !== settings.engineSha256) throw new Error("Quartz archive checksum differs from the pinned source. No source was extracted.");
    await mkdir(path.join(cache, "upstream"), { recursive: true });
    if (process.platform === "win32") await run("tar.exe", ["-xf", archive, "-C", path.join(cache, "upstream")]);
    else await run("unzip", ["-q", archive, "-d", path.join(cache, "upstream")]);
  }
  if (!existsSync(path.join(engine, "node_modules/yaml/package.json"))) {
    let npmCli = process.env.npm_execpath;
    if (!npmCli || !existsSync(npmCli)) {
      const windowsNpm = path.join(process.env.ProgramFiles ?? "C:/Program Files", "nodejs/node_modules/npm/bin/npm-cli.js");
      if (process.platform === "win32" && existsSync(windowsNpm)) npmCli = windowsNpm;
      else throw new Error("Run npm run wiki:setup with Node 22+ so the npm CLI can be located.");
    }
    // A project-local npm meets Quartz's version requirement without changing the PC's npm.
    const tooling = path.join(cache, "tooling");
    const localNpm = path.join(tooling, "node_modules/npm/bin/npm-cli.js");
    if (!existsSync(localNpm)) await run(process.execPath, [npmCli, "install", "--prefix", tooling, "npm@10.9.4", "--no-audit", "--no-fund"]);
    await run(process.execPath, [localNpm, "ci", "--no-audit", "--no-fund"], engine);
  }
  const require = createRequire(path.join(engine, "package.json"));
  const yaml = require("yaml");
  const config = yaml.parse(await readFile(path.join(engine, "quartz.config.default.yaml"), "utf8"));
  Object.assign(config.configuration, { pageTitle: settings.title, baseUrl: settings.baseUrl, analytics: null, enableSPA: false });
  Object.assign(config.configuration.theme, { fontOrigin: "local", typography: { header: "Georgia", body: "Arial", code: "Consolas" } });
  Object.assign(config.configuration.theme.colors.lightMode, { light: "#f4eddb", lightgray: "#d9cfb7", dark: "#302c24", darkgray: "#514b3e", secondary: "#65502e" });
  const disabled = new Set(["og-image", "quartz-fonts", "content-meta", "encrypted-pages", "bases-page", "canvas-page", "cname", "latex", "graph"]);
  for (const plugin of config.plugins) {
    const name = plugin.source.split("/").at(-1);
    if (disabled.has(name)) plugin.enabled = false;
    if (name === "explicit-publish") plugin.enabled = true;
    if (name === "note-properties") { plugin.enabled = true; plugin.options.hidePropertiesView = true; }
    if (name === "created-modified-date") plugin.options.priority = ["frontmatter", "filesystem"];
    if (name === "footer") plugin.options.links = { Gazetteer: `${settings.sitePrefix}/`, Map: `${settings.sitePrefix}/map/`, "House Rules": `${settings.sitePrefix}/house-rules/` };
  }
  config.layout.byPageType = { ...config.layout.byPageType, "campaign-collection": { positions: { right: [] } } };
  await writeFile(path.join(engine, "quartz.config.yaml"), yaml.stringify(config));
  await copyFile(path.join(root, "wiki/quartz.ts"), path.join(engine, "quartz.ts"));
  await copyFile(path.join(root, "wiki/custom.scss"), path.join(engine, "quartz/styles/custom.scss"));
  return yaml;
}

async function sourceFolder() {
  if (process.argv.includes("--snapshot")) return null;
  const override = process.argv.find((arg) => arg.startsWith("--source="));
  if (override) return {source:path.resolve(override.slice(9))};
  try { const local=JSON.parse(await readFile(path.join(root, ".wiki.local.json"), "utf8")); return {...local,source:path.resolve(local.source)}; }
  catch (error) { if (error.code !== "ENOENT") throw error; return null; }
}

async function sync(yaml, selection) {
  if (!selection) { console.log("Using the checked-in public notes. Configure .wiki.local.json to import from Obsidian."); return; }
  const map = JSON.parse(await readFile(path.join(root, "content/region1-player-map.json"), "utf8"));
  const { slugifyFilePath } = await import(pathToFileURL(path.join(engine, "node_modules/@quartz-community/utils/dist/index.js")).href);
  const result = await importWiki({ source:selection.source, publication:selection.publication, destination: content, yaml, slugify: slugifyFilePath, validHexes: new Set(map.cells.map((c) => c.coordinate)) });
  await writeFile(path.join(root, "wiki/map-links.json"), JSON.stringify({ records: result.records }, null, 2) + "\n");
  console.log(`Imported ${result.noteCount} explicitly published notes and ${result.assetCount} referenced assets.`);
}

async function buildWiki() {
  await run(process.execPath, ["quartz/bootstrap-cli.mjs", "build", "--directory", content, "--output", output, "--concurrency", "2"], engine);
  await copyFile(path.join(root, "wiki/map-links.json"), path.join(output, "map-links.json"));
  await run(process.execPath, ["scripts/player/journal/build.cjs"], root);
  const calendar = path.join(root,"out/calendar");
  await mkdir(calendar,{recursive:true});
  for (const asset of ["index.html","calendar.js","calendar.css"]) {
    await copyFile(path.join(root,"scripts/player/calendar",asset),path.join(calendar,asset));
  }
  await copyFile(path.join(root,"wiki/calendar.json"),path.join(calendar,"days.json"));
  await finishPages(path.join(root,"out"));
}

async function main() {
  const yaml = await setup();
  const selection = await sourceFolder();
  const source = selection?.source;
  if (command === "setup") { console.log("Quartz engine is ready."); return; }
  if (!["import", "build", "site-build", "preview"].includes(command)) throw new Error("Use setup, import, build, site-build, or preview.");
  await sync(yaml, selection);
  if (selection && existsSync(path.join(root,"prototypes/calendar/records.cjs"))) {
    const calendar=createRequire(import.meta.url)("../prototypes/calendar/records.cjs");
    await writeFile(path.join(root,"wiki/calendar.json"),JSON.stringify(calendar.player(calendar.read()))+"\n");
  }
  if (command === "import") return;
  if (command === "preview" || command === "site-build") {
    await run(process.execPath, ["node_modules/next/dist/bin/next", "build", "--webpack"], root, { ...childEnv, GITHUB_PAGES: "true", NEXT_PUBLIC_SITE_URL: "https://rastan187.github.io/campaign-gazetteer" });
  }
  await buildWiki();
  if (command !== "preview") return;
  const server = spawn(process.execPath, ["scripts/preview-pages.mjs"], { cwd: root, env: { ...childEnv, PREVIEW_PORT: String(settings.port) }, stdio: "inherit", windowsHide: true });
  server.on("error", (error) => console.error(error.message));
  process.on("exit", () => server.kill());
  process.on("SIGINT", () => process.exit(0));
  process.on("SIGTERM", () => process.exit(0));
  console.log(`Wiki preview: http://127.0.0.1:${settings.port}${settings.sitePrefix}/wiki/`);
  if (!source) return;
  const watchRoots=[source,...(selection.publication?.roots??[]).map(folder=>path.resolve(selection.publication.vault,folder))];
  console.log(`Watching ${watchRoots.length} configured authoring folders. Obsidian saves automatically; wait for the rebuild, then refresh the browser.`);
  let timer;
  let building = false;
  let again = false;
  async function rebuild() {
    if (building) { again = true; return; }
    building = true;
    do {
      again = false;
      try { await sync(yaml, selection); await buildWiki(); console.log("Wiki refreshed. Reload your browser."); }
      catch (error) { console.error(`Wiki update stopped: ${error.message}`); }
    } while (again);
    building = false;
  }
  const watching=new AbortController();
  try { await Promise.all(watchRoots.map(async folder=>{for await (const event of watch(folder, { recursive: true, signal:watching.signal })) {
    if (!event.filename || /(^|[\\/])\./.test(event.filename)) continue;
    clearTimeout(timer);
    timer = setTimeout(rebuild, 600);
  }})); } finally { watching.abort();server.kill(); }
}

main().catch((error) => { console.error(`Wiki setup stopped: ${error.message}`); process.exitCode = 1; });
