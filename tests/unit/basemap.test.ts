import type { StyleSpecification } from "maplibre-gl";
import { describe, expect, it } from "vitest";
import {
  OPENFREEMAP_STYLE_URL,
  SIGHTED_BASEMAP_THEME,
  sanitizeBasemapStyle,
} from "../../app/lib/basemap";

describe("street basemap", () => {
  const sourceStyle: StyleSpecification = {
    version: 8,
    sources: {
      test: {
        type: "geojson",
        data: { type: "FeatureCollection", features: [] },
      },
    },
    layers: [
      {
        id: "background",
        type: "background",
        paint: { "background-color": "#fff" },
      },
      {
        id: "land",
        type: "fill",
        source: "test",
        paint: { "fill-color": "#111", "fill-pattern": "provider-texture" },
      },
      { id: "water", type: "fill", source: "test" },
      { id: "park-fill", type: "fill", source: "test" },
      {
        id: "road-primary",
        type: "line",
        source: "test",
        paint: { "line-color": "#fff", "line-width": 3 },
      },
      { id: "road-minor", type: "line", source: "test" },
      { id: "building", type: "fill", source: "test" },
      { id: "building-3d", type: "fill-extrusion", source: "test" },
      { id: "road-label", type: "symbol", source: "test" },
      { id: "place-label", type: "symbol", source: "test" },
      { id: "highway-shield", type: "symbol", source: "test" },
      { id: "poi-restaurant", type: "symbol", source: "test" },
      { id: "poi-shop", type: "symbol", source: "test" },
    ],
  };

  it("uses the official keyless OpenFreeMap Liberty style", () => {
    expect(OPENFREEMAP_STYLE_URL).toBe(
      "https://tiles.openfreemap.org/styles/liberty",
    );
  });

  it("keeps streets and place labels while removing buildings and noisy POIs", () => {
    const sanitized = sanitizeBasemapStyle(sourceStyle);
    const layerIds = sanitized.layers.map((layer) => layer.id);

    expect(layerIds).toContain("road-primary");
    expect(layerIds).toContain("road-label");
    expect(layerIds).toContain("place-label");
    expect(layerIds).not.toContain("building");
    expect(layerIds).not.toContain("building-3d");
    expect(layerIds).not.toContain("highway-shield");
    expect(layerIds).not.toContain("poi-restaurant");
    expect(layerIds).not.toContain("poi-shop");
  });

  it("recolors provider geometry and labels into the Sighted visual system", () => {
    const sanitized = sanitizeBasemapStyle(sourceStyle);
    const layer = (id: string) =>
      sanitized.layers.find((candidate) => candidate.id === id);

    expect(layer("background")?.paint).toMatchObject({
      "background-color": SIGHTED_BASEMAP_THEME.background,
    });
    expect(layer("land")?.paint).toMatchObject({
      "fill-color": SIGHTED_BASEMAP_THEME.surface,
    });
    expect(layer("land")?.paint).not.toHaveProperty("fill-pattern");
    expect(layer("water")?.paint).toMatchObject({
      "fill-color": SIGHTED_BASEMAP_THEME.water,
    });
    expect(layer("park-fill")?.paint).toMatchObject({
      "fill-color": SIGHTED_BASEMAP_THEME.park,
    });
    expect(layer("road-primary")?.paint).toMatchObject({
      "line-color": SIGHTED_BASEMAP_THEME.primaryRoad,
      "line-width": 3,
    });
    expect(layer("road-minor")?.paint).toMatchObject({
      "line-color": SIGHTED_BASEMAP_THEME.minorRoad,
    });
    expect(layer("road-label")?.paint).toMatchObject({
      "text-color": SIGHTED_BASEMAP_THEME.roadLabel,
      "text-halo-color": SIGHTED_BASEMAP_THEME.labelHalo,
    });
    expect(layer("place-label")?.paint).toMatchObject({
      "text-color": SIGHTED_BASEMAP_THEME.placeLabel,
    });
  });

  it("does not mutate the provider style", () => {
    const originalLandPaint = {
      ...(sourceStyle.layers.find(({ id }) => id === "land")?.paint ?? {}),
    };
    sanitizeBasemapStyle(sourceStyle);
    expect(sourceStyle.layers).toHaveLength(13);
    expect(
      sourceStyle.layers.find(({ id }) => id === "land")?.paint,
    ).toEqual(originalLandPaint);
  });
});
