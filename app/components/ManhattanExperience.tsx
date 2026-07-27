"use client";

import {
  ArrowUpRight,
  Clock3,
  Footprints,
  Layers3,
  MapPin,
  Route,
  Sun,
  X,
} from "lucide-react";
import type {
  Feature,
  FeatureCollection,
  Polygon,
} from "geojson";
import type {
  GeoJSONSource,
  Map as MapLibreMap,
  MapMouseEvent,
  StyleSpecification,
} from "maplibre-gl";
import * as maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  buildRouteSteps,
  buildWalkingRoute,
  rankVenues,
  type Landmark,
  type RankedVenue,
} from "../lib/discovery";
import { loadBasemapStyle, type BasemapResult } from "../lib/basemap";
import {
  DEFAULT_ORIGIN,
  INITIAL_VIEW,
  isInsideManhattan,
  MANHATTAN_BOUNDS,
  type Origin,
} from "../lib/map-config";
import {
  formatManhattanTime,
  getManhattanMinutesNow,
  getSolarPosition,
} from "../lib/solar";
import {
  FACADE_PATTERNS,
  getArchitectureColorExpression,
  type ArchitectureLens,
} from "../lib/architecture";
import { SUN_ANCHOR, WorldSunLayer } from "../lib/world-sun";
import {
  ArchitectureControls,
  type ArchitectureDetail,
} from "./ArchitectureControls";
import {
  BuildingInspector,
  type BuildingSelection,
} from "./BuildingInspector";
import { DiscoveryControls } from "./DiscoveryControls";
import {
  ExperienceModeRail,
  type ExperienceMode,
} from "./ExperienceModeRail";
import { SolarOrbit } from "./SolarOrbit";

type DataManifest = {
  featureCount: number;
  tierFeatureCount?: number;
  roofDetailCount?: number;
  setbackTierCount?: number;
  tileCount: number;
  tileBytes: number;
  generatedAt: string;
};

type LightPalette = {
  building: string;
  buildingTop: string;
  land: string;
  landEdge: string;
  light: string;
  shadow: string;
  sky: string;
  water: string;
};

type ScenePreset = {
  label: string;
  minutes: number;
};

const EMPTY_FEATURES: FeatureCollection = {
  type: "FeatureCollection",
  features: [],
};

const SCENE_PRESETS: ScenePreset[] = [
  { label: "Morning", minutes: 480 },
  { label: "High sun", minutes: 780 },
  { label: "Golden", minutes: 1140 },
];

const formatCount = (value: number) =>
  new Intl.NumberFormat("en-US", { notation: "compact" }).format(value);

const motionDuration = (duration: number) =>
  typeof window !== "undefined" &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ? 0
    : duration;

const getLightPalette = (elevation: number): LightPalette => {
  if (elevation <= -5) {
    return {
      building: "#222b38",
      buildingTop: "#354154",
      land: "#101821",
      landEdge: "#314052",
      light: "#7190c7",
      shadow: "#02050a",
      sky: "#05080d",
      water: "#070d14",
    };
  }
  if (elevation <= 7) {
    return {
      building: "#9d654d",
      buildingTop: "#efaa70",
      land: "#27211f",
      landEdge: "#aa6d4e",
      light: "#ffad68",
      shadow: "#08070a",
      sky: "#17131a",
      water: "#0d1119",
    };
  }
  if (elevation <= 24) {
    return {
      building: "#a9815e",
      buildingTop: "#e6bd82",
      land: "#242723",
      landEdge: "#9a8765",
      light: "#ffd08a",
      shadow: "#0a0c0d",
      sky: "#121b20",
      water: "#0a141a",
    };
  }
  return {
    building: "#89918b",
    buildingTop: "#d8d2be",
    land: "#202724",
    landEdge: "#708078",
    light: "#fff0c3",
    shadow: "#0d1111",
    sky: "#101c21",
    water: "#09151b",
  };
};

const INITIAL_PALETTE = getLightPalette(20);

const createOriginMarker = () => {
  const marker = document.createElement("div");
  marker.className = "origin-marker";
  marker.setAttribute("aria-hidden", "true");
  marker.innerHTML = "<span></span><i></i>";
  return marker;
};

const createDestinationMarker = () => {
  const marker = document.createElement("div");
  marker.className = "destination-marker";
  marker.setAttribute("aria-hidden", "true");
  marker.innerHTML = "<span></span>";
  return marker;
};

const createWalkZone = (
  origin: Origin,
  minutes: number,
): Feature<Polygon> => {
  const radiusMeters = minutes * 78;
  const latitudeRadians = (origin.latitude * Math.PI) / 180;
  const coordinates: [number, number][] = [];

  for (let index = 0; index <= 56; index += 1) {
    const angle = (index / 56) * Math.PI * 2;
    coordinates.push([
      origin.longitude +
        (Math.cos(angle) * radiusMeters) /
          (111_320 * Math.cos(latitudeRadians)),
      origin.latitude + (Math.sin(angle) * radiusMeters) / 111_320,
    ]);
  }

  return {
    type: "Feature",
    properties: { minutes },
    geometry: { type: "Polygon", coordinates: [coordinates] },
  };
};

