import { readdir, readFile, mkdir, writeFile, copyFile, rename, rm, lstat } from "node:fs/promises";
import path from "node:path";
import { addDirectories, knowledgeCollection } from "./wiki-collections.mjs";
import { prepareKnowledge, decorateKnowledge, relatedSections, inlineRequests, requestRecord } from "./wiki-requests.mjs";
import { sectionNotes, checkedPath, headingInPublic, pathKey } from "./wiki-sections.mjs";
import { createHash } from "node:crypto";

const assets = new Set([".png", ".jpg", ".jpeg", ".webp", ".gif", ".svg", ".pdf"]);
const normalized = (value) => value.replaceAll("\\", "/").normalize("NFC");
const key = (value) => normalized(value).toLowerCase();

// OneDrive/Windows can briefly lock a directory while observing a previous
// import. Retain the atomic swap and last successful copy, but retry that
// transient lock before interrupting the owner's publication.
async function moveFolder(source, destination) {
  for (let attempt = 0; ; attempt++) {
    try { await rename(source, destination); return; }
    catch (error) {
      if (attempt >= 7 || !["EPERM", "EBUSY", "EACCES"].includes(error.code)) throw error;
      await new Promise((resolve) => setTimeout(resolve, 150 * (attempt + 1)));
    }
  }
}

function frontmatter(text, yaml) {
  const match = text.replace(/^\uFEFF/, "").match(/^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/);
  return match ? { data: yaml.parse(match[1]) ?? {}, body: text.replace(/^\uFEFF/, "").slice(match[0].length) } : { data: {}, body: text };
}

// Link-shaped examples inside code are not publication dependencies.
function maskCode(body) {
  return body.replace(/^(`{3,}|~{3,})[^\n]*\n[\s\S]*?^\1[^\n]*$/gm, (m) => " ".repeat(m.length))
    .replace(/(`+)[^\n]*?\1/g, (m) => " ".repeat(m.length));
}

