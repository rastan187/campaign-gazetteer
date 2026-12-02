export type MapSelection = { entryHref: string | null; coordinate: string | null };

export function selectionForHex(entry: { href: string; hexes: string[] } | undefined, cell: { coordinate: string; title: string }, fromIndex = false): MapSelection {
  const inspectingArea = entry && !fromIndex && !cell.title && entry.hexes.includes(cell.coordinate);
  return { entryHref: inspectingArea ? entry.href : null, coordinate: cell.coordinate };
}

export function readMapSelection(hash: string): MapSelection {
  const single = hash.match(/^#hex-(\d{4})$/);
  if (single) return { entryHref: null, coordinate: single[1] };
  const parameters = new URLSearchParams(hash.replace(/^#/, ""));
  const entry = parameters.get("entry");
  const coordinate = parameters.get("hex");
  return {
    entryHref: entry && !entry.startsWith("/") && !entry.split("/").includes("..") ? `/wiki/${entry}` : null,
    coordinate: coordinate && /^\d{4}$/.test(coordinate) ? coordinate : null,
  };
}

export function mapSelectionHash(entryHref: string | null, coordinate: string | null = null) {
  if (!entryHref) return coordinate ? `#hex-${coordinate}` : "";
  const entry = encodeURIComponent(entryHref.replace(/^\/wiki\//, ""));
  return `#entry=${entry}${coordinate ? `&hex=${coordinate}` : ""}`;
}

export function hexPosition(cell: { column: number; row: number }, tileSize: number) {
  return {
    x: (cell.column - 1) * tileSize * .79 + ((cell.row - 1) % 2) * tileSize * .395,
    y: (cell.row - 1) * tileSize * .68,
  };
}

export function hexBounds(cells: { column: number; row: number }[], tileSize: number) {
  if (!cells.length) return null;
  const positions = cells.map((cell) => hexPosition(cell, tileSize));
  const left = Math.min(...positions.map((point) => point.x));
  const top = Math.min(...positions.map((point) => point.y));
  const right = Math.max(...positions.map((point) => point.x)) + tileSize;
  const bottom = Math.max(...positions.map((point) => point.y)) + tileSize;
  return { left, top, width: right - left, height: bottom - top };
}