const convexHull = (points: [number, number][]) => {
  const unique = [...new Map(points.map((point) => [point.join(","), point])).values()]
    .sort((left, right) => left[0] - right[0] || left[1] - right[1]);
  if (unique.length < 3) return unique;
  const cross = (
    origin: [number, number],
    left: [number, number],
    right: [number, number],
  ) =>
    (left[0] - origin[0]) * (right[1] - origin[1]) -
    (left[1] - origin[1]) * (right[0] - origin[0]);
  const lower: [number, number][] = [];
  const upper: [number, number][] = [];

  for (const point of unique) {
    while (
      lower.length >= 2 &&
      cross(lower.at(-2)!, lower.at(-1)!, point) <= 0
    ) {
      lower.pop();
    }
    lower.push(point);
  }
  for (const point of unique.toReversed()) {
    while (
      upper.length >= 2 &&
      cross(upper.at(-2)!, upper.at(-1)!, point) <= 0
    ) {
      upper.pop();
    }
    upper.push(point);
  }
  lower.pop();
  upper.pop();
  const hull = [...lower, ...upper];
  hull.push(hull[0]);
  return hull;
};

const createViewportShadows = (
  map: MapLibreMap,
  solarAzimuth: number,
  solarElevation: number,
): FeatureCollection<Polygon> => {
  if (solarElevation <= 1) return EMPTY_FEATURES as FeatureCollection<Polygon>;
  const visible = map.queryRenderedFeatures({
    layers: ["manhattan-buildings-3d"],
  });
  const unique = new Map<string, (typeof visible)[number]>();

  for (const feature of visible) {
    const coordinates = JSON.stringify(feature.geometry).slice(0, 180);
    const key = String(feature.id ?? `${feature.properties?.height_ft}-${coordinates}`);
    if (!unique.has(key)) unique.set(key, feature);
  }

  const selected = [...unique.values()]
    .sort(
      (left, right) =>
        Number(right.properties?.height_ft ?? 0) -
        Number(left.properties?.height_ft ?? 0),
    )
    .slice(0, 140);
  const bearing = ((solarAzimuth + 180) * Math.PI) / 180;
  const features: Feature<Polygon>[] = [];

  for (const feature of selected) {
    const heightMeters = Math.max(7, Number(feature.properties?.height_ft ?? 24) * 0.3048);
    const distance = Math.min(
      520,
      heightMeters /
        Math.tan((Math.max(3, solarElevation) * Math.PI) / 180),
    );
    const polygons =
      feature.geometry.type === "Polygon"
        ? [feature.geometry.coordinates]
        : feature.geometry.type === "MultiPolygon"
          ? feature.geometry.coordinates
          : [];

    for (const polygon of polygons) {
      const ring = polygon[0] as [number, number][];
      if (!ring || ring.length < 4) continue;
      const meanLatitude =
        ring.reduce((sum, coordinate) => sum + coordinate[1], 0) / ring.length;
      const deltaLongitude =
        (Math.sin(bearing) * distance) /
        (111_320 * Math.cos((meanLatitude * Math.PI) / 180));
      const deltaLatitude = (Math.cos(bearing) * distance) / 111_320;
      const shifted = ring.map(
        ([longitude, latitude]) =>
          [longitude + deltaLongitude, latitude + deltaLatitude] as [
            number,
            number,
          ],
      );
      const hull = convexHull([...ring, ...shifted]);
      if (hull.length >= 4) {
        features.push({
          type: "Feature",
          properties: { heightMeters },
          geometry: { type: "Polygon", coordinates: [hull] },
        });
      }
    }
  }

  return { type: "FeatureCollection", features };
};

