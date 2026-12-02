import assert from "node:assert/strict";
import { readFile, access, readdir, mkdir, mkdtemp, writeFile, rm } from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
import { importWiki } from "../scripts/wiki-content.mjs";
import { run } from "../scripts/site-release.mjs";

const root = path.resolve(import.meta.dirname, "..");
const read = (file) => readFile(path.join(root, file), "utf8");
const settings = JSON.parse(await read("wiki/config.json"));
const require = createRequire(path.join(root, "wiki-engine/upstream", `quartz-${settings.engineCommit}`, "package.json"));
const yaml = require("yaml");
async function sourceNotes(folder = "wiki/content") {
  const notes = [];
  for (const entry of await readdir(path.join(root, folder), { withFileTypes: true })) {
    const file = `${folder}/${entry.name}`;
    if (entry.isDirectory()) notes.push(...await sourceNotes(file));
    else if (entry.name.endsWith(".md")) {
      const text = await read(file);
      const match = text.match(/^---\r?\n([\s\S]*?)\r?\n---/);
      notes.push({ file, data: match ? yaml.parse(match[1]) : {} });
    }
  }
  return notes;
}
const decodeHtml = (text) => text.replaceAll("&amp;", "&").replaceAll("&lt;", "<").replaceAll("&gt;", ">").replaceAll("&quot;", '"').replaceAll("&#39;", "'").replaceAll("&#x27;", "'");
const normalizedText = (text) => decodeHtml(text).replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[–—]/g, "-").replace(/--+/g, "-").replaceAll("…", "...").replace(/\s+/g, " ");

test("every hex-linked wiki entry has an exported page and points to existing public hex coordinates", async () => {
  const records = JSON.parse(await read("out/wiki/map-links.json")).records;
  const hexes = new Set(JSON.parse(await read("content/region1-player-map.json")).cells.map((cell) => cell.coordinate));
  for (const entry of records) {
    assert.ok(entry.href.startsWith("/wiki/"));
    const suffix = entry.href.slice("/wiki/".length) || "index";
    const html = await read(`out/wiki/${suffix}.html`);
    assert.ok(normalizedText(html).includes(normalizedText(entry.title)), `Missing page title: ${entry.title}`);
    for (const hex of entry.hexes) assert.ok(hexes.has(hex));
  }
});

test("wiki map links leave Quartz and main-site Wiki links use the deployment prefix", async () => {
  const records = JSON.parse(await read("out/wiki/map-links.json")).records;
  for (const entry of records.filter((record) => record.hexes.length)) {
    const slug = entry.href.slice("/wiki/".length) || "index";
    const html = await read(`out/wiki/${slug}.html`);
    assert.ok(html.includes(`href="/campaign-gazetteer/map/#entry=${encodeURIComponent(slug)}"`), `Map link lost its structured fragment: ${entry.title}`);
    assert.match(html, /data-router-ignore/);
    assert.doesNotMatch(html, /wiki\/campaign-gazetteer/);
  }
  assert.match(await read("out/index.html"), /href="\/campaign-gazetteer\/wiki\/"/);
});

test("all local navigation links in the campaign wiki resolve to exported pages", async () => {
  const records = JSON.parse(await read("out/wiki/map-links.json")).records;
  const pages = records.map((record) => record.href.slice("/wiki/".length) || "index");
  for (const page of pages) {
    const html = await read(`out/wiki/${page}.html`);
    const current = new URL(`/campaign-gazetteer/wiki/${page === "index" ? "" : page}`, "http://preview.local");
    for (const match of html.matchAll(/<a\b[^>]*href="([^"]+)"/g)) {
      const target = new URL(match[1].replaceAll("&amp;", "&"), current);
      if (target.origin !== current.origin || !target.pathname.startsWith("/campaign-gazetteer/")) continue;
      const file = path.join(root, "out", decodeURIComponent(target.pathname.slice("/campaign-gazetteer/".length)));
      const candidates = target.pathname.endsWith("/") ? [path.join(file, "index.html")] : [file, `${file}.html`, path.join(file, "index.html")];
      const results = await Promise.all(candidates.map((candidate) => access(candidate).then(() => true, () => false)));
      assert.ok(results.some(Boolean), `Broken link on ${page}: ${match[1]}`);
    }
  }
});

test("reported areas retain their complete map link without private exact-location metadata", async () => {
  const records = JSON.parse(await read("out/wiki/map-links.json")).records;
  for (const entry of records.filter((record) => record.location === "approximate" && record.hexes.length)) {
    assert.ok(!Object.keys(entry).some((key) => /actual|exact|true.?hex|entrance/i.test(key)));
    const slug = entry.href.slice("/wiki/".length) || "index";
    const html = await read(`out/wiki/${slug}.html`);
    assert.match(html, /Show reported area on map/);
    assert.ok(html.includes(`#entry=${encodeURIComponent(slug)}`));
    assert.doesNotMatch(html, /Graph View/i);
  }
});

