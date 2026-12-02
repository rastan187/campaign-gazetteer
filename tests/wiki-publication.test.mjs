import assert from "node:assert/strict";
import { mkdtemp, mkdir, writeFile, readFile, readdir, rm } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import test from "node:test";
import { createRequire } from "node:module";
import { importWiki } from "../scripts/wiki-content.mjs";

const root = path.resolve(import.meta.dirname, "..");
const settings = JSON.parse(await readFile(path.join(root, "wiki/config.json"), "utf8"));
const require = createRequire(path.join(root, "wiki-engine/upstream", `quartz-${settings.engineCommit}`, "package.json"));
const yaml = require("yaml");
const { slugifyFilePath } = await import(pathToFileURL(path.join(root, "wiki-engine/upstream", `quartz-${settings.engineCommit}`, "node_modules/@quartz-community/utils/dist/index.js")).href);
const testRoot = path.join(root, "outputs/wiki-tests");

async function fixture(t) {
  await mkdir(testRoot, { recursive: true });
  const directory = await mkdtemp(path.join(testRoot, "campaign-wiki-test-"));
  const source = path.join(directory, "Campaign Site");
  const destination = path.join(directory, "public/content");
  await mkdir(source, { recursive: true });
  t.after(async () => {
    assert.ok(directory.startsWith(path.join(testRoot, "campaign-wiki-test-")));
    await rm(directory, { recursive: true, force: true });
  });
  const put = async (file, text) => {
    await mkdir(path.dirname(path.join(source, file)), { recursive: true });
    await writeFile(path.join(source, file), text);
  };
  await put("index.md", "---\npublish: true\ntitle: Public home\n---\nPublic home.");
  return { source, destination, put, run: () => importWiki({ source, destination, yaml, slugify: slugifyFilePath, validHexes: new Set(["0101", "0201"]) }) };
}

test("publishes only opted-in notes and referenced assets; removes retired material", async (t) => {
  const f = await fixture(t);
  await f.put("index.md", '---\npublish: true\n---\n[[Town]] ![[attachments/public.png]]');
  await f.put("Town.md", '---\npublish: true\nmap: region-i\nhexes: ["0101"]\nsummary: Known services.\n---\nOnly public details.');
  await f.put("Draft.md", "---\npublish: false\n---\nSECRET DRAFT");
  await f.put("Unmarked.md", "SECRET UNMARKED");
  await f.put("Templates/private-template.md", "---\npublish: true\n---\nSECRET TEMPLATE");
  await f.put("attachments/public.png", "PUBLIC IMAGE");
  await f.put("attachments/private.png", "PRIVATE IMAGE");
  const result = await f.run();
  assert.equal(result.noteCount, 2);
  assert.equal(result.assetCount, 1);
  assert.deepEqual(await readdir(path.join(f.destination, "attachments")), ["public.png"]);
  assert.equal(result.records.find((r) => r.title === "Town").href, "/wiki/town");
  await f.put("index.md", "---\npublish: true\n---\nHome only.");
  await f.put("Town.md", "---\npublish: false\n---\nRetired.");
  await f.run();
  assert.deepEqual(await readdir(f.destination), ["index.md"]);
});

test("a link to an unpublished or outside note stops the update and retains the last snapshot", async (t) => {
  const f = await fixture(t);
  await f.run();
  const previous = await readFile(path.join(f.destination, "index.md"), "utf8");
  await f.put("Secret.md", "---\npublish: false\n---\nPrivate");
  for (const link of ["[[Secret]]", "[Private](../private.md)", "[Local](file:///C:/Obsidian/main/private.md)"]) {
    await f.put("index.md", `---\npublish: true\n---\n${link}`);
    await assert.rejects(f.run(), /Unresolved or unpublished|local\/private/);
    assert.equal(await readFile(path.join(f.destination, "index.md"), "utf8"), previous);
  }
});

