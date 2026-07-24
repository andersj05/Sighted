// @vitest-environment node

import { readFile, stat } from "node:fs/promises";
import { VectorTile } from "@mapbox/vector-tile";
import { PbfReader } from "pbf";
import { describe, expect, it } from "vitest";

const root = new URL("../../", import.meta.url);

describe("bundled Manhattan vector tiles", () => {
  it("ships the complete dataset manifest and MapLibre worker assets", async () => {
    const manifest = JSON.parse(
      await readFile(
        new URL("public/data/manhattan-buildings/manifest.json", root),
        "utf8",
      ),
    );
    expect(manifest.featureCount).toBeGreaterThan(40_000);
    expect(manifest.tileCount).toBeGreaterThan(1_000);
    expect(manifest.bounds).toEqual([-74.0479, 40.6829, -73.9067, 40.882]);

    const worker = await stat(
      new URL("public/vendor/maplibre-gl-worker.mjs", root),
    );
    const shared = await stat(
      new URL("public/vendor/maplibre-gl-shared.mjs", root),
    );
    expect(worker.size).toBeGreaterThan(10_000);
    expect(shared.size).toBeGreaterThan(400_000);
  });

  it("decodes a representative Midtown tile with the expected source layer", async () => {
    const bytes = await readFile(
      new URL(
        "public/data/manhattan-buildings/13/2412/3079.pbf",
        root,
      ),
    );
    const tile = new VectorTile(new PbfReader(bytes));
    const buildings = tile.layers.buildings;

    expect(buildings).toBeDefined();
    expect(buildings.length).toBeGreaterThan(1_000);
    expect(buildings.feature(0).properties.height_ft).toBeGreaterThan(0);
  });
});
