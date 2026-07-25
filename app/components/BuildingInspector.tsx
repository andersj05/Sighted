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
};

type BuildingInspectorProps = {
  building: BuildingSelection;
  solarExposure: string;
  onClose: () => void;
};

const formatLabel = (value: string) =>
  value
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
          <h2>{Math.round(building.heightFt)} ft silhouette</h2>
        </div>
        <button
          type="button"
          aria-label="Close building inspector"
          onClick={onClose}
        >
          <X size={16} />
        </button>
      </header>

      <div className="building-glyph" aria-hidden="true">
        <Building2 size={28} strokeWidth={1.25} />
        <span style={{ height: `${Math.min(100, building.heightFt / 7)}%` }} />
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
          <dt>Roofline</dt>
          <dd>{formatLabel(building.roofline)}</dd>
        </div>
        <div>
          <dt>Material study</dt>
          <dd>{formatLabel(building.material)}</dd>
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
        Height, footprint, and construction year come from NYC Open Data.
        Floors, facade rhythm, material, and stepped roofline are interpretive.
      </p>
    </aside>
  );
}
