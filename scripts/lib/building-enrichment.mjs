const DEFAULT_HEIGHT_FT = 24;
const MIN_HEIGHT_FT = 8;
const MAX_HEIGHT_FT = 1_800;

const clamp = (value, minimum, maximum) =>
  Math.min(maximum, Math.max(minimum, value));

const numericHash = (value) => {
  const source = String(value ?? "0");
  let hash = 2166136261;
  for (let index = 0; index < source.length; index += 1) {
    hash ^= source.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
};

const selectMaterial = (era, id) => {
  const variants = {
    prewar: ["brick", "limestone", "terracotta"],
    midcentury: ["limestone", "concrete", "glass"],
    late20: ["glass", "stone", "concrete"],
    contemporary: ["glass", "metal", "stone"],
    unknown: ["stone", "brick", "glass"],
  };
  const choices = variants[era] ?? variants.unknown;
  return choices[numericHash(id) % choices.length];
};

const normalizeYear = (value) => {
  const year = Number(value);
  if (!Number.isFinite(year) || year < 1600 || year > 2030) return null;
  return Math.round(year);
};

export const classifyBuilding = (properties = {}) => {
  const id = properties.id ?? properties.FID ?? properties.bin ?? 0;
  const heightFt = clamp(
    Number(properties.height_ft ?? properties.HEIGHTROOF) || DEFAULT_HEIGHT_FT,
    MIN_HEIGHT_FT,
    MAX_HEIGHT_FT,
  );
  const groundFt = Math.max(
    0,
    Number(properties.ground_ft ?? properties.GROUNDELEV) || 0,
  );
  const year = normalizeYear(properties.year ?? properties.CNSTRCT_YR);
  const era =
    year === null
      ? "unknown"
      : year <= 1945
        ? "prewar"
        : year <= 1979
          ? "midcentury"
          : year <= 1999
            ? "late20"
            : "contemporary";
  const floorHeightFt =
    era === "prewar" ? 12 : era === "contemporary" ? 13.5 : 12.5;
  const floorCount = Math.max(1, Math.round(heightFt / floorHeightFt));
  const heightClass =
    heightFt < 55
      ? "low"
      : heightFt < 180
        ? "mid"
        : heightFt < 500
          ? "tower"
          : "supertall";
  const tierCount = heightFt >= 500 ? 2 : heightFt >= 180 ? 1 : 0;
  const bodyRatio = tierCount === 2 ? 0.64 : tierCount === 1 ? 0.76 : 1;

  return {
    id: Number(id) || numericHash(id),
    bin: properties.bin ?? properties.BIN ?? null,
    bbl: properties.bbl ?? properties.BASE_BBL ?? null,
    height_ft: Number(heightFt.toFixed(1)),
    body_height_ft: Number((heightFt * bodyRatio).toFixed(1)),
    ground_ft: Number(groundFt.toFixed(1)),
    year,
    era,
    floor_count: floorCount,
    floor_height_ft: floorHeightFt,
    height_class: heightClass,
    material: selectMaterial(era, id),
    roofline:
      tierCount === 2 ? "crown" : tierCount === 1 ? "setback" : "flat",
    tier_count: tierCount,
  };
};

const meanCenter = (ring) => {
  const points =
    ring.length > 1 &&
    ring[0][0] === ring.at(-1)[0] &&
    ring[0][1] === ring.at(-1)[1]
      ? ring.slice(0, -1)
      : ring;
  const [longitude, latitude] = points.reduce(
    (total, coordinate) => [
      total[0] + coordinate[0],
      total[1] + coordinate[1],
    ],
    [0, 0],
  );
  return [longitude / points.length, latitude / points.length];
};

const scaleRing = (ring, factor) => {
  if (!ring || ring.length < 4) return ring;
  const center = meanCenter(ring);
  return ring.map(([longitude, latitude]) => [
    center[0] + (longitude - center[0]) * factor,
    center[1] + (latitude - center[1]) * factor,
  ]);
};

const scaleGeometry = (geometry, factor) => {
  if (geometry.type === "Polygon") {
    return {
      type: "Polygon",
      coordinates: geometry.coordinates.map((ring) => scaleRing(ring, factor)),
    };
  }
  if (geometry.type === "MultiPolygon") {
    return {
      type: "MultiPolygon",
      coordinates: geometry.coordinates.map((polygon) =>
        polygon.map((ring) => scaleRing(ring, factor)),
      ),
    };
  }
  return null;
};

export const createBuildingTiers = (feature, enrichedProperties) => {
  if (!feature.geometry || enrichedProperties.tier_count === 0) return [];
  const definitions =
    enrichedProperties.tier_count === 2
      ? [
          { tier: 1, factor: 0.82, baseRatio: 0.64, topRatio: 0.84 },
          { tier: 2, factor: 0.6, baseRatio: 0.84, topRatio: 1 },
        ]
      : [{ tier: 1, factor: 0.78, baseRatio: 0.76, topRatio: 1 }];

  return definitions.flatMap(({ tier, factor, baseRatio, topRatio }) => {
    const geometry = scaleGeometry(feature.geometry, factor);
    if (!geometry) return [];
    return [
      {
        type: "Feature",
        id: enrichedProperties.id * 10 + tier,
        properties: {
          ...enrichedProperties,
          id: enrichedProperties.id * 10 + tier,
          parent_id: enrichedProperties.id,
          tier,
          tier_base_ft: Number(
            (enrichedProperties.height_ft * baseRatio).toFixed(1),
          ),
          tier_height_ft: Number(
            (enrichedProperties.height_ft * topRatio).toFixed(1),
          ),
        },
        geometry,
      },
    ];
  });
};

export const enrichBuildingCollection = (collection) => {
  const buildings = [];
  const tiers = [];

  for (const feature of collection.features ?? []) {
    if (
      !feature.geometry ||
      !["Polygon", "MultiPolygon"].includes(feature.geometry.type)
    ) {
      continue;
    }
    const properties = classifyBuilding(feature.properties);
    const building = {
      ...feature,
      id: properties.id,
      properties,
    };
    buildings.push(building);
    tiers.push(...createBuildingTiers(building, properties));
  }

  return {
    buildings: { type: "FeatureCollection", features: buildings },
    tiers: { type: "FeatureCollection", features: tiers },
  };
};

