import { describe, expect, it } from "vitest";
import {
  distanceMeters,
  rankVenues,
  searchLandmarks,
  sunlightScore,
} from "../../app/lib/discovery";
import {
  isInsideManhattan,
  LOCAL_MAP_STYLE,
} from "../../app/lib/map-config";

describe("Manhattan landmark search", () => {
  it("matches common aliases case-insensitively", () => {
    expect(searchLandmarks("WORLD TRADE")[0]?.name).toBe("World Trade Center");
    expect(searchLandmarks("wtc")[0]?.name).toBe("World Trade Center");
    expect(searchLandmarks("the village")[0]?.name).toBe(
      "Washington Square Park",
    );
  });

  it("returns no matches for an empty or unknown query", () => {
    expect(searchLandmarks("")).toEqual([]);
    expect(searchLandmarks("brooklyn bridge park")).toEqual([]);
  });
});

describe("local-first map configuration", () => {
  it("keeps the base style dependency-free", () => {
    expect(LOCAL_MAP_STYLE.sources).toEqual({});
    expect(LOCAL_MAP_STYLE.layers[0]).toMatchObject({
      id: "sighted-background",
      type: "background",
    });
  });

  it("accepts Manhattan coordinates and rejects outside locations", () => {
    expect(
      isInsideManhattan({ longitude: -73.9855, latitude: 40.758 }),
    ).toBe(true);
    expect(
      isInsideManhattan({ longitude: -73.9442, latitude: 40.6782 }),
    ).toBe(false);
  });
});

describe("discovery ranking", () => {
  const origin = { longitude: -73.9946, latitude: 40.7359 };

  it("calculates plausible Manhattan walking distances", () => {
    const meters = distanceMeters(origin, {
      longitude: -73.9897,
      latitude: 40.7411,
    });
    expect(meters).toBeGreaterThan(500);
    expect(meters).toBeLessThan(900);
  });

  it("gives no sunlight score after sunset", () => {
    expect(sunlightScore(240, 240, -4)).toBe(0);
  });

  it("rewards a terrace facing the sun", () => {
    expect(sunlightScore(240, 240, 22)).toBeGreaterThan(
      sunlightScore(60, 240, 22),
    );
  });

  it("returns deterministic ranked venues with derived walking metadata", () => {
    const results = rankVenues({
      origin,
      intent: "Dinner",
      walkMinutes: 20,
      solarAzimuth: 240,
      solarElevation: 22,
    });

    expect(results).toHaveLength(6);
    expect(results[0]).toMatchObject({
      intents: expect.arrayContaining(["Dinner"]),
    });
    expect(results.every((venue) => venue.walkMinutes > 0)).toBe(true);
    expect(results.every((venue) => venue.sunlightScore <= 99)).toBe(true);
  });
});
