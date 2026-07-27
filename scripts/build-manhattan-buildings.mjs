import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import geojsonvt from "geojson-vt";
import vtpbf from "vt-pbf";
import { enrichBuildingCollection } from "./lib/building-enrichment.mjs";

const SERVICE_URL =
  "https://services2.arcgis.com/IsDCghZ73NgoYoz5/ArcGIS/rest/services/NYC_Building_Footprint/FeatureServer/0/query";
const CACHE_FILE = path.resolve(".cache/manhattan-buildings.geojson");
const OUTPUT_DIRECTORY = path.resolve("public/data/manhattan-buildings");
const MANHATTAN_BOUNDS = [-74.0479, 40.6829, -73.9067, 40.882];
const MIN_ZOOM = 11;
const MAX_ZOOM = 16;
const PAGE_SIZE = 2000;
const WHERE = "BASE_BBL LIKE '1%' OR MPLUTO_BBL LIKE '1%'";

const ensureInsideWorkspace = (target) => {
  const workspace = path.resolve(".");
  const resolved = path.resolve(target);
  if (!resolved.startsWith(`${workspace}${path.sep}`)) {
    throw new Error(`Refusing to modify a path outside the workspace: ${resolved}`);
  }
};

const requestPage = async (offset) => {
  const params = new URLSearchParams({
    where: WHERE,
    outFields: "FID,BIN,HEIGHTROOF,GROUNDELEV,CNSTRCT_YR,BASE_BBL",
    returnGeometry: "true",
    outSR: "4326",
    orderByFields: "FID ASC",
    resultOffset: String(offset),
    resultRecordCount: String(PAGE_SIZE),
    geometryPrecision: "6",
    f: "geojson",
  });

  const response = await fetch(`${SERVICE_URL}?${params}`, {
    headers: { "user-agent": "Sighted feasibility data pipeline" },
  });
  if (!response.ok) {
    throw new Error(`NYC data request failed: ${response.status} ${response.statusText}`);
  }
  const page = await response.json();
  if (page.error) {
    throw new Error(`NYC data request failed: ${page.error.message}`);
  }
  return page.features ?? [];
};

const fetchBuildings = async () => {
  const countParams = new URLSearchParams({
    where: WHERE,
    returnCountOnly: "true",
    f: "json",
  });
  const countResponse = await fetch(`${SERVICE_URL}?${countParams}`);
  if (!countResponse.ok) {
    throw new Error(`NYC count request failed: ${countResponse.status}`);
  }
  const { count } = await countResponse.json();
  const offsets = Array.from(
    { length: Math.ceil(count / PAGE_SIZE) },
    (_, index) => index * PAGE_SIZE,
  );
  const features = [];

  for (let index = 0; index < offsets.length; index += 5) {
    const batch = offsets.slice(index, index + 5);
    const pages = await Promise.all(batch.map(requestPage));
    for (const page of pages) features.push(...page);
    process.stdout.write(
      `\rDownloaded ${Math.min(features.length, count).toLocaleString()} / ${count.toLocaleString()} buildings`,
    );
  }
  process.stdout.write("\n");

  return {
    type: "FeatureCollection",
    features: features
      .filter((feature) => feature.geometry)
      .map((feature) => ({
        ...feature,
        id: feature.properties.FID,
        properties: {
          id: feature.properties.FID,
          bin: feature.properties.BIN ?? null,
          height_ft: Math.max(8, Math.min(1800, feature.properties.HEIGHTROOF ?? 24)),
          ground_ft: feature.properties.GROUNDELEV ?? 0,
          year: feature.properties.CNSTRCT_YR ?? null,
          bbl: feature.properties.BASE_BBL ?? null,
        },
      })),
  };
};

const longitudeToTile = (longitude, zoom) =>
  Math.floor(((longitude + 180) / 360) * 2 ** zoom);

const latitudeToTile = (latitude, zoom) => {
  const radians = (latitude * Math.PI) / 180;
  return Math.floor(
    ((1 - Math.asinh(Math.tan(radians)) / Math.PI) / 2) * 2 ** zoom,
  );
};

