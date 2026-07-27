import { describe, expect, it } from "vitest";
import {
  classifyBuilding,
  createBuildingTiers,
  createRoofDetails,
  enrichBuildingCollection,
} from "../../scripts/lib/building-enrichment.mjs";

const square = {
  type: "Polygon",
  coordinates: [
    [
      [-73.99, 40.74],
      [-73.989, 40.74],
      [-73.989, 40.741],
      [-73.99, 40.741],
      [-73.99, 40.74],
    ],
  ],
};

describe("building architectural enrichment", () => {
  it("classifies era, material, floor cadence, and height class deterministically", () => {
    const first = classifyBuilding({
      id: 42,
      height_ft: 240,
      ground_ft: 18,
      year: 1912,
    });
    const second = classifyBuilding({
      id: 42,
      height_ft: 240,
      ground_ft: 18,
      year: 1912,
    });

    expect(first).toEqual(second);
    expect(first).toMatchObject({
      era: "prewar",
      height_class: "tower",
      roofline: "setback",
      tier_count: 1,
      ground_ft: 18,
      style_family: "setback-deco",
      facade_rhythm: "vertical-tower-bays",
    });
    expect(first.floor_count).toBe(20);
    expect(["brick", "limestone", "terracotta"]).toContain(first.material);
    expect(first.facade_variant).toBeGreaterThanOrEqual(0);
    expect(first.facade_variant).toBeLessThanOrEqual(2);
    expect(first.material_basis).toBe("era-height-inference");
  });

  it("creates inset setback tiers that preserve the official roof height", () => {
    const properties = classifyBuilding({
      id: 7,
      height_ft: 640,
      year: 2022,
    });
    const tiers = createBuildingTiers(
      { type: "Feature", properties, geometry: square },
      properties,
    );

    expect(tiers).toHaveLength(2);
    expect(tiers[0].properties.tier_base_ft).toBe(
      properties.body_height_ft,
    );
    expect(tiers[1].properties.tier_height_ft).toBe(properties.height_ft);
    expect(tiers[0].geometry.coordinates[0][0][0]).toBeGreaterThan(
      square.coordinates[0][0][0],
    );
  });

  it("creates deterministic, compact rooftop silhouettes above official massing", () => {
    const properties = classifyBuilding({
      id: 6,
      height_ft: 120,
      year: 1910,
    });
    const details = createRoofDetails(
      { type: "Feature", properties, geometry: square },
      properties,
    );

    expect(properties.roof_feature).toBe("water-tower");
    expect(details).toHaveLength(1);
    expect(details[0].properties).toMatchObject({
      parent_id: 6,
      detail_kind: "water-tower",
      tier_base_ft: 125,
      tier_height_ft: 139,
      material: "wood",
    });
    expect(details[0].geometry.coordinates[0]).toHaveLength(11);
  });

  it("emits one enriched building layer and a separate close-range tier layer", () => {
    const result = enrichBuildingCollection({
      type: "FeatureCollection",
      features: [
        {
          type: "Feature",
          properties: { id: 11, height_ft: 220, year: 1930 },
          geometry: square,
        },
        {
          type: "Feature",
          properties: { id: 12, height_ft: 45, year: 1988 },
          geometry: square,
        },
      ],
    });

    expect(result.buildings.features).toHaveLength(2);
    expect(result.tiers.features).toHaveLength(2);
    expect(result.buildings.features[0].properties).toMatchObject({
      body_height_ft: 167.2,
      roofline: "setback",
      material_basis: "era-height-inference",
    });
    expect(result.tiers.features[0].properties.parent_id).toBe(11);
    expect(result.tiers.features[1].properties.detail_kind).toBe(
      "mechanical-penthouse",
    );
    expect(result.stats).toEqual({
      setbackTierCount: 1,
      roofDetailCount: 1,
    });
  });
});