export async function importWiki({ source, destination, yaml, validHexes, slugify, publication }) {
  source = path.resolve(source);
  destination = path.resolve(destination);
  if (destination === source || destination.startsWith(source + path.sep) || source.startsWith(destination + path.sep)) throw new Error("Wiki source and published copy must be separate folders.");
  const sourceStat = await lstat(source);
  if (!sourceStat.isDirectory() || sourceStat.isSymbolicLink()) throw new Error("Choose a real publishing folder, not a symlink.");
  const files = [];
  async function walk(relative = "") {
    for (const item of await readdir(path.join(source, relative), { withFileTypes: true })) {
      if (item.name.startsWith(".") || /^(templates|private)$/i.test(item.name)) continue;
      const name = normalized(path.join(relative, item.name));
      if (item.isSymbolicLink()) throw new Error(`Symbolic links are not imported: ${name}`);
      if (item.isDirectory()) await walk(name);
      else if (item.isFile()) files.push(name);
    }
  }
  await walk();
  const selected = await sectionNotes(publication,yaml,slugify);
  const notes = [...selected.notes];
  for (const file of files.filter((f) => /\.md$/i.test(f))) {
    if (Object.hasOwn(selected.retired,file)) continue;
    if (publication?.navigationFiles && !publication.navigationFiles.includes(file)) continue;
    const parsed = frontmatter(await readFile(path.join(source, file), "utf8"), yaml);
    if (parsed.data.publish !== true || parsed.data.draft === true) continue;
    if (parsed.data.password || parsed.data.encrypted) throw new Error(`Keep private/encrypted notes outside the public collection: ${file}`);
    notes.push({ file, ...parsed, slug: slugify(file) });
  }
  if (!notes.some((n) => n.file === "index.md")) throw new Error("The publishing folder needs index.md with publish: true.");
  addDirectories(notes, slugify);
  const byName = new Map();
  const byPath = new Map(notes.map((n) => [key(n.file.replace(/\.md$/i, "")), n]));
  const canonicalPaths = new Map();
  for(const note of notes)for(const authoringPath of note.authoringPaths??[]) {
    const name=pathKey(authoringPath);
    if(canonicalPaths.has(name)&&canonicalPaths.get(name)!==note)throw new Error('Ambiguous canonical note alias');
    if(byPath.has(name)&&byPath.get(name)!==note)throw new Error('Canonical source alias conflicts with another public page');
    canonicalPaths.set(name,note);
  }
  const slugs = new Set();
  for (const note of notes) {
    if (slugs.has(key(note.slug))) throw new Error(`Two public notes have the same web address: ${note.file}`);
    slugs.add(key(note.slug));
    for (const name of [path.posix.basename(note.file, ".md"), note.data.title ?? path.posix.basename(note.file, ".md"), ...(note.authoringPaths??[]).map(value=>path.posix.basename(value)), ...[note.data.aliases ?? []].flat()]) {
      if (typeof name !== "string") throw new Error(`Aliases must be text: ${note.file}`);
      const entries = byName.get(key(name)) ?? [];
      if (!entries.includes(note)) entries.push(note);
      byName.set(key(name), entries);
    }
  }
  const availableAssets = files.filter((f) => assets.has(path.posix.extname(f).toLowerCase()));
  const usedAssets = new Set();
  const sectionAssets = new Map();
  const sourceName = path.basename(source);
  function resolveTarget(raw, note) {
    let target = decodeURIComponent(raw.trim()).replaceAll("\\", "/");
    if (/^(https?:|mailto:|tel:)/i.test(target) || target.startsWith("/campaign-gazetteer/")) return { target, external: true };
    if (/^[a-z]+:|^\/|^\/\//i.test(target)) throw new Error(`Use a public web link instead of a local/private path in ${note.file}: ${raw}`);
    const hashAt = target.indexOf("#");
    const hash = hashAt < 0 ? "" : target.slice(hashAt);
    target = hashAt < 0 ? target : target.slice(0, hashAt);
    if (!target) {
      if(note.canonical&&hash&&!headingInPublic(note.body,hash.slice(1)))throw new Error("A public link points outside the exported section");
      return { target: hash, external: true };
    }
    if (target.startsWith(sourceName + "/")) target = target.slice(sourceName.length + 1);
    const relative = path.posix.normalize(path.posix.join(path.posix.dirname(note.file), target));
    const root = path.posix.normalize(target);
    const authorRelative=note.canonical ? path.relative(note.vault,path.resolve(note.sourceDirectory,target)).replaceAll('\\','/') : '';
    const found = [root, relative].map((p) => byPath.get(key(p.replace(/\.md$/i, "")))).find(Boolean)
      ?? [root,authorRelative].map(p=>canonicalPaths.get(pathKey(p))).find(Boolean);
    if(found?.canonical&&hash&&!headingInPublic(found.body,hash.slice(1)))throw new Error('A public link points outside the exported section');
    if (found) return { target: found.file.replace(/\.md$/i, "") + hash, note: true, entry: found };
    const named = byName.get(key(target.replace(/\.md$/i, ""))) ?? [];
    if (named.length === 1) {
      if(named[0].canonical&&hash&&!headingInPublic(named[0].body,hash.slice(1)))throw new Error('A public link points outside the exported section');
      return { target: named[0].file.replace(/\.md$/i, "") + hash, note: true, entry: named[0] };
    }
    const asset = availableAssets.find((f) => [key(relative), key(root)].includes(key(f)));
    if (asset) { usedAssets.add(asset); return { target: asset + hash, asset: true }; }
    if(note.canonical&&assets.has(path.posix.extname(target).toLowerCase())) {
      const candidate=path.resolve(note.sourceDirectory,target);
      const alternate=path.resolve(note.vault,target);
      // Allocate a public path independent of the private asset filename.
      const name=`assets/${createHash('sha256').update(candidate).digest('hex').slice(0,24)}${path.posix.extname(target).toLowerCase()}`;
      sectionAssets.set(name,{note,candidate,alternate});
      return {target:name+hash,asset:true};
    }
    throw new Error(`Unresolved or unpublished link in ${note.file}: ${raw}. Select a public target or remove the link.`);
  }
  const records = [];
  const sessions = [...new Set(notes.map(n=>n.session).filter(Boolean))].sort();
  const resolveNote = (target, note) => resolveTarget(target, note).entry;
  const embedGraph=new Map();
  for(const note of notes) {
    const mask=maskCode(note.body);
    const targets=[];
    for(const match of note.body.matchAll(/!\[\[([^\]\n]+)\]\]/g)) {
      if(mask[match.index]!==match[0][0])continue;
      const target=resolveTarget(match[1].split('|')[0],note).entry;
      if(target)targets.push(target);
    }
    embedGraph.set(note,targets);
  }
  const visiting=new Set(),visited=new Set();
  function checkEmbeds(note) {
    if(visiting.has(note))throw new Error('Circular public note embeds are not supported');
    if(visited.has(note))return;
    visiting.add(note); for(const next of embedGraph.get(note)??[])checkEmbeds(next);
    visiting.delete(note);visited.add(note);
  }
  notes.forEach(checkEmbeds);
  prepareKnowledge(notes, resolveNote);
  // Relationship lookup uses private authoring paths, but only public identities
  // may survive into the deployable Markdown frontmatter.
  for(const note of notes.filter(note=>note.data.kind==='knowledge'))for(const field of ['people','places'])if(Array.isArray(note.data[field])) {
    note.data[field]=note.data[field].map(value=>resolveNote(value.replace(/^\[\[([\s\S]*)\]\]$/,'$1').split('|')[0],note).file.replace(/\.md$/i,''));
  }
  for (const note of notes) {
    decorateKnowledge(note);
    if (!["person", "settlement", "place"].includes(note.data.kind)) continue;
    note.body = note.body.replace(/<!-- campaign:requests ([^>]+) -->/g, (_, target) => {
      const person = resolveNote(target.trim(), note);
      if (!person || person.data.kind !== "person") throw new Error(`Expected a public person in request directory of ${note.file}`);
      return inlineRequests(note, person).replaceAll("|", "\\|");
    });
    const sections = relatedSections(note);
    if (note.body.includes("<!-- campaign:related -->")) note.body = note.body.replace("<!-- campaign:related -->", sections);
    else if (sections) note.body += `\n\n${sections}\n`;
  }
  for (const note of notes) {
    if (note.data.collection === "knowledge") {
      if (!note.body.includes("<!-- campaign:entries -->")) throw new Error(`The knowledge collection needs <!-- campaign:entries --> in ${note.file}`);
      note.body = note.body.replace("<!-- campaign:entries -->", knowledgeCollection(notes));
    }
  }
  for (const note of notes) {
    const mask = maskCode(note.body);
    note.body = note.body.replace(/(!?)\[\[([^\]\n]+)\]\]|(!?)\[([^\]\n]*)\]\((<[^>]+>|[^\s)]+)(?:\s+"[^"]*")?\)/g,
      (match, embed, wiki, image, label, markdown, offset) => {
        if (mask[offset] !== match[0]) return match;
        if (wiki) {
          const [target, ...alias] = wiki.split("|");
          const resolved = resolveTarget(alias.length ? target.replace(/\\$/, "") : target, note);
          const lineStart = note.body.lastIndexOf("\n", offset) + 1;
          const inTable = note.body.slice(lineStart, offset).trimStart().startsWith("|");
          const described = /^\s+—\s/.test(note.body.slice(offset + match.length));
          const status = !embed && !described && resolved.entry?.lifecycle?.status !== "active" && resolved.entry?.lifecycle ? ` (${resolved.entry.lifecycle.statusLabel})` : "";
          const label = alias.length ? alias.join("|") : resolved.entry?.data.title ?? target;
          return `${embed}[[${resolved.target}${alias.length || status ? (inTable ? "\\|" : "|") + label : ""}]]${status}`;
        }
        const resolved = resolveTarget(markdown.replace(/^<|>$/g, ""), note);
        if (resolved.external) return match;
        // Wiki links use Quartz's content-root resolution even in nested notes.
        const described = /^\s+—\s/.test(note.body.slice(offset + match.length));
        const status = !image && !described && resolved.entry?.lifecycle && resolved.entry.lifecycle.status !== "active" ? ` (${resolved.entry.lifecycle.statusLabel})` : "";
        return `${image}[[${resolved.target}${label ? "|" + label : ""}]]${status}`;
      });
    const hexes = [...new Set([note.data.hexes ?? []].flat())];
    if (hexes.length) {
      if (note.data.map !== "region-i") throw new Error(`Set map: region-i for hex-linked note ${note.file}`);
      for (const hex of hexes) if (typeof hex !== "string" || !validHexes.has(hex)) throw new Error(`Unknown hex in ${note.file}: ${hex}. Use quoted four-digit coordinates.`);
      if (typeof note.data.summary !== "string" || !note.data.summary.trim()) throw new Error(`Add a short summary for the map panel: ${note.file}`);
      const label = note.data.location === "approximate" ? "Show reported area on map" : "Show on map";
      note.body = `[${label}](/campaign-gazetteer/map/#entry=${encodeURIComponent(note.slug)})\n\n${note.body}`;
    }
    records.push({ title: note.data.title ?? path.posix.basename(note.file, ".md"), href: `/wiki/${note.slug === "index" ? "" : note.slug}`, summary: note.lifecycle?.summary ?? note.data.summary ?? "", map: note.data.map ?? null, location: note.data.location ?? "known", hexes,
      ...(note.lifecycle ? { ...note.lifecycle } : {}),
      ...(note.lifecycle ? {category: note.data.category} : {}),
      ...(note.lifecycle && note.session ? {recency:sessions.indexOf(note.session)+1} : {}),
      ...(note.lifecycle?.status==="active" && note.dueDay ? {dueDay:note.dueDay} : {}),
      requests: (note.relatedKnowledge ?? []).filter((entry) => entry.data.category === "request").map(requestRecord) });
  }
  // Resolve every selected asset before touching the previous snapshot.
  const assetData=new Map();
  for(const [name,entry] of sectionAssets) {
    if(!name.startsWith('assets/'))continue;
    let absolute;
    try { absolute=await checkedPath(entry.note.vault,path.relative(entry.note.vault,entry.candidate)); }
    catch(error) {
      if(error.code!=='ENOENT')throw error;
      absolute=await checkedPath(entry.note.vault,path.relative(entry.note.vault,entry.alternate));
    }
    const bytes=await readFile(absolute);
    const publicName=`assets/${createHash('sha256').update(bytes).digest('hex')}${path.extname(name)}`;
    for(const note of notes)note.body=note.body.replaceAll(name,publicName);
    assetData.set(publicName,bytes);
  }
  // Validate the complete selection before replacing any previous public snapshot.
  const next = path.join(path.dirname(destination), ".content-next");
  const previous = path.join(path.dirname(destination), ".content-previous");
  for (const target of [next, previous]) {
    if (path.dirname(target) !== path.dirname(destination)) throw new Error("Invalid staging folder.");
    await rm(target, { recursive: true, force: true, maxRetries: 7, retryDelay: 150 });
  }
  await mkdir(next, { recursive: true });
  for (const note of notes) {
    const target = path.join(next, note.file);
    await mkdir(path.dirname(target), { recursive: true });
    await writeFile(target, `---\n${yaml.stringify(note.data)}---\n${note.body}`);
  }
  for (const file of usedAssets) {
    const target = path.join(next, file);
    await mkdir(path.dirname(target), { recursive: true });
    await copyFile(path.join(source, file), target);
  }
  for(const [file,bytes] of assetData) {
    const target=path.join(next,file);
    await mkdir(path.dirname(target),{recursive:true});await writeFile(target,bytes);
  }
  let hadPrevious = false;
  try { await moveFolder(destination, previous); hadPrevious = true; } catch (e) { if (e.code !== "ENOENT") throw e; }
  try { await moveFolder(next, destination); } catch (e) { if (hadPrevious) await moveFolder(previous, destination); throw e; }
  await rm(previous, { recursive: true, force: true, maxRetries: 7, retryDelay: 150 });
  return { records, noteCount: notes.length, assetCount: usedAssets.size+assetData.size };
}
