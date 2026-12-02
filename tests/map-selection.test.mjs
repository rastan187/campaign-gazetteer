import assert from "node:assert/strict";
import test from "node:test";
import { readMapSelection, mapSelectionHash, selectionForHex, hexPosition, hexBounds } from "../app/map/map-selection.ts";

test("existing single-hex URLs retain their meaning", () => {
  assert.deepEqual(readMapSelection("#hex-2217"), { entryHref: null, coordinate: "2217" });
  assert.equal(mapSelectionHash(null, "2217"), "#hex-2217");
});

test("an area URL preserves the lead while a player inspects a hex and can be reopened", () => {
  const entry = "/wiki/party-knowledge/prison-beneath-the-hills";
  assert.deepEqual(readMapSelection(mapSelectionHash(entry)), { entryHref: entry, coordinate: null });
  assert.deepEqual(readMapSelection(mapSelectionHash(entry, "1418")), { entryHref: entry, coordinate: "1418" });
  assert.equal(mapSelectionHash(null), "");
});

test("cluster fitting includes all three hexes and their staggered positions", () => {
  const cells = [{ column: 14, row: 18 }, { column: 15, row: 18 }, { column: 15, row: 19 }];
  const bounds = hexBounds(cells, 176);
  assert.ok(bounds.width > 176 && bounds.height > 176);
  for (const cell of cells) {
    const position = hexPosition(cell, 176);
    assert.ok(position.x >= bounds.left && position.x + 176 <= bounds.left + bounds.width);
    assert.ok(position.y >= bounds.top && position.y + 176 <= bounds.top + bounds.height);
  }
  assert.equal(hexBounds([], 176), null);
});

test("clicking another location replaces the rumor context in both selection and shared URL", () => {
  const entry = { href: "/wiki/party-knowledge/prison-beneath-the-hills", hexes: ["1418", "1518", "1519"] };
  for (const cell of [{ coordinate: "2217", title: "Chasm Base Camp" }, { coordinate: "1417", title: "" }, { coordinate: "1418", title: "A named site in the area" }]) {
    const selection = selectionForHex(entry, cell);
    assert.deepEqual(selection, { entryHref: null, coordinate: cell.coordinate });
    assert.equal(mapSelectionHash(selection.entryHref, selection.coordinate), `#hex-${cell.coordinate}`);
  }
});

test("an unnamed member hex can be inspected within the rumor, while a location-index choice replaces it", () => {
  const entry = { href: "/wiki/party-knowledge/prison", hexes: ["1418", "1518", "1519"] };
  const cell = { coordinate: "1418", title: "" };
  assert.deepEqual(selectionForHex(entry, cell), { entryHref: entry.href, coordinate: "1418" });
  assert.deepEqual(selectionForHex(entry, cell, true), { entryHref: null, coordinate: "1418" });
  assert.deepEqual(selectionForHex(undefined, cell), { entryHref: null, coordinate: "1418" });
  assert.deepEqual(readMapSelection(""), { entryHref: null, coordinate: null });
});
