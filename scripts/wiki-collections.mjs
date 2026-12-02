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
