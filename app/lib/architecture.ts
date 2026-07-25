import type { ExpressionSpecification } from "maplibre-gl";

type Rgb = { red: number; green: number; blue: number };

const parseHex = (hex: string): Rgb => {
  const clean = hex.replace("#", "");
  return {
    red: Number.parseInt(clean.slice(0, 2), 16),
    green: Number.parseInt(clean.slice(2, 4), 16),
    blue: Number.parseInt(clean.slice(4, 6), 16),
  };
};

const toHex = ({ red, green, blue }: Rgb) =>
  `#${[red, green, blue]
    .map((channel) =>
      Math.max(0, Math.min(255, Math.round(channel)))
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")}`;

export const mixHex = (base: string, tint: string, amount: number) => {
  const baseRgb = parseHex(base);
  const tintRgb = parseHex(tint);
  return toHex({
    red: baseRgb.red + (tintRgb.red - baseRgb.red) * amount,
    green: baseRgb.green + (tintRgb.green - baseRgb.green) * amount,
    blue: baseRgb.blue + (tintRgb.blue - baseRgb.blue) * amount,
  });
};

const MATERIAL_TINTS = {
  brick: "#7f4537",
  concrete: "#81847f",
  glass: "#557483",
  limestone: "#d2c5a7",
  metal: "#9ba7a8",
  stone: "#a39787",
  terracotta: "#a8543f",
} as const;

export const getArchitectureColorExpression = (
  base: string,
  highlight: string,
  tier = false,
): ExpressionSpecification => {
  const tintAmount = tier ? 0.42 : 0.28;
  const materialPairs = Object.entries(MATERIAL_TINTS).flatMap(
    ([material, tint]) => [material, mixHex(base, tint, tintAmount)],
  );

  const expression = [
    "case",
    ["boolean", ["feature-state", "hover"], false],
    highlight,
    [
      "match",
      ["coalesce", ["get", "material"], "stone"],
      ...materialPairs,
      base,
    ],
  ];
  return expression as unknown as ExpressionSpecification;
};

export const createFacadePattern = (
  width: number,
  height: number,
  verticalCadence: number,
  horizontalCadence: number,
) => {
  const data = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const offset = (y * width + x) * 4;
      const isFloor = y % horizontalCadence === 0;
      const isBay = x % verticalCadence === 0;
      const alpha = isFloor ? 72 : isBay ? 32 : 0;
      data[offset] = 245;
      data[offset + 1] = 240;
      data[offset + 2] = 220;
      data[offset + 3] = alpha;
    }
  }
  return { width, height, data };
};

export const FACADE_PATTERNS = {
  "facade-prewar": createFacadePattern(12, 18, 6, 6),
  "facade-midcentury": createFacadePattern(10, 16, 5, 8),
  "facade-late20": createFacadePattern(8, 14, 4, 7),
  "facade-contemporary": createFacadePattern(8, 12, 4, 6),
} as const;
