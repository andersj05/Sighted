import type { Origin } from "./map-config";

export type Landmark = {
  name: string;
  neighborhood: string;
  aliases: string[];
  origin: Origin;
  zoom: number;
};

export type Venue = {
  id: string;
  name: string;
  neighborhood: string;
  intents: string[];
  origin: Origin;
  exposureAzimuth: number;
  note: string;
};

export type RankedVenue = Venue & {
  distanceMeters: number;
  walkMinutes: number;
  sunlightScore: number;
  withinRange: boolean;
};

export type WalkingRoute = {
  type: "Feature";
  properties: {
    kind: "walking-preview";
    distanceMeters: number;
  };
  geometry: {
    type: "LineString";
    coordinates: [number, number][];
  };
};

export type RouteStepCollection = {
  type: "FeatureCollection";
  features: Array<{
    type: "Feature";
    properties: { sequence: number };
    geometry: {
      type: "Point";
      coordinates: [number, number];
    };
  }>;
};

export const MANHATTAN_LANDMARKS: Landmark[] = [
  {
    name: "World Trade Center",
    neighborhood: "Financial District",
    aliases: ["world trade", "wtc", "one world trade", "freedom tower"],
    origin: { longitude: -74.0134, latitude: 40.7119 },
    zoom: 15,
  },
  {
    name: "Times Square",
    neighborhood: "Midtown",
    aliases: ["times square", "42nd street"],
    origin: { longitude: -73.9855, latitude: 40.758 },
    zoom: 15,
  },
  {
    name: "Flatiron Building",
    neighborhood: "Flatiron",
    aliases: ["flatiron", "madison square"],
    origin: { longitude: -73.9897, latitude: 40.7411 },
    zoom: 15.2,
  },
  {
    name: "Union Square",
    neighborhood: "Union Square",
    aliases: ["union square", "14th street"],
    origin: { longitude: -73.9903, latitude: 40.7359 },
    zoom: 14.8,
  },
  {
    name: "Washington Square Park",
    neighborhood: "Greenwich Village",
    aliases: ["washington square", "greenwich village", "the village"],
    origin: { longitude: -73.9973, latitude: 40.7308 },
    zoom: 15,
  },
  {
    name: "Hudson Yards",
    neighborhood: "Hudson Yards",
    aliases: ["hudson yards", "the vessel"],
    origin: { longitude: -74.0027, latitude: 40.7538 },
    zoom: 14.8,
  },
  {
    name: "Central Park South",
    neighborhood: "Midtown",
    aliases: ["central park", "columbus circle", "central park south"],
    origin: { longitude: -73.9772, latitude: 40.7681 },
    zoom: 14.4,
  },
  {
    name: "SoHo",
    neighborhood: "SoHo",
    aliases: ["soho", "spring street"],
    origin: { longitude: -74.0007, latitude: 40.7233 },
    zoom: 14.8,
  },
];

export const PROTOTYPE_VENUES: Venue[] = [
  {
    id: "terrace-no-7",
    name: "Terrace No. 7",
    neighborhood: "Flatiron",
    intents: ["Dinner", "Cocktails", "Rooftop", "Lively"],
    origin: { longitude: -73.9891, latitude: 40.742 },
    exposureAzimuth: 248,
    note: "West-facing terrace with a long golden-hour window.",
  },
  {
    id: "minetta-courtyard",
    name: "Minetta Courtyard",
    neighborhood: "Greenwich Village",
    intents: ["Dinner", "Coffee", "Quiet"],
    origin: { longitude: -74.0011, latitude: 40.7314 },
    exposureAzimuth: 204,
    note: "Sheltered courtyard that catches warm southern light.",
  },
  {
    id: "canal-sky-room",
    name: "Canal Sky Room",
    neighborhood: "SoHo",
    intents: ["Cocktails", "Rooftop", "Lively"],
    origin: { longitude: -74.0019, latitude: 40.7208 },
    exposureAzimuth: 264,
    note: "Open western edge tuned for sunset views.",
  },
  {
    id: "stone-street-table",
    name: "Stone Street Table",
    neighborhood: "Financial District",
    intents: ["Dinner", "Cocktails", "Lively"],
    origin: { longitude: -74.0102, latitude: 40.7043 },
    exposureAzimuth: 226,
    note: "A broad pedestrian lane with late-afternoon exposure.",
  },
  {
    id: "high-line-overlook",
    name: "High Line Overlook",
    neighborhood: "Chelsea",
    intents: ["Coffee", "Rooftop", "Quiet"],
    origin: { longitude: -74.0048, latitude: 40.7478 },
    exposureAzimuth: 258,
    note: "Elevated and open toward the Hudson sunset.",
  },
  {
    id: "bryant-garden",
    name: "Bryant Garden",
    neighborhood: "Midtown",
    intents: ["Coffee", "Dinner", "Quiet"],
    origin: { longitude: -73.983, latitude: 40.7536 },
    exposureAzimuth: 188,
    note: "South-facing tables with dependable midday light.",
  },
];

const normalize = (value: string) =>
  value.toLocaleLowerCase().trim().replace(/\s+/g, " ");

