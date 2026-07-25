import { describe, expect, it } from "vitest";
import {
  formatManhattanTime,
  getSolarPosition,
} from "../../app/lib/solar";
import {
  getWorldSunPosition,
  SUN_ANCHOR,
} from "../../app/lib/world-sun";

describe("Manhattan solar model", () => {
  const summer = new Date("2026-06-21T16:00:00.000Z");

  it("places the midday sun above the morning sun in summer", () => {
    const morning = getSolarPosition(summer, 7 * 60);
    const midday = getSolarPosition(summer, 13 * 60);
    expect(midday.elevation).toBeGreaterThan(morning.elevation);
    expect(midday.elevation).toBeGreaterThan(60);
  });

  it("places the sun below the horizon overnight", () => {
    expect(getSolarPosition(summer, 2 * 60).elevation).toBeLessThan(0);
  });

  it("keeps azimuth within compass bounds", () => {
    const position = getSolarPosition(summer, 18 * 60);
    expect(position.azimuth).toBeGreaterThanOrEqual(0);
    expect(position.azimuth).toBeLessThanOrEqual(360);
  });

  it("formats in Manhattan local time", () => {
    expect(formatManhattanTime(new Date("2026-07-24T22:30:00.000Z"))).toMatch(
      /6:30 PM/i,
    );
  });
});

describe("world-space solar proxy", () => {
  it("places an eastern sun east of the Manhattan anchor", () => {
    const position = getWorldSunPosition(90, 20);

    expect(position.longitude).toBeGreaterThan(SUN_ANCHOR.longitude);
    expect(position.latitude).toBeCloseTo(SUN_ANCHOR.latitude, 4);
    expect(position.altitude).toBeGreaterThan(0);
  });

  it("places a southern sun south of the Manhattan anchor", () => {
    const position = getWorldSunPosition(180, 45);

    expect(position.latitude).toBeLessThan(SUN_ANCHOR.latitude);
    expect(position.altitude).toBeGreaterThan(750);
  });

  it("hides the rendered proxy below the horizon", () => {
    expect(getWorldSunPosition(270, -4).visible).toBe(false);
    expect(getWorldSunPosition(270, 8).visible).toBe(true);
  });
});