const buildTiles = async (collection) => {
  ensureInsideWorkspace(OUTPUT_DIRECTORY);
  await rm(OUTPUT_DIRECTORY, { recursive: true, force: true });
  await mkdir(OUTPUT_DIRECTORY, { recursive: true });

  const enriched = enrichBuildingCollection(collection);
  const indexOptions = {
    minZoom: MIN_ZOOM,
    maxZoom: MAX_ZOOM,
    tolerance: 2,
    extent: 4096,
    buffer: 64,
    promoteId: "id",
    indexMaxZoom: 13,
    indexMaxPoints: 0,
  };
  const buildingIndex = geojsonvt(enriched.buildings, indexOptions);
  const tierIndex = geojsonvt(enriched.tiers, {
    ...indexOptions,
    minZoom: 14,
    tolerance: 1.25,
    indexMaxZoom: 14,
  });

  let tileCount = 0;
  let byteCount = 0;
  for (let zoom = MIN_ZOOM; zoom <= MAX_ZOOM; zoom += 1) {
    const minX = longitudeToTile(MANHATTAN_BOUNDS[0], zoom);
    const maxX = longitudeToTile(MANHATTAN_BOUNDS[2], zoom);
    const minY = latitudeToTile(MANHATTAN_BOUNDS[3], zoom);
    const maxY = latitudeToTile(MANHATTAN_BOUNDS[1], zoom);

    for (let x = minX; x <= maxX; x += 1) {
      const tileDirectory = path.join(OUTPUT_DIRECTORY, String(zoom), String(x));
      await mkdir(tileDirectory, { recursive: true });
      for (let y = minY; y <= maxY; y += 1) {
        const buildingTile = buildingIndex.getTile(zoom, x, y);
        const tierTile = zoom >= 14 ? tierIndex.getTile(zoom, x, y) : null;
        const buffer = vtpbf.fromGeojsonVt(
          {
            buildings: buildingTile ?? { features: [] },
            "building-tiers": tierTile ?? { features: [] },
          },
          { version: 2, extent: 4096 },
        );
        await writeFile(path.join(tileDirectory, `${y}.pbf`), buffer);
        tileCount += 1;
        byteCount += buffer.byteLength;
      }
    }
  }

  const manifest = {
    source: "NYC Office of Technology and Innovation — Building Footprints",
    sourceUrl:
      "https://services2.arcgis.com/IsDCghZ73NgoYoz5/ArcGIS/rest/services/NYC_Building_Footprint/FeatureServer",
    generatedAt: new Date().toISOString(),
    featureCount: enriched.buildings.features.length,
    tierFeatureCount: enriched.tiers.features.length,
    setbackTierCount: enriched.stats.setbackTierCount,
    roofDetailCount: enriched.stats.roofDetailCount,
    tileCount,
    tileBytes: byteCount,
    minZoom: MIN_ZOOM,
    maxZoom: MAX_ZOOM,
    bounds: MANHATTAN_BOUNDS,
    architecturalModel: {
      version: 3,
      levels: [
        "official-massing",
        "inferred-style-family",
        "inferred-material-variation",
        "facade-window-rhythm",
        "procedural-setbacks",
        "procedural-rooftop-details",
      ],
      preservesOfficialRoofHeight: true,
      interpretiveFields: [
        "style_family",
        "facade_rhythm",
        "material",
        "facade_variant",
        "material_basis",
        "roof_feature",
      ],
    },
  };
  await writeFile(
    path.join(OUTPUT_DIRECTORY, "manifest.json"),
    `${JSON.stringify(manifest, null, 2)}\n`,
  );
  return manifest;
};

const main = async () => {
  ensureInsideWorkspace(CACHE_FILE);
  await mkdir(path.dirname(CACHE_FILE), { recursive: true });

  let collection;
  if (process.argv.includes("--cached")) {
    collection = JSON.parse(await readFile(CACHE_FILE, "utf8"));
    console.log(`Using cached data with ${collection.features.length.toLocaleString()} buildings.`);
  } else {
    collection = await fetchBuildings();
    await writeFile(CACHE_FILE, JSON.stringify(collection));
  }

  const manifest = await buildTiles(collection);
  console.log(
    `Built ${manifest.tileCount.toLocaleString()} vector tiles (${(
      manifest.tileBytes /
      1024 /
      1024
    ).toFixed(1)} MB) from ${manifest.featureCount.toLocaleString()} buildings.`,
  );
};

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