test("the knowledge overview expands every current public entry and permits additions, edits, and retirements", async () => {
  const home = await read("out/wiki/index.html");
  assert.doesNotMatch(home, /Graph View/);
  const rumors = await read("out/wiki/party-knowledge/index.html");
  const notes = (await sourceNotes()).filter((note) => note.data.kind === "knowledge" && note.data.publish === true && note.data.draft !== true);
  assert.equal([...rumors.matchAll(/<details\b[^>]*class="knowledge-entry"/g)].length, notes.length);
  for (const note of notes) {
    assert.ok(normalizedText(rumors).includes(normalizedText(note.data.title)), `Missing knowledge title: ${note.file}`);
    const retired = ['resolved','closed','archived'].includes(note.data.status);
    const preview = retired ? note.data.resolution?.trim() || (note.data.status === 'archived' ? 'This entry has been archived.' : 'This entry has been resolved.') : note.data.summary;
    assert.ok(normalizedText(rumors).includes(normalizedText(preview)), `Missing knowledge preview: ${note.file}`);
  }
  assert.doesNotMatch(rumors, /<details\b[^>]*class="knowledge-entry"[^>]*\bopen/);
  if (notes.length) assert.match(rumors, /entry-preview/);
  assert.doesNotMatch(rumors, /items under this folder/);
  assert.doesNotMatch(rumors, /class="backlinks"/);
});

test("generated request sections and map records share statuses and preserve collapsed history", async () => {
  const records = JSON.parse(await read('out/wiki/map-links.json')).records;
  for (const parent of records.filter(record => record.requests?.length)) {
    const html = await read(`out/wiki/${parent.href.slice('/wiki/'.length)}.html`);
    for (const request of parent.requests) {
      assert.ok(normalizedText(html).includes(normalizedText(request.title)));
      assert.ok(normalizedText(html).includes(normalizedText(request.summary)));
      const canonical = records.find(record => record.href === request.href);
      assert.equal(canonical.status, request.status);
      assert.equal(canonical.summary, request.summary);
    }
    if (parent.requests.some(request => request.status !== 'active')) {
      assert.match(html, /<details\b[^>]*class="request-history"[^>]*><summary>Past requests<\/summary>/);
      assert.doesNotMatch(html, /<details\b[^>]*class="request-history"[^>]*\bopen/);
    }
    assert.doesNotMatch(html, /<!-- campaign:(related|requests)/);
  }
});

test("a resolved fixture renders closed history on the overview and related pages with usable links", async (t) => {
  const base = path.join(root, 'outputs/wiki-render-tests');
  await mkdir(base, {recursive:true});
  const fixture = await mkdtemp(path.join(base, 'resolution-'));
  t.after(async () => {
    assert.equal(path.dirname(fixture), base);
    await rm(fixture, {recursive:true, force:true, maxRetries:4, retryDelay:100});
  });
  // Quartz's input glob honors Git ignores; isolate this fixture from outputs/.
  await run('git',['init',fixture],root);
  const source = path.join(fixture,'source');
  const destination = path.join(fixture,'content');
  const output = path.join(fixture,'out');
  await mkdir(source);
  const put = (file,text) => writeFile(path.join(source,file),text);
  await put('index.md','---\npublish: true\ncollection: knowledge\n---\n<!-- campaign:entries -->');
  await put('Person.md','---\npublish: true\nkind: person\n---\nA contact.');
  await put('Camp.md','---\npublish: true\nkind: settlement\nmap: region-i\nhexes: ["2217"]\nsummary: Camp services.\n---\n| Contact | Request |\n| --- | --- |\n| [[Person]] | <!-- campaign:requests Person --> |\n\n<!-- campaign:related -->');
  await put('Request.md','---\npublish: true\nkind: knowledge\ncategory: request\ntitle: Find Elmar\nstatus: resolved\nresolution: Brought word back.\nsummary: Wants news of Elmar.\npeople: [Person]\nplaces: [Camp]\n---\n## What the party knows\nThe original account.');
  const engine = path.join(root, 'wiki-engine/upstream', `quartz-${settings.engineCommit}`);
  const {slugifyFilePath} = await import(pathToFileURL(path.join(engine,'node_modules/@quartz-community/utils/dist/index.js')).href);
  const imported = await importWiki({source,destination,yaml,validHexes:new Set(['2217']),slugify:slugifyFilePath});
  await run(process.execPath,['quartz/bootstrap-cli.mjs','build','--directory',destination,'--output',output,'--concurrency','2'],engine);
  for (const [page,heading] of [['index','Resolved'],['person','Past requests'],['camp','Past requests']]) {
    const html = await readFile(path.join(output,page+'.html'),'utf8');
    assert.match(html,new RegExp(`<details[^>]*class="request-history"[^>]*><summary>${heading}</summary>`));
    assert.doesNotMatch(html,/<details[^>]*class="request-history"[^>]*\bopen/);
    assert.match(html,/Brought word back/);
    assert.match(html,/href="(?:\.\/)?request"/);
    if(page !== 'index') assert.doesNotMatch(html,/<h2[^>]*>Outstanding requests/);
  }
  const request = await readFile(path.join(output,'request.html'),'utf8');
  assert.match(request,/Status: Resolved/);
  assert.match(request,/The original account/);
  assert.equal(imported.records.find(record=>record.href==='/wiki/camp').requests[0].status,'resolved');
});