export const searchLandmarks = (query: string, limit = 5) => {
  const normalized = normalize(query);
  if (!normalized) return [];

  return MANHATTAN_LANDMARKS.map((landmark) => {
    const candidates = [landmark.name, landmark.neighborhood, ...landmark.aliases].map(
      normalize,
    );
    const startsWith = candidates.some((candidate) =>
      candidate.startsWith(normalized),
    );
    const includes = candidates.some((candidate) => candidate.includes(normalized));
    return { landmark, score: startsWith ? 2 : includes ? 1 : 0 };
  })
    .filter(({ score }) => score > 0)
    .sort((left, right) => right.score - left.score)
    .slice(0, limit)
    .map(({ landmark }) => landmark);
};

export const distanceMeters = (from: Origin, to: Origin) => {
  const radians = (degrees: number) => (degrees * Math.PI) / 180;
  const earthRadius = 6_371_000;
  const latitudeDelta = radians(to.latitude - from.latitude);
  const longitudeDelta = radians(to.longitude - from.longitude);
  const fromLatitude = radians(from.latitude);
  const toLatitude = radians(to.latitude);
  const haversine =
    Math.sin(latitudeDelta / 2) ** 2 +
    Math.cos(fromLatitude) *
      Math.cos(toLatitude) *
      Math.sin(longitudeDelta / 2) ** 2;
  return 2 * earthRadius * Math.asin(Math.sqrt(haversine));
};

/**
 * Produces a deterministic Manhattan-style preview path without pretending to
 * be turn-by-turn routing. A routing provider can replace this geometry later
 * without changing the map or results interaction.
 */
export const buildWalkingRoute = (
  from: Origin,
  to: Origin,
): WalkingRoute => {
  const latitudeScale = 111_320;
  const longitudeScale =
    latitudeScale * Math.cos((from.latitude * Math.PI) / 180);
  const east = (to.longitude - from.longitude) * longitudeScale;
  const north = (to.latitude - from.latitude) * latitudeScale;
  const gridAngle = (29 * Math.PI) / 180;
  const avenue = {
    east: Math.sin(gridAngle),
    north: Math.cos(gridAngle),
  };
  const street = {
    east: Math.cos(gridAngle),
    north: -Math.sin(gridAngle),
  };
  const avenueDistance = east * avenue.east + north * avenue.north;
  const streetDistance = east * street.east + north * street.north;
  const avenueFirst = Math.abs(avenueDistance) >= Math.abs(streetDistance);
  const firstLeg = avenueFirst
    ? {
        east: avenue.east * avenueDistance,
        north: avenue.north * avenueDistance,
      }
    : {
        east: street.east * streetDistance,
        north: street.north * streetDistance,
      };
  const elbow: [number, number] = [
    from.longitude + firstLeg.east / longitudeScale,
    from.latitude + firstLeg.north / latitudeScale,
  ];
  const routeCoordinates: [number, number][] = [
    [from.longitude, from.latitude],
    elbow,
    [to.longitude, to.latitude],
  ];
  const coordinates = routeCoordinates.filter(
    (coordinate, index, list) =>
      index === 0 ||
      coordinate[0] !== list[index - 1][0] ||
      coordinate[1] !== list[index - 1][1],
  );

  return {
    type: "Feature",
    properties: {
      kind: "walking-preview",
      distanceMeters: Math.round(distanceMeters(from, to)),
    },
    geometry: { type: "LineString", coordinates },
  };
};

export const buildRouteSteps = (
  route: WalkingRoute,
): RouteStepCollection => ({
  type: "FeatureCollection",
  features: route.geometry.coordinates
    .slice(0, -1)
    .map((coordinate, index) => {
      const next = route.geometry.coordinates[index + 1];
      return {
        type: "Feature" as const,
        properties: { sequence: index + 1 },
        geometry: {
          type: "Point" as const,
          coordinates: [
            (coordinate[0] + next[0]) / 2,
            (coordinate[1] + next[1]) / 2,
          ] as [number, number],
        },
      };
    }),
});

const angularDifference = (left: number, right: number) => {
  const difference = Math.abs(left - right) % 360;
  return Math.min(difference, 360 - difference);
};

export const sunlightScore = (
  exposureAzimuth: number,
  solarAzimuth: number,
  solarElevation: number,
) => {
  if (solarElevation <= 0) return 0;
  const alignment = Math.max(0, Math.cos((angularDifference(exposureAzimuth, solarAzimuth) * Math.PI) / 180));
  const elevationQuality = Math.max(0, 1 - Math.abs(solarElevation - 22) / 68);
  return Math.round(Math.min(99, 28 + alignment * 54 + elevationQuality * 17));
};

export const rankVenues = ({
  origin,
  intent,
  walkMinutes,
  solarAzimuth,
  solarElevation,
}: {
  origin: Origin;
  intent: string;
  walkMinutes: number;
  solarAzimuth: number;
  solarElevation: number;
}): RankedVenue[] => {
  const venueRank = (venue: RankedVenue) =>
    (venue.intents.includes(intent) ? 44 : 0) +
    venue.sunlightScore -
    Math.min(42, venue.walkMinutes * 1.4) +
    (venue.withinRange ? 24 : 0);

  return PROTOTYPE_VENUES.map((venue) => {
    const meters = distanceMeters(origin, venue.origin);
    const minutes = Math.max(1, Math.round(meters / 80));
    const sun = sunlightScore(
      venue.exposureAzimuth,
      solarAzimuth,
      solarElevation,
    );
    return {
      ...venue,
      distanceMeters: Math.round(meters),
      walkMinutes: minutes,
      sunlightScore: sun,
      withinRange: minutes <= walkMinutes,
    };
  })
    .sort((left, right) => venueRank(right) - venueRank(left));
};
