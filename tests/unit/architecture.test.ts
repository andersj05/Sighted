import { describe, expect, it } from "vitest";
import {
  createFacadePattern,
  FACADE_PATTERNS,
  getArchitectureColorExpression,
  mixHex,
} from "../../app/lib/architecture";

describe("architectural material rendering", () => {
  it("mixes material tints deterministically", () => {
    expect(mixHex("#000000", "#ffffff", 0.5)).toBe("#808080");
    expect(mixHex("#89918b", "#7f4537", 0.28)).toMatch(/^#[0-9a-f]{6}$/);
  });

  it("creates a feature-state-aware data-driven material expression", () => {
    const expression = getArchitectureColorExpression(
      "#89918b",
      "#fff0c3",
    );

    expect(expression[0]).toBe("case");
    expect(JSON.stringify(expression)).toContain("feature-state");
    expect(JSON.stringify(expression)).toContain("material");
    expect(JSON.stringify(expression)).toContain("terracotta");
  });

  it("builds compact transparent facade cadence patterns", () => {
    const pattern = createFacadePattern(8, 12, 4, 6);
    const alphaValues = Array.from(pattern.data).filter(
      (_, index) => index % 4 === 3,
    );

    expect(pattern.data).toHaveLength(8 * 12 * 4);
    expect(Math.max(...alphaValues)).toBe(72);
    expect(Math.min(...alphaValues)).toBe(0);
    expect(Object.keys(FACADE_PATTERNS)).toHaveLength(4);
  });
});
