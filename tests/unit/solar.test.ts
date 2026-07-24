import { describe, expect, it } from "vitest";
import {
  formatManhattanTime,
  getSolarPosition,
} from "../../app/lib/solar";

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
