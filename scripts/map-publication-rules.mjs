import { readFile } from "node:fs/promises";
import path from "node:path";

export function overridePathForMap(mapPath) {
  const parsed = path.parse(mapPath);
  return path.join(parsed.dir, `${parsed.name}.player-overrides.json`);
}

export function overridePathsForMap(mapPath) {
  const parsed = path.parse(mapPath);
  // Dated saves of the same map share private rules beside the source files.
  const familyName = parsed.name.replace(/_\d{6}(?:\d{2})?$/, "");
  return [...new Set([
    path.join(parsed.dir, `${familyName}.player-overrides.json`),
    overridePathForMap(mapPath),
  ])];
}

export async function loadPrivateMapOverrides(mapPath) {
  const overridePath = overridePathForMap(mapPath);
  const loadedOverridePaths = [];
  const hideLayersWhileFogged = new Map();

  for (const candidatePath of overridePathsForMap(mapPath)) {
    let rawRules;
    try {
      rawRules = JSON.parse(await readFile(candidatePath, "utf8"));
    } catch (error) {
      if (error?.code === "ENOENT") continue;
      throw error;
    }
    loadedOverridePaths.push(candidatePath);

    for (const [coordinate, layers] of Object.entries(rawRules.hideLayersWhileFogged ?? {})) {
      if (!/^\d{4}$/.test(coordinate) || !Array.isArray(layers)) {
        throw new Error(`Invalid private map override for '${coordinate}'.`);
      }
      if (layers.some((layer) => typeof layer !== "string" || !layer.trim())) {
        throw new Error(`Private map override '${coordinate}' has an invalid layer name.`);
      }
      const hiddenLayers = hideLayersWhileFogged.get(coordinate) ?? new Set();
      for (const layer of layers) hiddenLayers.add(layer);
      hideLayersWhileFogged.set(coordinate, hiddenLayers);
    }
  }

  return { overridePath, loadedOverridePaths, hideLayersWhileFogged };
}
