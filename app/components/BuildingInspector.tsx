"use client";

import { Building2, Sun, X } from "lucide-react";

export type BuildingSelection = {
  id: string;
  heightFt: number;
  floors: number;
  year: number | null;
  era: string;
  material: string;
  roofline: string;
  roofFeature: string;
  styleFamily: string;
  facadeRhythm: string;
};

type BuildingInspectorProps = {
  building: BuildingSelection;
  solarExposure: string;
  onClose: () => void;
};

const formatLabel = (value: string) =>
  value
    .replaceAll("-", " ")
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/^./, (letter) => letter.toUpperCase());

export function BuildingInspector({
  building,
  solarExposure,
  onClose,
}: BuildingInspectorProps) {
  return (
    <aside
      className="context-inspector building-inspector"
      aria-label="Selected building"
    >
      <header className="inspector-heading">
        <div>
          <span>Selected structure / {building.id}</span>
          <h2>{formatLabel(building.styleFamily)}</h2>
        </div>
        <button
          type="button"
          aria-label="Close building inspector"
          onClick={onClose}
        >
          <X size={16} />
        </button>
      </header>

      <div className="building-glyph" data-era={building.era} aria-hidden="true">
        <div className="building-section">
          <span className="building-roof" />
          <span className="building-window-matrix">
            {Array.from({ length: 15 }, (_, index) => (
              <i key={index} />
            ))}
          </span>
        </div>
        <div className="building-height">
          <Building2 size={14} strokeWidth={1.25} />
          <strong>{Math.round(building.heightFt)} ft</strong>
        </div>
      </div>

      <dl className="building-data">
        <div>
          <dt>Construction</dt>
          <dd>{building.year ?? "Not recorded"}</dd>
        </div>
        <div>
          <dt>Estimated floors</dt>
          <dd>{building.floors}</dd>
        </div>
        <div>
          <dt>Era</dt>
          <dd>{formatLabel(building.era)}</dd>
        </div>
        <div>
          <dt>Window rhythm</dt>
          <dd>{formatLabel(building.facadeRhythm)}</dd>
        </div>
        <div>
          <dt>Envelope study</dt>
          <dd>{formatLabel(building.material)}</dd>
        </div>
        <div>
          <dt>Roof silhouette</dt>
          <dd>
            {formatLabel(
              building.roofFeature === "none"
                ? building.roofline
                : building.roofFeature,
            )}
          </dd>
        </div>
      </dl>

      <div className="exposure-note">
        <Sun size={15} />
        <div>
          <span>Current solar reading</span>
          <strong>{solarExposure}</strong>
        </div>
      </div>
      <p>
        Official: footprint, roof height, and recorded year. Interpretive:
        floors, style family, window rhythm, envelope, setbacks, and roof detail.
      </p>
    </aside>
  );
}
