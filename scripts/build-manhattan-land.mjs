import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";

const inputPath = resolve(
  process.argv[2] ?? ".cache/nyc-borough-boundaries.geojson",
);
const outputPath = resolve(
  process.argv[3] ?? "public/data/manhattan-land.geojson",
);
const tolerance = Number(process.argv[4] ?? 0.000018);

const squaredDistance = (left, right) =>
  (left[0] - right[0]) ** 2 + (left[1] - right[1]) ** 2;

const squaredSegmentDistance = (point, start, end) => {
  let x = start[0];
  let y = start[1];
  let dx = end[0] - x;
  let dy = end[1] - y;

  if (dx !== 0 || dy !== 0) {
    const ratio =
      ((point[0] - x) * dx + (point[1] - y) * dy) / (dx * dx + dy * dy);
    if (ratio > 1) {
      x = end[0];
      y = end[1];
    } else if (ratio > 0) {
      x += dx * ratio;
      y += dy * ratio;
    }
  }

  dx = point[0] - x;
  dy = point[1] - y;
  return dx * dx + dy * dy;
};

const simplifyRadial = (points, squaredTolerance) => {
  let previous = points[0];
  const simplified = [previous];

  for (let index = 1; index < points.length; index += 1) {
    const point = points[index];
    if (squaredDistance(point, previous) > squaredTolerance) {
      simplified.push(point);
      previous = point;
    }
  }

  if (previous !== points.at(-1)) simplified.push(points.at(-1));
  return simplified;
};

const simplifyDouglasPeuckerStep = (
  points,
  first,
  last,
  squaredTolerance,
  simplified,
) => {
  let maximumSquaredDistance = squaredTolerance;
  let nextIndex;

  for (let index = first + 1; index < last; index += 1) {
    const squared = squaredSegmentDistance(points[index], points[first], points[last]);
    if (squared > maximumSquaredDistance) {
      nextIndex = index;
      maximumSquaredDistance = squared;
    }
  }

  if (nextIndex === undefined) return;
  if (nextIndex - first > 1) {
    simplifyDouglasPeuckerStep(
      points,
      first,
      nextIndex,
      squaredTolerance,
      simplified,
    );
  }
  simplified.push(points[nextIndex]);
  if (last - nextIndex > 1) {
    simplifyDouglasPeuckerStep(
      points,
      nextIndex,
      last,
      squaredTolerance,
      simplified,
    );
  }
};

const simplifyRing = (ring) => {
  if (ring.length <= 8) return ring;
  const squaredTolerance = tolerance ** 2;
  const radial = simplifyRadial(ring, squaredTolerance);
  const simplified = [radial[0]];
  simplifyDouglasPeuckerStep(
    radial,
    0,
    radial.length - 1,
    squaredTolerance,
    simplified,
  );
  simplified.push(radial.at(-1));
  if (simplified.length < 4) return ring;
  simplified[simplified.length - 1] = simplified[0];
  return simplified;
};

const collection = JSON.parse(await readFile(inputPath, "utf8"));
const manhattan = collection.features.find(
  ({ properties }) =>
    properties?.boroname === "Manhattan" ||
    properties?.boro_name === "Manhattan" ||
    properties?.borocode === "1",
);

if (!manhattan) {
  throw new Error("The input does not contain a Manhattan borough feature.");
}

const geometry = {
  type: "MultiPolygon",
  coordinates: manhattan.geometry.coordinates
    .map((polygon) => polygon.map(simplifyRing))
    .filter((polygon) => polygon[0]?.length >= 4),
};

const output = {
  type: "FeatureCollection",
  metadata: {
    source: "NYC Department of City Planning Borough Boundaries 26B",
    sourceUrl: "https://data.cityofnewyork.us/d/gthc-hcne",
    generatedAt: new Date().toISOString(),
    tolerance,
  },
  features: [
    {
      type: "Feature",
      properties: { name: "Manhattan", boroughCode: 1 },
      geometry,
    },
  ],
};

await writeFile(outputPath, `${JSON.stringify(output)}\n`);
console.log(
  `Wrote ${geometry.coordinates.length} Manhattan polygons to ${outputPath}`,
);