test("normalizes vault-folder links and preserves public map links without resolving them as private files", async (t) => {
  const f = await fixture(t);
  await f.put("Town.md", '---\npublish: true\n---\n[[Campaign Site/index|Home]] [Map](/campaign-gazetteer/map/#hex-0101)');
  await f.run();
  assert.match(await readFile(path.join(f.destination, "Town.md"), "utf8"), /\[\[index\|Home\]\]/);
  assert.match(await readFile(path.join(f.destination, "Town.md"), "utf8"), /\[Map\]\(\/campaign-gazetteer\/map\/#hex-0101\)/);
});

test("rejects wrong hex coordinates and colliding page URLs before publishing", async (t) => {
  const f = await fixture(t);
  await f.put("Town.md", '---\npublish: true\nmap: region-i\nhexes: ["9999"]\nsummary: Description\n---\nTown.');
  await assert.rejects(f.run(), /Unknown hex/);
  await f.put("Town.md", '---\npublish: false\n---\nTown.');
  await f.put("A B.md", '---\npublish: true\n---\nOne');
  await f.put("A-B.md", '---\npublish: true\n---\nTwo');
  await assert.rejects(f.run(), /same web address/);
});

test("the knowledge overview automatically includes new public entries, categorizes them, and archives resolved entries", async (t) => {
  const f = await fixture(t);
  await f.put("index.md", '---\npublish: true\ncollection: knowledge\n---\n<!-- campaign:entries -->');
  await f.put("Party Knowledge/New.md", '---\npublish: true\nkind: knowledge\ncategory: rumor\nstatus: active\ntitle: A new lead\nsummary: A short preview.\n---\n## What the party knows\nThe complete account.');
  await f.put("Party Knowledge/Private.md", '---\npublish: false\nkind: knowledge\nsummary: SECRET\n---\nSECRET');
  await f.run();
  let index = await readFile(path.join(f.destination, "index.md"), "utf8");
  assert.match(index, /## Rumors/);
  assert.match(index, /### A new lead/);
  assert.match(index, /A short preview/);
  assert.doesNotMatch(index, /SECRET/);
  await f.put("Party Knowledge/New.md", '---\npublish: true\nkind: knowledge\ncategory: rumor\nstatus: resolved\ntitle: A new lead\nsummary: Completed.\n---\nThe outcome.');
  await f.run();
  index = await readFile(path.join(f.destination, "index.md"), "utf8");
  assert.match(index, /## Resolved/);
  assert.doesNotMatch(index, /## Rumors/);
});

test("a missing knowledge preview stops the import before replacing the working snapshot", async (t) => {
  const f = await fixture(t);
  await f.run();
  const previous = await readFile(path.join(f.destination, "index.md"), "utf8");
  await f.put("index.md", '---\npublish: true\ncollection: knowledge\n---\n<!-- campaign:entries -->');
  await f.put("New.md", '---\npublish: true\nkind: knowledge\n---\nMissing preview.');
  await assert.rejects(f.run(), /short summary/);
  assert.equal(await readFile(path.join(f.destination, "index.md"), "utf8"), previous);
});

test("one request edit propagates resolution and reopening through all related pages and map records", async (t) => {
  const f = await fixture(t);
  await f.put('index.md', '---\npublish: true\ncollection: knowledge\n---\n<!-- campaign:entries -->');
  await f.put('People/Xochiya.md', '---\npublish: true\nkind: person\n---\nA matron.\n\n[Request reference](../Knowledge/Elmar.md)\n\n<!-- campaign:related -->');
  await f.put('People/Elmar.md', '---\npublish: true\nkind: person\n---\nFormer quarry worker.');
  await f.put('Places/Other.md', '---\npublish: true\nkind: settlement\n---\nAnother settlement.');
  await f.put('Places/Camp.md', '---\npublish: true\nkind: settlement\nmap: region-i\nhexes: ["0101"]\nsummary: Camp contacts.\n---\n| Person | Request |\n| --- | --- |\n| [[People/Xochiya]] | <!-- campaign:requests People/Xochiya --> |\n\n<!-- campaign:related -->\n\nKeep owner edits.');
  const request = (status, outcome = '') => `---\npublish: true\nkind: knowledge\ncategory: request\ntitle: Find Elmar\nsummary: Xochiya wants news of Elmar.\nstatus: ${status}\nresolution: ${JSON.stringify(outcome)}\npeople: ['[[People/Xochiya]]', People/Elmar]\nplaces: [Places/Camp, Places/Other]\nmap: region-i\nlocation: approximate\nhexes: ["0101", "0201"]\n---\n## Rumor\nThe original account.\n`;
  const page = (file) => readFile(path.join(f.destination, file), 'utf8');
  for (const status of ['active', 'resolved', 'active', 'closed', 'archived']) {
    await f.put('Knowledge/Elmar.md', request(status, status === 'resolved' ? 'Brought word back; reward collected.' : ''));
    const result = await f.run();
    const retired = !['active','open'].includes(status);
    const label = status === 'archived' ? 'Archived' : retired ? 'Resolved' : 'Active';
    for (const file of ['People/Xochiya.md','People/Elmar.md','Places/Camp.md','Places/Other.md']) {
      const body = await page(file);
      assert.match(body, retired ? /## Past requests/ : /## Outstanding requests/);
      assert.doesNotMatch(body, retired ? /## Outstanding requests/ : /## Past requests/);
      assert.match(body, new RegExp(label));
      assert.equal((body.match(/## (?:Past|Outstanding) requests/g) ?? []).length, 1);
      if (retired) assert.doesNotMatch(body, /Xochiya wants news/);
      if (status === 'resolved') assert.match(body, /Brought word back; reward collected/);
    }
    if (retired) assert.match(await page('People/Xochiya.md'), new RegExp(`Request reference\\]\\] \\(${label}\\)`));
    const camp = await page('Places/Camp.md');
    assert.match(camp, /Keep owner edits/);
    assert.match(camp, /\[\[Knowledge\/Elmar\\\|Find Elmar\]\]/);
    assert.doesNotMatch(camp, /campaign:requests|campaign:related/);
    assert.match(await page('Knowledge/Elmar.md'), new RegExp(`Status: ${label}`));
    assert.match(await page('Knowledge/Elmar.md'), /The original account/);
    const overview = await page('index.md');
    assert.match(overview, retired ? /## Resolved/ : /## Requests/);
    if (retired) assert.doesNotMatch(overview, /Xochiya wants news/);
    const record = result.records.find(record => record.href === '/wiki/knowledge/elmar');
    assert.deepEqual(record.hexes, ['0101','0201']);
    assert.equal(record.statusLabel, label);
    const campRecord = result.records.find(record => record.href === '/wiki/places/camp');
    assert.equal(campRecord.requests.length, 1);
    assert.equal(campRecord.requests[0].statusLabel, label);
    assert.equal(campRecord.requests[0].summary, record.summary);
    if (retired) assert.doesNotMatch(JSON.stringify([record,campRecord]), /Xochiya wants news/);
  }
});

test("invalid status, resolution and private/wrong-type relationships retain the public snapshot", async (t) => {
  const f = await fixture(t);
  await f.run();
  const before = await readFile(path.join(f.destination,'index.md'),'utf8');
  await f.put('People/Secret.md','---\npublish: false\nkind: person\n---\nPRIVATE NAME AND DETAILS');
  await f.put('Place.md','---\npublish: true\nkind: settlement\n---\nPublic place.');
  for (const fields of ['status: typo','status: constructor','resolution: [not, text]', 'people: [People/Secret]', 'people: [Place]', 'people: People/Secret', 'places: ["https://private.invalid"]', 'people: ["Place#Heading"]']) {
    await f.put('Request.md', `---\npublish: true\nkind: knowledge\ncategory: request\nsummary: Public request\n${fields}\n---\nAccount.`);
    await assert.rejects(f.run(), /status|Resolution|Unresolved or unpublished|public person|public settlement|must be a list|whole-note/);
    assert.equal(await readFile(path.join(f.destination,'index.md'),'utf8'),before);
  }
});

test("unpublished requests and unrelated mentions never populate generated sections", async (t) => {
  const f = await fixture(t);
  await f.put('Person.md','---\npublish: true\nkind: person\n---\nBiography.\n\n<!-- campaign:related -->');
  await f.put('Secret.md','---\npublish: false\nkind: knowledge\ncategory: request\npeople: [Person]\n---\nSECRET REQUEST');
  await f.put('Public.md','---\npublish: true\nkind: knowledge\ncategory: rumor\nsummary: Public account\n---\nMentions [[Person]].');
  await f.run();
  const person = await readFile(path.join(f.destination,'Person.md'),'utf8');
  assert.doesNotMatch(person, /requests|Related knowledge|campaign:related|SECRET/);
  await f.put('Public.md','---\npublish: true\nkind: knowledge\ncategory: rumor\nsummary: Public account\npeople: [Person]\n---\nA rumor, not a task.');
  await f.run();
  const related = await readFile(path.join(f.destination,'Person.md'),'utf8');
  assert.match(related, /## Related knowledge/);
  assert.doesNotMatch(related, /## Outstanding requests/);
});