export function ManhattanExperience() {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const markerRef = useRef<maplibregl.Marker | null>(null);
  const destinationMarkerRef = useRef<maplibregl.Marker | null>(null);
  const worldSunRef = useRef<WorldSunLayer | null>(null);
  const hoveredBuildingIdRef = useRef<number | string | null>(null);
  const originRef = useRef<Origin>(DEFAULT_ORIGIN);
  const shadowRefreshRef = useRef<() => void>(() => undefined);
  const [origin, setOrigin] = useState<Origin>(DEFAULT_ORIGIN);
  const [selectedIntent, setSelectedIntent] = useState("Dinner");
  const [walkMinutes, setWalkMinutes] = useState(15);
  const [timeMinutes, setTimeMinutes] = useState(() => {
    const now = getManhattanMinutesNow();
    return now >= 360 && now <= 1320 ? now : 1140;
  });
  const [manifest, setManifest] = useState<DataManifest | null>(null);
  const [mapReady, setMapReady] = useState(false);
  const [basemap, setBasemap] = useState<BasemapResult | null>(null);
  const [visibleBuildingCount, setVisibleBuildingCount] = useState(0);
  const [mapStatus, setMapStatus] = useState<"loading" | "ready" | "error">(
    "loading",
  );
  const [locationMessage, setLocationMessage] = useState(
    "Tap anywhere on Manhattan to move your start",
  );
  const [results, setResults] = useState<RankedVenue[]>([]);
  const [selectedVenue, setSelectedVenue] = useState<RankedVenue | null>(null);
  const [showResults, setShowResults] = useState(false);
  const [showHowItWorks, setShowHowItWorks] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [activeMode, setActiveMode] = useState<ExperienceMode | null>("place");
  const [architectureDetail, setArchitectureDetail] =
    useState<ArchitectureDetail>("detail");
  const [architectureLens, setArchitectureLens] =
    useState<ArchitectureLens>("ambient");
  const [selectedBuilding, setSelectedBuilding] =
    useState<BuildingSelection | null>(null);

  const solar = useMemo(
    () => getSolarPosition(new Date(), timeMinutes),
    [timeMinutes],
  );
  const palette = useMemo(
    () => getLightPalette(solar.elevation),
    [solar.elevation],
  );
  const updateOrigin = useCallback((next: Origin, message: string) => {
    originRef.current = next;
    setOrigin(next);
    setSelectedVenue(null);
    setSelectedBuilding(null);
    setLocationMessage(message);
    markerRef.current?.setLngLat([next.longitude, next.latitude]);
    destinationMarkerRef.current?.remove();
    destinationMarkerRef.current = null;
    const routeSource = mapRef.current?.getSource("walking-route") as
      | GeoJSONSource
      | undefined;
    routeSource?.setData(EMPTY_FEATURES);
    const stepSource = mapRef.current?.getSource("walking-route-steps") as
      | GeoJSONSource
      | undefined;
    stepSource?.setData(EMPTY_FEATURES);
  }, []);

  useEffect(() => {
    fetch("/data/manhattan-buildings/manifest.json")
      .then((response) => (response.ok ? response.json() : null))
      .then((data) => setManifest(data as DataManifest | null))
      .catch(() => setManifest(null));
  }, []);

  useEffect(() => {
    let active = true;
    loadBasemapStyle().then((result) => {
      if (active) setBasemap(result);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current || !basemap) return;
    let disposed = false;
    let countTimer = 0;
    setMapReady(false);
    setMapStatus("loading");
    maplibregl.setWorkerUrl(
      new URL("/vendor/maplibre-gl-worker.mjs", window.location.origin).href,
    );
    maplibregl.setWorkerCount(2);

    const map = new maplibregl.Map({
      container: mapContainerRef.current,
      style: basemap.style as StyleSpecification,
      center: INITIAL_VIEW.center,
      zoom: INITIAL_VIEW.zoom,
      pitch: INITIAL_VIEW.pitch,
      bearing: INITIAL_VIEW.bearing,
      minZoom: 11.4,
      maxZoom: 18,
      maxBounds: [
        [-74.12, 40.62],
        [-73.83, 40.93],
      ],
      attributionControl: false,
      cooperativeGestures: true,
      fadeDuration: 0,
      maxTileCacheSize: 36,
      pixelRatio: Math.min(window.devicePixelRatio, 1.5),
      refreshExpiredTiles: false,
    });
    mapRef.current = map;
    map.addControl(
      new maplibregl.AttributionControl({ compact: true }),
      "bottom-right",
    );
    map.addControl(
      new maplibregl.NavigationControl({
        visualizePitch: true,
        showCompass: true,
        showZoom: true,
      }),
      "top-right",
    );

    const updateVisibleCount = () => {
      window.clearTimeout(countTimer);
      countTimer = window.setTimeout(() => {
        if (!map.getLayer("manhattan-buildings-3d")) return;
        const count = map.queryRenderedFeatures({
          layers: ["manhattan-buildings-3d"],
        }).length;
        if (!disposed) {
          setVisibleBuildingCount(count);
          if (count > 0) setMapStatus("ready");
        }
      }, 100);
    };

    map.on("load", () => {
      const styleLayers = map.getStyle().layers ?? [];
      const firstLabelLayerId = styleLayers.find(
        (layer) => layer.type === "symbol",
      )?.id;
      const firstRoadLayerId = styleLayers.find(
        (layer) =>
          layer.type === "line" &&
          /(road|street|transport|path|rail)/i.test(layer.id),
      )?.id;
      const buildingTileRoot = new URL(
        "/data/manhattan-buildings/",
        window.location.origin,
      ).href;

      map.addSource("manhattan-land", {
        type: "geojson",
        data: "/data/manhattan-land.geojson",
      });
      map.addLayer(
        {
          id: "manhattan-ground",
          type: "fill",
          source: "manhattan-land",
          paint: {
            "fill-color": INITIAL_PALETTE.land,
            "fill-opacity": basemap.mode === "network" ? 0.18 : 1,
          },
        },
        firstRoadLayerId ?? firstLabelLayerId,
      );
      map.addLayer(
        {
          id: "manhattan-shoreline-glow",
          type: "line",
          source: "manhattan-land",
          paint: {
            "line-color": INITIAL_PALETTE.landEdge,
            "line-opacity": 0.54,
            "line-width": [
              "interpolate",
              ["linear"],
              ["zoom"],
              11,
              0.6,
              16,
              2,
            ],
            "line-blur": 0.8,
          },
        },
        firstLabelLayerId,
      );
      map.addSource("walking-zone", {
        type: "geojson",
        data: createWalkZone(DEFAULT_ORIGIN, 15),
      });
      map.addLayer(
        {
          id: "walking-zone-fill",
          type: "fill",
          source: "walking-zone",
          paint: {
            "fill-color": "#f3c474",
            "fill-opacity": 0.055,
          },
        },
        firstLabelLayerId,
      );
      map.addLayer(
        {
          id: "walking-zone-edge",
          type: "line",
          source: "walking-zone",
          paint: {
            "line-color": "#f3c474",
            "line-opacity": 0.45,
            "line-width": 1,
            "line-dasharray": [2, 3],
          },
        },
        firstLabelLayerId,
      );

      map.addSource("building-shadows", {
        type: "geojson",
        data: EMPTY_FEATURES,
      });
      map.addLayer(
        {
          id: "viewport-building-shadows",
          type: "fill",
          source: "building-shadows",
          paint: {
            "fill-color": INITIAL_PALETTE.shadow,
            "fill-opacity": 0.38,
          },
        },
        firstLabelLayerId,
      );

      map.addSource("nyc-buildings", {
        type: "vector",
        tiles: [`${buildingTileRoot}{z}/{x}/{y}.pbf`],
        minzoom: 11,
        maxzoom: 16,
        bounds: MANHATTAN_BOUNDS.flat() as [number, number, number, number],
        promoteId: "id",
        attribution:
          "NYC OTI Building Footprints · NYC Planning Borough Boundaries",
      });
      map.addLayer(
        {
          id: "manhattan-building-footprints",
          type: "fill",
          source: "nyc-buildings",
          "source-layer": "buildings",
          minzoom: 11.4,
          maxzoom: 13.1,
          paint: {
            "fill-color": INITIAL_PALETTE.buildingTop,
            "fill-opacity": 0.72,
            "fill-outline-color": "rgba(255,255,255,0.08)",
          },
        },
        firstRoadLayerId ?? firstLabelLayerId,
      );
      map.addLayer(
        {
          id: "manhattan-buildings-3d",
          type: "fill-extrusion",
          source: "nyc-buildings",
          "source-layer": "buildings",
          minzoom: 12.6,
          paint: {
            "fill-extrusion-height": [
              "*",
              ["coalesce", ["get", "body_height_ft"], ["get", "height_ft"], 24],
              0.3048,
            ],
            "fill-extrusion-base": 0,
            "fill-extrusion-color": getArchitectureColorExpression(
              INITIAL_PALETTE.building,
              INITIAL_PALETTE.buildingTop,
              false,
              "ambient",
            ),
            "fill-extrusion-opacity": 0.96,
            "fill-extrusion-vertical-gradient": true,
          },
        },
        firstLabelLayerId,
      );
      map.addLayer(
        {
          id: "manhattan-building-tiers",
          type: "fill-extrusion",
          source: "nyc-buildings",
          "source-layer": "building-tiers",
          minzoom: 14.2,
          paint: {
            "fill-extrusion-height": [
              "*",
              ["coalesce", ["get", "tier_height_ft"], 0],
              0.3048,
            ],
            "fill-extrusion-base": [
              "*",
              ["coalesce", ["get", "tier_base_ft"], 0],
              0.3048,
            ],
            "fill-extrusion-color": getArchitectureColorExpression(
              INITIAL_PALETTE.building,
              INITIAL_PALETTE.buildingTop,
              true,
              "ambient",
            ),
            "fill-extrusion-opacity": 0.98,
            "fill-extrusion-vertical-gradient": true,
          },
        },
        firstLabelLayerId,
      );

      for (const [name, image] of Object.entries(FACADE_PATTERNS)) {
        if (!map.hasImage(name)) map.addImage(name, image);
      }
      map.addLayer(
        {
          id: "manhattan-building-facade-rhythm",
          type: "fill-extrusion",
          source: "nyc-buildings",
          "source-layer": "buildings",
          minzoom: 15.6,
          paint: {
            "fill-extrusion-height": [
              "*",
              ["coalesce", ["get", "body_height_ft"], ["get", "height_ft"], 24],
              0.3048,
            ],
            "fill-extrusion-base": 0.02,
            "fill-extrusion-pattern": [
              "match",
              ["coalesce", ["get", "era"], "unknown"],
              "prewar",
              "facade-prewar",
              "midcentury",
              "facade-midcentury",
              "late20",
              "facade-late20",
              "contemporary",
              "facade-contemporary",
              "facade-midcentury",
            ],
            "fill-extrusion-opacity": [
              "interpolate",
              ["linear"],
              ["zoom"],
              15.6,
              0.36,
              17.2,
              0.72,
            ],
            "fill-extrusion-vertical-gradient": false,
          },
        },
        firstLabelLayerId,
      );

      map.on("mousemove", "manhattan-buildings-3d", (event) => {
        const id = event.features?.[0]?.id;
        if (id === undefined || id === null) return;
        if (
          hoveredBuildingIdRef.current !== null &&
          hoveredBuildingIdRef.current !== id
        ) {
          map.setFeatureState(
            {
              source: "nyc-buildings",
              sourceLayer: "buildings",
              id: hoveredBuildingIdRef.current,
            },
            { hover: false },
          );
        }
        hoveredBuildingIdRef.current = id;
        map.setFeatureState(
          { source: "nyc-buildings", sourceLayer: "buildings", id },
          { hover: true },
        );
        map.getCanvas().style.cursor = "pointer";
      });
      map.on("mouseleave", "manhattan-buildings-3d", () => {
        if (hoveredBuildingIdRef.current !== null) {
          map.setFeatureState(
            {
              source: "nyc-buildings",
              sourceLayer: "buildings",
              id: hoveredBuildingIdRef.current,
            },
            { hover: false },
          );
        }
        hoveredBuildingIdRef.current = null;
        map.getCanvas().style.cursor = "";
      });

      const worldSun = new WorldSunLayer();
      worldSunRef.current = worldSun;
      map.addLayer(worldSun, firstLabelLayerId);

      map.addSource("walking-route", {
        type: "geojson",
        data: EMPTY_FEATURES,
        lineMetrics: true,
      });
      map.addLayer(
        {
          id: "walking-route-casing",
          type: "line",
          source: "walking-route",
          layout: {
            "line-cap": "round",
            "line-join": "round",
          },
          paint: {
            "line-color": "rgba(5,8,9,0.86)",
            "line-width": 10,
            "line-blur": 2,
          },
        },
        firstLabelLayerId,
      );
      map.addLayer(
        {
          id: "walking-route-line",
          type: "line",
          source: "walking-route",
          layout: {
            "line-cap": "round",
            "line-join": "round",
          },
          paint: {
            "line-gradient": [
              "interpolate",
              ["linear"],
              ["line-progress"],
              0,
              "#fff2c6",
              0.55,
              "#ffc867",
              1,
              "#ff8659",
            ],
            "line-width": 4,
          },
        },
        firstLabelLayerId,
      );
      map.addSource("walking-route-steps", {
        type: "geojson",
        data: EMPTY_FEATURES,
      });
      map.addLayer(
        {
          id: "walking-route-step-casing",
          type: "circle",
          source: "walking-route-steps",
          paint: {
            "circle-radius": 6,
            "circle-color": "#0a0d0d",
            "circle-stroke-color": "#0a0d0d",
            "circle-stroke-width": 2,
          },
        },
        firstLabelLayerId,
      );
      map.addLayer(
        {
          id: "walking-route-steps",
          type: "circle",
          source: "walking-route-steps",
          paint: {
            "circle-radius": 2.5,
            "circle-color": "#f4bd5a",
            "circle-stroke-color": "#fff0c3",
            "circle-stroke-width": 0.7,
          },
        },
        firstLabelLayerId,
      );

      setMapReady(true);
      updateVisibleCount();
      map.once("idle", () => {
        updateVisibleCount();
        shadowRefreshRef.current();
      });
    });

    map.on("error", (event) => {
      console.error("Sighted map error", event.error);
      if (!disposed) setMapStatus("error");
    });
    map.on("moveend", () => {
      updateVisibleCount();
      shadowRefreshRef.current();
    });
    map.on("click", (event: MapMouseEvent) => {
      const [building] = map.queryRenderedFeatures(event.point, {
        layers: ["manhattan-buildings-3d"],
      });
      if (building) {
        const properties = building.properties ?? {};
        setSelectedBuilding({
          id: String(building.id ?? properties.id ?? "unindexed"),
          heightFt: Number(properties.height_ft ?? 24),
          floors: Number(properties.floor_count ?? 1),
          year: properties.year ? Number(properties.year) : null,
          era: String(properties.era ?? "unknown"),
          material: String(properties.material ?? "unknown"),
          roofline: String(properties.roofline ?? "flat"),
          roofFeature: String(properties.roof_feature ?? "none"),
          styleFamily: String(properties.style_family ?? "unclassified-nyc"),
          facadeRhythm: String(properties.facade_rhythm ?? "regular-window-grid"),
        });
        setShowResults(false);
        setActiveMode(null);
        return;
      }
      const next = {
        longitude: event.lngLat.lng,
        latitude: event.lngLat.lat,
      };
      if (!isInsideManhattan(next)) return;
      updateOrigin(next, "Start placed on the map");
      setActiveMode("walk");
    });

    markerRef.current = new maplibregl.Marker({
      element: createOriginMarker(),
      anchor: "center",
    })
      .setLngLat([DEFAULT_ORIGIN.longitude, DEFAULT_ORIGIN.latitude])
      .addTo(map);

    const resizeObserver = new ResizeObserver(() => map.resize());
    resizeObserver.observe(mapContainerRef.current);
    requestAnimationFrame(() => map.resize());

    return () => {
      disposed = true;
      window.clearTimeout(countTimer);
      resizeObserver.disconnect();
      markerRef.current?.remove();
      markerRef.current = null;
      destinationMarkerRef.current?.remove();
      destinationMarkerRef.current = null;
      worldSunRef.current = null;
      map.remove();
      mapRef.current = null;
    };
  }, [basemap, updateOrigin]);

  useEffect(() => {
    const map = mapRef.current;
    if (!mapReady || !map || !map.isStyleLoaded()) return;
    map.setLight({
      anchor: "map",
      color: palette.light,
      intensity: solar.elevation > 0 ? 0.62 : 0.18,
      position: [
        1.45,
        solar.azimuth,
        Math.max(10, Math.min(90, 90 - solar.elevation)),
      ],
    });
    worldSunRef.current?.setSolarPosition(
      solar.azimuth,
      solar.elevation,
      palette.light,
    );
    map.setPaintProperty(
      "manhattan-buildings-3d",
      "fill-extrusion-color",
      getArchitectureColorExpression(
        palette.building,
        palette.buildingTop,
        false,
        architectureLens,
      ),
    );
    map.setPaintProperty(
      "manhattan-building-tiers",
      "fill-extrusion-color",
      getArchitectureColorExpression(
        palette.building,
        palette.buildingTop,
        true,
        architectureLens,
      ),
    );
    map.setPaintProperty(
      "manhattan-building-footprints",
      "fill-color",
      palette.buildingTop,
    );
    map.setPaintProperty("manhattan-ground", "fill-color", palette.land);
    map.setPaintProperty(
      "manhattan-shoreline-glow",
      "line-color",
      palette.landEdge,
    );
    map.setPaintProperty(
      "viewport-building-shadows",
      "fill-color",
      palette.shadow,
    );

    let timer = window.setTimeout(() => {
      const source = map.getSource("building-shadows") as
        | GeoJSONSource
        | undefined;
      source?.setData(
        createViewportShadows(map, solar.azimuth, solar.elevation),
      );
    }, 120);
    shadowRefreshRef.current = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        const source = map.getSource("building-shadows") as
          | GeoJSONSource
          | undefined;
        source?.setData(
          createViewportShadows(map, solar.azimuth, solar.elevation),
        );
      }, 120);
    };

    return () => window.clearTimeout(timer);
  }, [
    architectureLens,
    mapReady,
    palette,
    solar.azimuth,
    solar.elevation,
  ]);

  useEffect(() => {
    const map = mapRef.current;
    if (!mapReady || !map) return;
    const source = map.getSource("walking-zone") as GeoJSONSource | undefined;
    source?.setData(createWalkZone(origin, walkMinutes));
  }, [mapReady, origin, walkMinutes]);

  useEffect(() => {
    const map = mapRef.current;
    if (!mapReady || !map) return;
    const visibility = architectureDetail === "detail" ? "visible" : "none";
    if (map.getLayer("manhattan-building-tiers")) {
      map.setLayoutProperty(
        "manhattan-building-tiers",
        "visibility",
        visibility,
      );
    }
    if (map.getLayer("manhattan-building-facade-rhythm")) {
      map.setLayoutProperty(
        "manhattan-building-facade-rhythm",
        "visibility",
        visibility,
      );
    }
  }, [architectureDetail, mapReady]);

  useEffect(() => {
    const handleShortcut = (event: KeyboardEvent) => {
      const target = event.target;
      if (
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target instanceof HTMLSelectElement ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey
      ) {
        return;
      }
      const shortcuts: Record<string, ExperienceMode> = {
        "1": "place",
        "2": "walk",
        "3": "light",
        "4": "architecture",
      };
      const mode = shortcuts[event.key];
      if (mode) setActiveMode((current) => (current === mode ? null : mode));
      if (event.key === "Escape") {
        setActiveMode(null);
        setShowHowItWorks(false);
      }
    };
    window.addEventListener("keydown", handleShortcut);
    return () => window.removeEventListener("keydown", handleShortcut);
  }, []);

  useEffect(() => {
    if (!isPlaying) return;
    const timer = window.setInterval(() => {
      setTimeMinutes((current) => (current >= 1320 ? 360 : current + 10));
    }, 180);
    return () => window.clearInterval(timer);
  }, [isPlaying]);

  const locate = () => {
    if (!navigator.geolocation) {
      setLocationMessage("Geolocation is not supported on this device");
      return;
    }
    setLocationMessage("Finding your position…");
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        const next = {
          longitude: coords.longitude,
          latitude: coords.latitude,
        };
        if (!isInsideManhattan(next)) {
          setLocationMessage("You’re outside Manhattan — use the demo start");
          return;
        }
        updateOrigin(next, "Using your current position");
        setActiveMode("walk");
        mapRef.current?.flyTo({
          center: [next.longitude, next.latitude],
          zoom: 15.3,
          pitch: 60,
          duration: motionDuration(900),
          essential: true,
        });
      },
      () => setLocationMessage("Location unavailable — tap the map instead"),
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 30_000 },
    );
  };

  const flyToOrigin = (next: Origin, zoom = 15) => {
    mapRef.current?.flyTo({
      center: [next.longitude, next.latitude],
      zoom,
      pitch: 60,
      duration: motionDuration(760),
      essential: true,
    });
  };

  const selectLandmark = (landmark: Landmark) => {
    updateOrigin(landmark.origin, `${landmark.name}, ${landmark.neighborhood}`);
    flyToOrigin(landmark.origin, landmark.zoom);
    setActiveMode("walk");
  };

  const previewRoute = useCallback(
    (venue: RankedVenue) => {
      const map = mapRef.current;
      if (!map) return;
      const route = buildWalkingRoute(originRef.current, venue.origin);
      const source = map.getSource("walking-route") as GeoJSONSource | undefined;
      source?.setData(route);
      const stepSource = map.getSource("walking-route-steps") as
        | GeoJSONSource
        | undefined;
      stepSource?.setData(buildRouteSteps(route));
      destinationMarkerRef.current?.remove();
      destinationMarkerRef.current = new maplibregl.Marker({
        element: createDestinationMarker(),
        anchor: "center",
      })
        .setLngLat([venue.origin.longitude, venue.origin.latitude])
        .addTo(map);
      setSelectedVenue(venue);
      map.fitBounds(
        [
          [
            Math.min(originRef.current.longitude, venue.origin.longitude),
            Math.min(originRef.current.latitude, venue.origin.latitude),
          ],
          [
            Math.max(originRef.current.longitude, venue.origin.longitude),
            Math.max(originRef.current.latitude, venue.origin.latitude),
          ],
        ],
        {
          padding:
            window.innerWidth < 820
              ? { top: 84, right: 28, bottom: 310, left: 28 }
              : { top: 112, right: 380, bottom: 148, left: 96 },
          pitch: 58,
          maxZoom: 16,
          duration: motionDuration(820),
          essential: true,
        },
      );
    },
    [],
  );

  const discover = () => {
    const ranked = rankVenues({
      origin,
      intent: selectedIntent,
      walkMinutes,
      solarAzimuth: solar.azimuth,
      solarElevation: solar.elevation,
    }).slice(0, 3);
    setResults(ranked);
    setShowResults(true);
    setSelectedBuilding(null);
    setActiveMode(null);
    if (ranked[0]) previewRoute(ranked[0]);
  };

  const orientTowardSun = () => {
    mapRef.current?.easeTo({
      center: [SUN_ANCHOR.longitude, SUN_ANCHOR.latitude],
      bearing: solar.azimuth,
      pitch: 72,
      zoom: 14,
      duration: motionDuration(760),
      essential: true,
    });
  };

  const focusArchitectureDetail = () => {
    const map = mapRef.current;
    if (!map) return;
    setArchitectureDetail("detail");
    setActiveMode(null);
    map.easeTo({
      center: map.getCenter(),
      zoom: Math.max(17, map.getZoom()),
      pitch: 70,
      duration: motionDuration(820),
      essential: true,
    });
  };

  const experienceStyle = {
    "--sky": palette.sky,
    "--water": palette.water,
    "--solar": palette.light,
  } as React.CSSProperties;
  const solarExposure =
    solar.elevation <= 0
      ? "After dark"
      : solar.elevation < 12
        ? "Long-shadow light"
        : solar.elevation < 32
          ? "Directional daylight"
          : "High, even daylight";

  return (
    <main
      className={[
        "experience",
        showResults || selectedBuilding ? "inspector-open" : "",
        activeMode ? "instrument-open" : "",
      ]
        .filter(Boolean)
        .join(" ")}
      style={experienceStyle}
      data-sun-mode="world-space"
      data-basemap={basemap?.mode ?? "loading"}
      data-active-instrument={activeMode ?? "none"}
      data-architecture-detail={architectureDetail}
      data-architecture-lens={architectureLens}
    >
      <section className="map-stage" aria-label="Interactive 3D map of Manhattan">
        <div
          ref={mapContainerRef}
          className="map-canvas"
          data-testid="manhattan-map"
        />
        <div className="map-vignette" aria-hidden="true" />

        <ExperienceModeRail
          activeMode={activeMode}
          onModeChange={(mode) =>
            setActiveMode((current) => (current === mode ? null : mode))
          }
          onAbout={() => setShowHowItWorks(true)}
        />

        <header className="scene-masthead">
          <div>
            <strong>Sighted</strong>
            <span>Manhattan solar atlas</span>
          </div>
          <span>Live spatial study / 01</span>
        </header>

        {activeMode === "place" || activeMode === "walk" ? (
          <DiscoveryControls
            mode={activeMode}
            selectedIntent={selectedIntent}
            walkMinutes={walkMinutes}
            locationMessage={locationMessage}
            onIntentChange={setSelectedIntent}
            onWalkMinutesChange={setWalkMinutes}
            onLocate={locate}
            onResetOrigin={() => {
              updateOrigin(DEFAULT_ORIGIN, "Demo start: Greenwich Village");
              flyToOrigin(DEFAULT_ORIGIN, 14.8);
              setActiveMode("walk");
            }}
            onSelectLandmark={selectLandmark}
            onDiscover={discover}
            onClose={() => setActiveMode(null)}
          />
        ) : null}

        {activeMode === "light" ? (
          <aside
            className="instrument-sheet light-sheet"
            aria-label="Light controls"
          >
            <header className="instrument-heading">
              <div>
                <span>03 / Light</span>
                <h2>Move through the day.</h2>
              </div>
              <button
                type="button"
                className="sheet-close"
                aria-label="Close light controls"
                onClick={() => setActiveMode(null)}
              >
                <X size={16} />
              </button>
            </header>
            <p className="instrument-copy">
              The sun is fixed in world space. Drag the orbital ribbon to move
              Manhattan beneath it and expose changing shadows.
            </p>
            <dl className="light-data">
              <div>
                <dt>Altitude</dt>
                <dd>{Math.round(solar.elevation)}°</dd>
              </div>
              <div>
                <dt>Bearing</dt>
                <dd>{Math.round(solar.azimuth)}°</dd>
              </div>
              <div>
                <dt>Reading</dt>
                <dd>{solarExposure}</dd>
              </div>
            </dl>
            <button
              className="focus-detail"
              type="button"
              onClick={orientTowardSun}
            >
              <Sun size={15} />
              Face the simulated sun
            </button>
          </aside>
        ) : null}

        {activeMode === "architecture" ? (
          <ArchitectureControls
            detail={architectureDetail}
            lens={architectureLens}
            modeledBuildings={manifest?.featureCount ?? null}
            modeledDetails={manifest?.tierFeatureCount ?? null}
            onDetailChange={setArchitectureDetail}
            onLensChange={(lens) => {
              setArchitectureDetail("detail");
              setArchitectureLens(lens);
            }}
            onFocusDetail={focusArchitectureDetail}
            onClose={() => setActiveMode(null)}
          />
        ) : null}

        <div
          className="scene-status"
          aria-label="3D scene status"
          data-map-status={mapStatus}
          data-visible-buildings={visibleBuildingCount}
        >
          <span className={`scene-dot ${mapStatus}`} />
          <span>{mapStatus === "ready" ? "Scene ready" : mapStatus}</span>
          <i />
          <Layers3 size={13} />
          <span>{formatCount(visibleBuildingCount)} visible</span>
          <i />
          <span>{manifest ? `${formatCount(manifest.featureCount)} modeled` : "Loading data"}</span>
        </div>

        <div className="map-coordinate-readout" aria-hidden="true">
          <span>{origin.latitude.toFixed(3)}° N</span>
          <span>{Math.abs(origin.longitude).toFixed(3)}° W</span>
        </div>

        <SolarOrbit
          timeMinutes={timeMinutes}
          formattedTime={formatManhattanTime(solar.date)}
          elevation={solar.elevation}
          azimuth={solar.azimuth}
          isPlaying={isPlaying}
          presets={SCENE_PRESETS}
          onTimeChange={(minutes) => {
            setIsPlaying(false);
            setTimeMinutes(minutes);
          }}
          onTogglePlaying={() => setIsPlaying((current) => !current)}
          onNow={() => {
            setIsPlaying(false);
            setTimeMinutes(getManhattanMinutesNow());
          }}
          onOrientTowardSun={orientTowardSun}
        />

        {selectedVenue ? (
          <div className="route-summary" aria-live="polite">
            <span className="route-glyph">
              <Route size={16} />
            </span>
            <div>
              <small>Route study</small>
              <strong>{selectedVenue.name}</strong>
            </div>
            <span className="route-meta">
              <Footprints size={13} />
              {selectedVenue.walkMinutes} min
            </span>
            <span className="route-meta">
              <Clock3 size={13} />
              {formatManhattanTime(solar.date)}
            </span>
          </div>
        ) : null}

        {showResults ? (
          <section
            className="context-inspector results-panel"
            aria-label="Places in the light"
            data-testid="discovery-results"
          >
            <div className="results-heading">
              <div>
                <span>Field notes / {formatManhattanTime(solar.date)}</span>
                <strong>{selectedIntent}, ranked by light</strong>
              </div>
              <button
                type="button"
                aria-label="Close recommendations"
                onClick={() => setShowResults(false)}
              >
                <X size={15} />
              </button>
            </div>
            <p className="results-disclaimer">
              Prototype venues / live solar score / walking estimate
            </p>
            <div className="result-list">
              {results.map((venue, index) => (
                <button
                  type="button"
                  className={
                    selectedVenue?.id === venue.id
                      ? "result-card selected"
                      : "result-card"
                  }
                  key={venue.id}
                  onClick={() => previewRoute(venue)}
                >
                  <span className="result-rank">0{index + 1}</span>
                  <span className="result-copy">
                    <strong>{venue.name}</strong>
                    <small>
                      <MapPin size={11} />
                      {venue.neighborhood} · {venue.walkMinutes} min
                    </small>
                    <span>{venue.note}</span>
                  </span>
                  <span className="sun-score">
                    {venue.sunlightScore}
                    <small>light</small>
                  </span>
                  <ArrowUpRight size={14} />
                </button>
              ))}
            </div>
          </section>
        ) : null}

        {selectedBuilding && !showResults ? (
          <BuildingInspector
            building={selectedBuilding}
            solarExposure={solarExposure}
            onClose={() => setSelectedBuilding(null)}
          />
        ) : null}
      </section>

      {showHowItWorks ? (
        <div className="modal-backdrop" role="presentation">
          <section
            className="how-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="how-it-works-title"
          >
            <button
              className="modal-close"
              type="button"
              aria-label="Close how it works"
              onClick={() => setShowHowItWorks(false)}
            >
              <X size={18} />
            </button>
            <span className="eyebrow">A different way to choose</span>
            <h2 id="how-it-works-title">Choose a feeling, then follow the light.</h2>
            <ol>
              <li>Search a landmark, locate yourself, or place a start on the map.</li>
              <li>Set an atmosphere, walking radius, and time of day.</li>
              <li>Preview a route while the scene reveals sun-facing places.</li>
            </ol>
            <p>
              The scene uses 45,000+ official NYC building footprints and an
              official Manhattan shoreline. Venue and walking-route data are
              clearly labeled concept data for this UX feasibility build.
            </p>
          </section>
        </div>
      ) : null}
    </main>
  );
}
