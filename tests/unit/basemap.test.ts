import type { StyleSpecification } from "maplibre-gl";
import { describe, expect, it } from "vitest";
import {
  OPENFREEMAP_STYLE_URL,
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
        id: "land",
        type: "fill",
        source: "test",
        paint: { "fill-color": "#111" },
      },
      { id: "road-primary", type: "line", source: "test" },
      { id: "building", type: "fill", source: "test" },
      { id: "building-3d", type: "fill-extrusion", source: "test" },
      { id: "road-label", type: "symbol", source: "test" },
      { id: "place-label", type: "symbol", source: "test" },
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
    expect(layerIds).not.toContain("poi-restaurant");
    expect(layerIds).not.toContain("poi-shop");
  });

  it("does not mutate the provider style", () => {
    sanitizeBasemapStyle(sourceStyle);
    expect(sourceStyle.layers).toHaveLength(8);
  });
});
