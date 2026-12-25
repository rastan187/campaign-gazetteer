export type WikiRequest = { title: string; href: string; summary: string; status: string; statusLabel: string; resolution?: string };
export type WikiRecord = { title: string; href: string; summary: string; map: string | null; hexes: string[]; category?:string; status?:string; location?: string; statusLabel?: string; requests?: WikiRequest[] };

// A location reached through a hex and through its wiki link is one entry.
// Keep the information independent from whether its outline is visible.
export function mapDetails(records: WikiRecord[], cell: { coordinate: string; title: string } | null, entryHref: string | null) {
  const activeEntry = records.find((record) => record.href === entryHref && record.hexes.length > 0 && (!cell || record.hexes.includes(cell.coordinate)));
  const cellEntries = cell ? records.filter((record) => record.hexes.includes(cell.coordinate)) : [];
  const primaryEntry = activeEntry ?? cellEntries.find((record) => record.hexes.length === 1 && record.title.toLowerCase() === cell?.title.toLowerCase());
  const sameLocation = !!(cell && primaryEntry?.hexes.length === 1 && primaryEntry.hexes[0] === cell.coordinate);
  return { activeEntry, primaryEntry, sameLocation, relatedEntries: cellEntries.filter((record) => record.href !== primaryEntry?.href) };
}
