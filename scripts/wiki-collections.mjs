const markdownText = (value) => String(value).replace(/[\\`*_[\]<>#|]/g, "\\$&");

export function knowledgeCollection(notes) {
  const entries = notes.filter((note) => note.data.kind === "knowledge");
  const groups = [
    ["Rumors", (note) => note.data.category === "rumor" && !retired(note)],
    ["Requests", (note) => note.data.category === "request" && !retired(note)],
    ["Known information", (note) => !["rumor", "request"].includes(note.data.category) && !retired(note)],
    ["Resolved", retired],
  ];
  return groups.map(([title, includes]) => {
    const selected = entries.filter(includes).sort((a, b) => String(a.data.title).localeCompare(String(b.data.title)));
    if (!selected.length) return "";
    return `## ${title}\n\n` + selected.map((note) => {
      const summary = note.lifecycle?.summary ?? note.data.summary;
      if (typeof summary !== "string" || !summary.trim()) throw new Error(`Add a short summary for the Party Knowledge overview: ${note.file}`);
      const section = /^## Rumor\s*$/m.test(note.body) ? "#Rumor" : /^## What the party knows\s*$/m.test(note.body) ? "#What the party knows" : "";
      const map = note.data.hexes?.length ? ` · [Show ${note.data.location === "approximate" ? "reported area" : "location"} on map](/campaign-gazetteer/map/#entry=${encodeURIComponent(note.slug)})` : "";
      const status = retired(note) ? ` — ${note.lifecycle?.statusLabel ?? "Resolved"}` : "";
      return `### ${markdownText(note.data.title ?? note.file.replace(/\.md$/, ""))}${status}\n\n${markdownText(summary)}\n\n![[${note.file.replace(/\.md$/i, "")}${section}]]\n\n[[${note.file.replace(/\.md$/i, "")}|Read full entry]]${map}\n`;
    }).join("\n");
  }).filter(Boolean).join("\n");
}

function retired(note) { return ["resolved", "closed", "archived"].includes(note.data.status); }

// Groups describe subjects. A coordinate is a way into the same place record.
export const directories = [
  { title: "Party Knowledge", folder: "Party Knowledge", kinds: ["knowledge"] },
  { title: "People", folder: "People", kinds: ["person"] },
  { title: "Places", folder: "Settlements", kinds: ["settlement", "place"] },
  { title: "Factions", folder: "Factions", kinds: ["faction"] },
  { title: "Items", folder: "Items", kinds: ["item"] },
  { title: "World", folder: "World", kinds: ["world"] },
];

export function addDirectories(notes, slugify) {
  const home = notes.find(note => note.file === "index.md" && note.data.collection === "reference");
  if (!home) return;
  const links = [];
  for (const { title, folder, kinds } of directories) {
    const entries = notes.filter(note => kinds.includes(note.data.kind))
      .sort((a, b) => a.data.title.localeCompare(b.data.title));
    const file = folder + "/index.md";
    let index = notes.find(note => note.file === file);
    if (!index && !entries.length) continue;
    if (!index) {
      if (folder === "Party Knowledge") throw new Error("Missing Party Knowledge overview");
      index = { file, slug: slugify(file), data: { title, publish: true, collection: "directory" }, body: "<!-- campaign:entries -->\n\n[[index|Campaign Reference]]\n" };
      notes.push(index);
    }
    const link = "[[" + folder + "/index|" + title + "]]";
    if (entries.length) {
      const count = kinds.includes("knowledge")
        ? entries.filter(entry => !retired(entry)).length + " active"
        : String(entries.length);
      links.push("- **" + link + "** · " + count);
    }
    if (index.data.collection === "directory") {
      const rows = entries.map(note => {
        const label = "[[" + note.file.slice(0, -3) + "|" + markdownText(note.data.title) + "]]";
        // Use only the exported text. Never infer a location from a GM property.
        const first = note.body.trim().split(/\r?\n/)[0];
        const plain = first.replace(/\[\[([^\]|]+)\|([^\]]+)\]\]/g, "$2");
        const excerpt = note.data.summary || (note.data.kind === "person" && /^[\p{L}\d]/u.test(plain) && !/[\[\]<>]/.test(plain) ? plain : "");
        const location = note.data.hexes?.length && (note.data.location ?? "known") === "known"
          ? " · " + [note.data.hexes].flat().join(", ") : "";
        return "- **" + label + "**" + location + (excerpt && !excerpt.includes("[[") ? " — " + markdownText(excerpt) : "");
      });
      if (!index.body.includes("<!-- campaign:entries -->")) throw new Error("Missing directory marker in " + file);
      index.body = index.body.replace("<!-- campaign:entries -->", () => rows.join("\n") || "No entries yet.");
    }
    for (const entry of entries) {
      if (!entry.body.includes(folder + "/index")) entry.body += "\n\n" + link + "\n";
    }
  }
  if (!home.body.includes("<!-- campaign:entries -->")) throw new Error("Missing reference directory marker");
  home.body = home.body.replace("<!-- campaign:entries -->", () => links.join("\n"));
}
