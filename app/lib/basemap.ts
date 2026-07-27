import type { LayerSpecification, StyleSpecification } from "maplibre-gl";
import { LOCAL_MAP_STYLE } from "./map-config";

export const OPENFREEMAP_STYLE_URL =
  "https://tiles.openfreemap.org/styles/liberty";

export type BasemapResult = {
  mode: "network" | "fallback";
  style: StyleSpecification;
};

export const SIGHTED_BASEMAP_THEME = {
  background: "#071419",
  surface: "#111a19",
  water: "#071820",
  park: "#1b2a23",
  sand: "#353127",
  industrial: "#1a211f",
  motorway: "#8c7559",
  primaryRoad: "#716b5d",
  secondaryRoad: "#565b54",
  minorRoad: "#3c4844",
  rail: "#3e5557",
  waterway: "#1b3942",
  boundary: "#34423f",
  label: "#c8c4b4",
  placeLabel: "#ddd5be",
  roadLabel: "#9fa096",
  waterLabel: "#7799a2",
  labelHalo: "#071011",
} as const;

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

const isProviderChromeLayer = (layer: LayerSpecification) =>
  layer.type === "symbol" &&
  /(^|[-_. ])((?:highway|road)[-_. ]?shield|aeroway|airport[-_. ]?gate)($|[-_. ])/i.test(
    layer.id,
  );

const getSurfaceColor = (identifier: string) => {
  if (/(water|ocean|river|lake)/.test(identifier)) {
    return SIGHTED_BASEMAP_THEME.water;
  }
  if (/(park|grass|wood|forest|garden|cemetery)/.test(identifier)) {
    return SIGHTED_BASEMAP_THEME.park;
  }
  if (/(sand|beach|dune)/.test(identifier)) {
    return SIGHTED_BASEMAP_THEME.sand;
  }
  if (/(industrial|commercial|airport|aerodrome)/.test(identifier)) {
    return SIGHTED_BASEMAP_THEME.industrial;
  }
  return SIGHTED_BASEMAP_THEME.surface;
};

const getLineColor = (identifier: string) => {
  if (/(motorway|trunk)/.test(identifier)) {
    return SIGHTED_BASEMAP_THEME.motorway;
  }
  if (/primary/.test(identifier)) {
    return SIGHTED_BASEMAP_THEME.primaryRoad;
  }
  if (/secondary/.test(identifier)) {
    return SIGHTED_BASEMAP_THEME.secondaryRoad;
  }
  if (/(road|street|tertiary|minor|service|path|pedestrian)/.test(identifier)) {
    return SIGHTED_BASEMAP_THEME.minorRoad;
  }
  if (/(rail|transit)/.test(identifier)) {
    return SIGHTED_BASEMAP_THEME.rail;
  }
  if (/(water|river|stream|canal)/.test(identifier)) {
    return SIGHTED_BASEMAP_THEME.waterway;
  }
  if (/(boundary|admin)/.test(identifier)) {
    return SIGHTED_BASEMAP_THEME.boundary;
  }
  return SIGHTED_BASEMAP_THEME.minorRoad;
};

const getLabelColor = (identifier: string) => {
  if (/(water|ocean|river|lake)/.test(identifier)) {
    return SIGHTED_BASEMAP_THEME.waterLabel;
  }
  if (/(road|street|highway|path)/.test(identifier)) {
    return SIGHTED_BASEMAP_THEME.roadLabel;
  }
  if (/(place|city|town|village|neighbourhood|neighborhood|suburb)/.test(identifier)) {
    return SIGHTED_BASEMAP_THEME.placeLabel;
  }
  return SIGHTED_BASEMAP_THEME.label;
};

export const rethemeBasemapLayer = (
  layer: LayerSpecification,
): LayerSpecification => {
  const identifier = layer.id.toLowerCase();
  const paint = {
    ...(("paint" in layer ? layer.paint : undefined) ?? {}),
  } as Record<string, unknown>;

  if (layer.type === "background") {
    paint["background-color"] = SIGHTED_BASEMAP_THEME.background;
  } else if (layer.type === "fill") {
    delete paint["fill-pattern"];
    paint["fill-color"] = getSurfaceColor(identifier);
    paint["fill-opacity"] = /(water|park|grass|wood|forest|garden)/.test(
      identifier,
    )
      ? 0.96
      : 0.9;
  } else if (layer.type === "line") {
    paint["line-color"] = getLineColor(identifier);
    paint["line-opacity"] = /(motorway|trunk|primary)/.test(identifier)
      ? 0.86
      : 0.68;
  } else if (layer.type === "symbol") {
    paint["text-color"] = getLabelColor(identifier);
    paint["text-halo-color"] = SIGHTED_BASEMAP_THEME.labelHalo;
    paint["text-halo-width"] = 1.25;
    paint["text-halo-blur"] = 0.5;
    paint["text-opacity"] = 0.86;
    paint["icon-opacity"] = 0.18;
  } else {
    return { ...layer };
  }

  return { ...layer, paint } as LayerSpecification;
};

export const sanitizeBasemapStyle = (
  style: StyleSpecification,
): StyleSpecification => ({
  ...style,
  name: "Sighted material city",
  layers: style.layers
    .filter(
      (layer) =>
        !isRedundantBuildingLayer(layer) &&
        !isHighNoisePointOfInterestLayer(layer) &&
        !isProviderChromeLayer(layer),
    )
    .map(rethemeBasemapLayer),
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
