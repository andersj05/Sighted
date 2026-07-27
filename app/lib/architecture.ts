import type { ExpressionSpecification } from "maplibre-gl";

type Rgb = { red: number; green: number; blue: number };

export type ArchitectureLens = "ambient" | "era" | "material";

export const ARCHITECTURE_LENSES: Array<{
  id: ArchitectureLens;
  index: string;
  label: string;
  description: string;
}> = [
  {
    id: "ambient",
    index: "A",
    label: "Light",
    description: "Read volume and sunlight",
  },
  {
    id: "era",
    index: "B",
    label: "Era",
    description: "Read Manhattan through time",
  },
  {
    id: "material",
    index: "C",
    label: "Fabric",
    description: "Read the inferred envelope",
  },
];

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
  wood: "#8d6541",
} as const;

const ERA_TINTS = {
  prewar: "#b9825f",
  midcentury: "#7d9997",
  late20: "#748298",
  contemporary: "#9bbbc2",
  unknown: "#868d89",
} as const;

export type ArchitectureLegendItem = {
  label: string;
  color: string;
};

export const ARCHITECTURE_LEGENDS: Record<
  ArchitectureLens,
  ArchitectureLegendItem[]
> = {
  ambient: [
    { label: "Lit face", color: "#f2d59a" },
    { label: "Volume", color: "#89918b" },
    { label: "Shadow", color: "#28302e" },
  ],
  era: [
    { label: "Pre-1946", color: ERA_TINTS.prewar },
    { label: "1946–79", color: ERA_TINTS.midcentury },
    { label: "1980–99", color: ERA_TINTS.late20 },
    { label: "2000+", color: ERA_TINTS.contemporary },
  ],
  material: [
    { label: "Masonry", color: MATERIAL_TINTS.brick },
    { label: "Stone", color: MATERIAL_TINTS.limestone },
    { label: "Glass", color: MATERIAL_TINTS.glass },
    { label: "Metal", color: MATERIAL_TINTS.metal },
  ],
};

export const getArchitectureColorExpression = (
  base: string,
  highlight: string,
  tier = false,
  lens: ArchitectureLens = "material",
): ExpressionSpecification => {
  const tintAmount =
    lens === "ambient" ? (tier ? 0.2 : 0.08) : tier ? 0.72 : 0.58;
  const palette = lens === "era" ? ERA_TINTS : MATERIAL_TINTS;
  const property = lens === "era" ? "era" : "material";
  const pairs = Object.entries(palette).flatMap(([value, tint]) => [
    value,
    mixHex(base, tint, tintAmount),
  ]);

  if (lens === "ambient") {
    return [
      "case",
      ["boolean", ["feature-state", "hover"], false],
      highlight,
      base,
    ] as unknown as ExpressionSpecification;
  }

  const expression = [
    "case",
    ["boolean", ["feature-state", "hover"], false],
    highlight,
    [
      "match",
      ["coalesce", ["get", property], lens === "era" ? "unknown" : "stone"],
      ...pairs,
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
  options: {
    paneColor?: string;
    paneAlpha?: number;
    lineAlpha?: number;
    paneWidth?: number;
    paneHeight?: number;
  } = {},
) => {
  const pane = parseHex(options.paneColor ?? "#f5f0dc");
  const paneAlpha = options.paneAlpha ?? 82;
  const lineAlpha = options.lineAlpha ?? 34;
  const paneWidth = Math.min(
    verticalCadence - 1,
    options.paneWidth ?? Math.max(2, verticalCadence - 2),
  );
  const paneHeight = Math.min(
    horizontalCadence - 1,
    options.paneHeight ?? Math.max(2, horizontalCadence - 2),
  );
  const data = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const offset = (y * width + x) * 4;
      const bayOffset = x % verticalCadence;
      const floorOffset = y % horizontalCadence;
      const isFloor = y % horizontalCadence === 0;
      const isBay = x % verticalCadence === 0;
      const isPane =
        bayOffset > 0 &&
        bayOffset <= paneWidth &&
        floorOffset > 0 &&
        floorOffset <= paneHeight;
      const alpha = isPane ? paneAlpha : isFloor || isBay ? lineAlpha : 0;
      data[offset] = pane.red;
      data[offset + 1] = pane.green;
      data[offset + 2] = pane.blue;
      data[offset + 3] = alpha;
    }
  }
  return { width, height, data };
};

export const FACADE_PATTERNS = {
  "facade-prewar": createFacadePattern(16, 20, 5, 6, {
    paneColor: "#f1c98f",
    paneAlpha: 88,
    lineAlpha: 27,
    paneWidth: 2,
    paneHeight: 4,
  }),
  "facade-midcentury": createFacadePattern(12, 18, 4, 7, {
    paneColor: "#a9c9ce",
    paneAlpha: 76,
    lineAlpha: 25,
    paneWidth: 3,
    paneHeight: 4,
  }),
  "facade-late20": createFacadePattern(10, 16, 5, 6, {
    paneColor: "#9fc2d4",
    paneAlpha: 82,
    lineAlpha: 32,
    paneWidth: 4,
    paneHeight: 5,
  }),
  "facade-contemporary": createFacadePattern(12, 18, 6, 8, {
    paneColor: "#c5dde1",
    paneAlpha: 92,
    lineAlpha: 22,
    paneWidth: 5,
    paneHeight: 7,
  }),
} as const;
