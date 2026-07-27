import type { LayerSpecification, StyleSpecification } from "maplibre-gl";
import { LOCAL_MAP_STYLE } from "./map-config";

export const OPENFREEMAP_STYLE_URL =
  "https://tiles.openfreemap.org/styles/liberty";

export type BasemapResult = {
  mode: "network" | "fallback";
  style: StyleSpecification;
};

const isRedundantBuildingLayer = (layer: LayerSpecification) => {
  const identifier = layer.id.toLowerCase();
  return (
    layer.type === "fill-extrusion" ||
    identifier.includes("building") ||
    identifier.includes("housenumber")
  );
};

const isHighNoisePointOfInterestLayer = (layer: LayerSpecification) =>
  layer.type === "symbol" &&
  /(^|[-_. ])(poi|amenity|shop|restaurant|cafe|bar|hotel|hospital|pharmacy|parking|attraction|school|college|university)($|[-_. ])/i.test(
    layer.id,
  );

export const sanitizeBasemapStyle = (
  style: StyleSpecification,
): StyleSpecification => ({
  ...style,
  name: "Sighted streets",
  layers: style.layers.filter(
    (layer) =>
      !isRedundantBuildingLayer(layer) &&
      !isHighNoisePointOfInterestLayer(layer),
  ),
});

export const loadBasemapStyle = async (): Promise<BasemapResult> => {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 4_000);

  try {
    const response = await fetch(OPENFREEMAP_STYLE_URL, {
      cache: "force-cache",
      signal: controller.signal,
    });
    if (!response.ok) {
      throw new Error(`Basemap request failed with ${response.status}.`);
    }
    return {
      mode: "network",
      style: sanitizeBasemapStyle(
        (await response.json()) as StyleSpecification,
      ),
    };
  } catch {
    return { mode: "fallback", style: LOCAL_MAP_STYLE };
  } finally {
    window.clearTimeout(timeout);
  }
};
