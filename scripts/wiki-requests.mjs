export const markdownText = (value) => String(value).replace(/[\\`*_[\]<>#|]/g, "\\$&");
const withoutExtension = (note) => note.file.replace(/\.md$/i, "");
const title = (note) => note.data.title ?? withoutExtension(note);
const link = (note) => `[[${withoutExtension(note)}|${markdownText(title(note))}]]`;
export const requestRecord = (note) => ({ title: title(note), href: `/wiki/${note.slug}`, ...note.lifecycle });

// All relationships originate on a public knowledge entry. Never infer membership
// from prose or load an unpublished target to populate a public page.
export function prepareKnowledge(notes, resolveNote) {
  for (const note of notes.filter((note) => note.data.kind === "knowledge")) {
    const status = note.data.status ?? "active";
    const statuses = { active: "active", open: "active", resolved: "resolved", closed: "resolved", archived: "archived" };
    const normalized = typeof status === "string" && Object.hasOwn(statuses, status) ? statuses[status] : undefined;
    if (!normalized) throw new Error(`Use active or resolved (legacy open/closed/archived are supported) for status in ${note.file}`);
    if (typeof note.data.summary !== "string" || !note.data.summary.trim()) throw new Error(`Add a short summary for the Party Knowledge overview: ${note.file}`);
    if (note.data.resolution != null && typeof note.data.resolution !== "string") throw new Error(`Resolution must be text in ${note.file}`);
    const resolution = note.data.resolution?.trim() ?? "";
    note.lifecycle = { status: normalized, statusLabel: normalized === "active" ? "Active" : normalized === "archived" ? "Archived" : "Resolved", resolution,
      summary: normalized === "active" ? note.data.summary : resolution || (normalized === "archived" ? "This entry has been archived." : "This entry has been resolved.") };
    note.associations = [];
    for (const [field, kind] of [["people", "person"], ["places", "settlement"]]) {
      const values = note.data[field] ?? [];
      if (!Array.isArray(values)) throw new Error(`${field} must be a list of public note links in ${note.file}`);
      for (const value of values) {
        if (typeof value !== "string") throw new Error(`${field} must contain public note links in ${note.file}`);
        const target = value.replace(/^\[\[([\s\S]*)\]\]$/, "$1").split("|")[0];
        if (target.includes("#")) throw new Error(`Use a whole-note association in ${note.file}`);
        const related = resolveNote(target, note);
        if (!related || (related.data.kind !== kind && !(field === "places" && related.data.kind === "place"))) {
          throw new Error(`Expected a public ${kind === "settlement" ? "settlement or other place" : kind} in ${field} of ${note.file}`);
        }
        if (!note.associations.includes(related)) note.associations.push(related);
      }
    }
    for (const related of note.associations) (related.relatedKnowledge ??= []).push(note);
  }
  for (const note of notes) note.relatedKnowledge?.sort((a, b) => title(a).localeCompare(title(b)));
}

export function relatedSections(note) {
  const entries = note.relatedKnowledge ?? [];
  const requests = entries.filter((entry) => entry.data.category === "request");
  const sections = [
    ["Outstanding requests", requests.filter((entry) => entry.lifecycle.status === "active")],
    ["Past requests", requests.filter((entry) => entry.lifecycle.status !== "active")],
    ["Related knowledge", entries.filter((entry) => entry.data.category !== "request")],
  ];
  return sections.filter(([, entries]) => entries.length).map(([heading, entries]) => `## ${heading}\n\n${entries.map((entry) => `- ${link(entry)} — **${entry.lifecycle.statusLabel}**: ${markdownText(entry.lifecycle.summary)}`).join("\n")}`).join("\n\n");
}

export function decorateKnowledge(note) {
  if (!note.lifecycle) return;
  const { statusLabel, status, resolution } = note.lifecycle;
  const outcome = status !== "active" && resolution ? `\n> **Outcome:** ${markdownText(resolution)}\n` : "";
  const connections = note.associations.length ? `\n\n## Related people and places\n\n${note.associations.map(link).join(" · ")}\n` : "";
  note.body = `> **Status: ${statusLabel}**\n${outcome}\n${note.body}${connections}`;
}

export function inlineRequests(note, person) {
  const requests = (note.relatedKnowledge ?? []).filter((entry) => entry.data.category === "request" && entry.associations.includes(person));
  return requests.map((entry) => `${link(entry)} — ${entry.lifecycle.statusLabel}${entry.lifecycle.status !== "active" && entry.lifecycle.resolution ? `: ${markdownText(entry.lifecycle.resolution)}` : ""}`).join("; ") || "No outstanding requests.";
}
