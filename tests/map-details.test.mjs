import assert from "node:assert/strict";
import test from "node:test";
import { mapDetails } from "../app/map/map-details.ts";

const camp = { title: "Chasm Base Camp", href: "/wiki/settlements/chasm-base-camp", summary: "People and services", map: "region-i", hexes: ["2217"] };
const prison = { title: "Prison rumor", href: "/wiki/party-knowledge/prison", summary: "Reported area", map: "region-i", hexes: ["1418", "1518", "1519"], location: "approximate" };
const records = [camp, prison];

test("Base Camp has one summary from a hex click and from a wiki map link", () => {
  for (const href of [null, camp.href]) {
    const details = mapDetails(records, { coordinate: "2217", title: camp.title }, href);
    assert.equal(details.primaryEntry, camp);
    assert.equal(details.sameLocation, true);
    assert.deepEqual(details.relatedEntries, []);
  }
});

test("an area lead stays separate from inspected field notes without repeating in related entries", () => {
  const details = mapDetails(records, { coordinate: "1418", title: "" }, prison.href);
  assert.equal(details.primaryEntry, prison);
  assert.equal(details.sameLocation, false);
  assert.deepEqual(details.relatedEntries, []);
  assert.deepEqual(mapDetails(records, null, prison.href).primaryEntry.hexes, ["1418", "1518", "1519"]);
});

test("changing to an unrelated location uses its own summary and missing wiki data keeps hex notes available", () => {
  assert.equal(mapDetails(records, { coordinate: "2217", title: camp.title }, null).primaryEntry, camp);
  const stale = mapDetails(records, { coordinate: "2217", title: camp.title }, prison.href);
  assert.equal(stale.activeEntry, undefined);
  assert.equal(stale.primaryEntry, camp);
  assert.deepEqual(stale.relatedEntries, []);
  assert.equal(mapDetails([], { coordinate: "2217", title: camp.title }, camp.href).primaryEntry, undefined);
});
