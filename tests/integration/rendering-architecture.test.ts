import { readFile, stat } from "node:fs/promises";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const componentPath = resolve(
  process.cwd(),
  "app/components/ManhattanExperience.tsx",
);
const worldSunPath = resolve(process.cwd(), "app/lib/world-sun.ts");
const stylePath = resolve(process.cwd(), "app/globals.css");
const landPath = resolve(process.cwd(), "public/data/manhattan-land.geojson");

describe("demand-driven rendering architecture", () => {
  it("uses one demand-driven map renderer without a permanent repaint loop", async () => {
    const source = await readFile(componentPath, "utf8");
    const worldSun = await readFile(worldSunPath, "utf8");

    expect(source).not.toContain("triggerRepaint");
    expect(worldSun).toContain("renderingMode = \"3d\"");
    expect(worldSun).toContain("this.map?.triggerRepaint()");
    expect(worldSun).not.toContain("requestAnimationFrame");
    expect(worldSun.match(/triggerRepaint/g)).toHaveLength(1);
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
    expect(source).toContain('minzoom: 14.8');
    expect(source.match(/id: "manhattan-building-tiers"/g)).toHaveLength(1);
    expect(
      source.match(/id: "manhattan-building-facade-rhythm"/g),
    ).toHaveLength(1);
    expect(source).toContain('data-architecture-lens={architectureLens}');
    expect(source).toContain('useState<ArchitectureLens>("material")');
  });

  it("keeps the interface rectilinear outside semantic circular controls", async () => {
    const styles = await readFile(stylePath, "utf8");

    expect(styles).not.toMatch(/border-radius:\s*(?:[6-9]|[1-9]\d+)px/);
    expect(styles).not.toContain("border-radius: 999px");
  });

  it("pins MapLibre to the full viewport instead of its 300px canvas default", async () => {
    const styles = await readFile(stylePath, "utf8");

    expect(styles).toContain(".map-canvas.maplibregl-map");
    expect(styles).toMatch(
      /\.map-canvas\.maplibregl-map\s*\{[\s\S]*?position:\s*absolute;[\s\S]*?height:\s*100%;/,
    );
    expect(styles).toContain("max-height: min(42dvh, 390px)");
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
