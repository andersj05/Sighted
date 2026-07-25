import { readFile, stat } from "node:fs/promises";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const componentPath = resolve(
  process.cwd(),
  "app/components/ManhattanExperience.tsx",
);
const landPath = resolve(process.cwd(), "public/data/manhattan-land.geojson");

describe("demand-driven rendering architecture", () => {
  it("does not use a permanent repaint loop or a second 3D renderer", async () => {
    const source = await readFile(componentPath, "utf8");

    expect(source).not.toContain("triggerRepaint");
    expect(source).not.toContain('from "three"');
    expect(source).not.toContain("requestAnimationFrame(measure");
    expect(source.match(/id: "viewport-building-shadows"/g)).toHaveLength(1);
  });

  it("caps render resolution and viewport shadow work", async () => {
    const source = await readFile(componentPath, "utf8");

    expect(source).toContain(
      "pixelRatio: Math.min(window.devicePixelRatio, 1.5)",
    );
    expect(source).toContain(".slice(0, 140)");
    expect(source).toContain("maxTileCacheSize: 36");
  });
});

describe("Manhattan land surface", () => {
  it("ships a compact official shoreline multipolygon", async () => {
    const contents = await readFile(landPath, "utf8");
    const collection = JSON.parse(contents);
    const file = await stat(landPath);

    expect(collection.metadata.source).toContain(
      "NYC Department of City Planning",
    );
    expect(collection.features).toHaveLength(1);
    expect(collection.features[0]).toMatchObject({
      properties: { name: "Manhattan", boroughCode: 1 },
      geometry: { type: "MultiPolygon" },
    });
    expect(file.size).toBeLessThan(150_000);
  });
});
