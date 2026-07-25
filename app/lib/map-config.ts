import type { StyleSpecification } from "maplibre-gl";

export type Origin = { longitude: number; latitude: number };

export const MANHATTAN_BOUNDS: [[number, number], [number, number]] = [
  [-74.0479, 40.6829],
  [-73.9067, 40.882],
];

export const DEFAULT_ORIGIN: Origin = {
  longitude: -73.9946,
  latitude: 40.7359,
};

export const INITIAL_VIEW = {
  center: [-73.9878, 40.7428] as [number, number],
  zoom: 14.35,
  pitch: 60,
  bearing: -31,
};

/**
 * A deliberately local-first style. The experience remains useful when a
 * third-party basemap is blocked or offline; Manhattan's bundled building
 * tiles are the primary visual layer.
 */
export const LOCAL_MAP_STYLE: StyleSpecification = {
  version: 8,
  name: "Sighted local-first",
  sources: {},
  layers: [
    {
      id: "sighted-background",
      type: "background",
      paint: {
        "background-color": "#09151b",
      },
    },
  ],
};

export const isInsideManhattan = ({ longitude, latitude }: Origin) =>
  longitude >= MANHATTAN_BOUNDS[0][0] &&
  longitude <= MANHATTAN_BOUNDS[1][0] &&
  latitude >= MANHATTAN_BOUNDS[0][1] &&
  latitude <= MANHATTAN_BOUNDS[1][1];
