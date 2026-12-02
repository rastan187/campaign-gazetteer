import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";
import test from "node:test";
import { loadPrivateMapOverrides, overridePathsForMap } from "../scripts/map-publication-rules.mjs";

const run = promisify(execFile);
const projectRoot = fileURLToPath(new URL("../", import.meta.url));

async function fixture(t) {
  const root = await mkdtemp(path.join(os.tmpdir(), "map-rules-test-"));
  t.after(async () => {
    assert.equal(path.dirname(root), path.resolve(os.tmpdir()));
    assert.ok(path.basename(root).startsWith("map-rules-test-"));
    await rm(root, { recursive: true, force: true });
  });
  return root;
}

async function rules(root, name, hideLayersWhileFogged) {
  await writeFile(path.join(root, `${name}.player-overrides.json`), JSON.stringify({ hideLayersWhileFogged }));
}

test("dated saves load shared rules; undated names use one exact sidecar", () => {
  for (const name of ["region1_101526", "region1_20261015"]) {
    assert.deepEqual(overridePathsForMap(path.join("maps", `${name}.map`)), [
      path.join("maps", "region1.player-overrides.json"),
      path.join("maps", `${name}.player-overrides.json`),
    ]);
  }
  assert.deepEqual(overridePathsForMap("region1.map"), ["region1.player-overrides.json"]);
  assert.deepEqual(overridePathsForMap("region1_123.map"), ["region1_123.player-overrides.json"]);
});

test("renamed saves retain shared concealment and combine save-specific rules", async (t) => {
  const root = await fixture(t);
  await rules(root, "region1", { "0101": ["Roads"] });
  await rules(root, "region1_101526", { "0101": ["Roads 2"], "0201": ["Water"] });
  const current = await loadPrivateMapOverrides(path.join(root, "region1_101526.map"));
  assert.deepEqual([...current.hideLayersWhileFogged.get("0101")], ["Roads", "Roads 2"]);
  assert.deepEqual([...current.hideLayersWhileFogged.get("0201")], ["Water"]);
  const renamed = await loadPrivateMapOverrides(path.join(root, "region1_101626.map"));
  assert.deepEqual([...renamed.hideLayersWhileFogged.get("0101")], ["Roads"]);
  const other = await loadPrivateMapOverrides(path.join(root, "region2_101526.map"));
  assert.equal(other.hideLayersWhileFogged.size, 0);
});

test("legacy exact sidecars work without a shared file", async (t) => {
  const root = await fixture(t);
  await rules(root, "region1_101526", { "0101": ["Roads"] });
  const result = await loadPrivateMapOverrides(path.join(root, "region1_101526.map"));
  assert.equal(result.loadedOverridePaths.length, 1);
  assert.deepEqual([...result.hideLayersWhileFogged.get("0101")], ["Roads"]);
});

test("invalid shared rules stop publication instead of silently revealing tiles", async (t) => {
  const root = await fixture(t);
  await rules(root, "region1", { "0101": [null] });
  await assert.rejects(loadPrivateMapOverrides(path.join(root, "region1_101526.map")), /invalid layer name/);
});

test("generator and privacy check conceal trails across dated saves and reveal them after fog removal", async (t) => {
  const root = await fixture(t);
  const assetRoot = path.join(root, "assets");
  await mkdir(assetRoot);
  for (const name of ["terrain", "trail", "feature"]) {
    await writeFile(path.join(assetRoot, `${name}.png`), name);
  }
  await rules(root, "region1", { "0101": ["Roads", "Roads 2"], "0201": ["Roads", "Roads 2"] });
  const tile = (name) => ({ source: `HPS Cartography Kit:/${name}.png` });
  const sourceMap = {
    width: 2, height: 1, flatTop: false, topStaggered: false,
    infoLayer: [{ label: { text: "0101 Secret" }, data: "Secret notes" }, { label: { text: "0201 Known" }, data: "Known notes" }],
    layers: [
      { label: "Base", tiles: [tile("terrain"), tile("terrain")] },
      { label: "Roads", tiles: [tile("trail"), tile("trail")] },
      { label: "Roads 2", tiles: [tile("trail"), tile("trail")] },
      { label: "Features", tiles: [tile("feature"), tile("feature")] },
      { label: "FOW", tiles: [{ source: "Fog of War://fog.png" }, null] },
    ],
  };
  for (const name of ["region1_101526", "region1_101626"]) {
    const mapPath = path.join(root, `${name}.map`);
    await writeFile(mapPath, JSON.stringify(sourceMap));
    await run(process.execPath, [path.join(projectRoot, "scripts/build-hex-map.mjs"), mapPath, assetRoot], { cwd: root });
    await run(process.execPath, [path.join(projectRoot, "scripts/check-player-map.mjs"), mapPath], { cwd: root });
    const output = JSON.parse(await readFile(path.join(root, "content/region1-player-map.json"), "utf8"));
    assert.deepEqual(output.cells[0].tiles.map((item) => item.layer), ["Base"]);
    assert.equal(output.cells[0].title, "");
    assert.equal(output.cells[0].description, "");
    assert.deepEqual(output.cells[1].tiles.map((item) => item.layer), ["Base", "Roads", "Roads 2", "Features"]);
    assert.equal(output.cells[1].title, "Known");
  }
});
