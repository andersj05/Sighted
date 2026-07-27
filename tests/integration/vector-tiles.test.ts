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
    expect(manifest.architecturalModel.version).toBe(3);
    expect(manifest.architecturalModel.interpretiveFields).toContain(
      "facade_variant",
    );
    expect(manifest.roofDetailCount).toBeGreaterThan(1_000);
    expect(manifest.setbackTierCount).toBeGreaterThan(1_000);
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
    const building = buildings.feature(0).properties;
    expect(Number(building.height_ft)).toBeGreaterThan(0);
    expect(Number(building.body_height_ft)).toBeGreaterThan(0);
    expect(building).toHaveProperty("era");
    expect(building).toHaveProperty("material");
    expect(building).toHaveProperty("facade_variant");
    expect(Number(building.facade_variant)).toBeGreaterThanOrEqual(0);
    expect(Number(building.facade_variant)).toBeLessThanOrEqual(2);
    expect(building.material_basis).toBe("era-height-inference");
    expect(building).toHaveProperty("floor_count");
    expect(building).toHaveProperty("style_family");
    expect(building).toHaveProperty("facade_rhythm");
    expect(building).toHaveProperty("roof_feature");
  });

  it("ships close-range setback geometry only in neighborhood tiles", async () => {
    const bytes = await readFile(
      new URL(
        "public/data/manhattan-buildings/15/9648/12317.pbf",
        root,
      ),
    );
    const tile = new VectorTile(new PbfReader(bytes));
    const tiers = tile.layers["building-tiers"];

    expect(tiers).toBeDefined();
    expect(tiers.length).toBeGreaterThan(0);
    expect(Number(tiers.feature(0).properties.tier_height_ft)).toBeGreaterThan(
      Number(tiers.feature(0).properties.tier_base_ft),
    );
    const details = Array.from({ length: tiers.length }, (_, index) =>
      tiers.feature(index),
    ).filter((feature) => feature.properties.detail_kind);
    expect(details.length).toBeGreaterThan(0);
  });
});
