"use client";

import { Focus, ScanLine, X } from "lucide-react";
import {
  ARCHITECTURE_LEGENDS,
  ARCHITECTURE_LENSES,
  type ArchitectureLens,
} from "../lib/architecture";

export type ArchitectureDetail = "massing" | "detail";

type ArchitectureControlsProps = {
  detail: ArchitectureDetail;
  lens: ArchitectureLens;
  modeledBuildings: number | null;
  modeledDetails: number | null;
  onDetailChange: (detail: ArchitectureDetail) => void;
  onLensChange: (lens: ArchitectureLens) => void;
  onFocusDetail: () => void;
  onClose: () => void;
};

export function ArchitectureControls({
  detail,
  lens,
  modeledBuildings,
  modeledDetails,
  onDetailChange,
  onLensChange,
  onFocusDetail,
  onClose,
}: ArchitectureControlsProps) {
  const legend = ARCHITECTURE_LEGENDS[lens];
  const activeLens = ARCHITECTURE_LENSES.find((option) => option.id === lens);

  return (
    <aside
      className="instrument-sheet architecture-sheet"
      aria-label="Architecture controls"
    >
      <header className="instrument-heading">
        <div>
          <span>04 / Architecture</span>
          <h2>Read the city’s character.</h2>
        </div>
        <button
          type="button"
          className="sheet-close"
          aria-label="Close architecture controls"
          onClick={onClose}
        >
          <X size={16} />
        </button>
      </header>

      <p className="instrument-copy">
        City fabric is on by default. Move close to reveal material-specific
        window rhythms and roof silhouettes over official NYC massing.
      </p>

      <section
        className="architecture-lens"
        aria-labelledby="architecture-lens-label"
      >
        <div className="field-header">
          <span id="architecture-lens-label">Architecture lens</span>
          <strong>{activeLens?.label}</strong>
        </div>
        <div className="lens-track" role="group" aria-label="Architecture lens">
          {ARCHITECTURE_LENSES.map((option) => (
            <button
              key={option.id}
              type="button"
              className={option.id === lens ? "active" : ""}
              aria-label={`View buildings by ${option.label.toLowerCase()}`}
              aria-pressed={option.id === lens}
              onClick={() => onLensChange(option.id)}
            >
              <span>{option.index}</span>
              {option.label}
            </button>
          ))}
        </div>
        <div className="architecture-legend" aria-live="polite">
          {legend.map((item) => (
            <span key={item.label}>
              <i style={{ backgroundColor: item.color }} />
              {item.label}
            </span>
          ))}
        </div>
      </section>

      <div className="architecture-detail-header">
        <span>Geometry</span>
        <small>
          {detail === "detail"
            ? "Progressive detail on"
            : "City massing only"}
        </small>
      </div>
      <div className="detail-switch" role="group" aria-label="Building detail">
        <button
          type="button"
          className={detail === "massing" ? "active" : ""}
          aria-label="Show city massing"
          aria-pressed={detail === "massing"}
          onClick={() => onDetailChange("massing")}
        >
          <span>01</span>
          Massing
          <small>Official footprint + height</small>
        </button>
        <button
          type="button"
          className={detail === "detail" ? "active" : ""}
          aria-label="Show architectural detail"
          aria-pressed={detail === "detail"}
          onClick={() => onDetailChange("detail")}
        >
          <span>02</span>
          Street detail
          <small>Windows + roof silhouettes</small>
        </button>
      </div>

      <dl className="architecture-stats">
        <div>
          <dt>Building bodies</dt>
          <dd>{modeledBuildings?.toLocaleString() ?? "—"}</dd>
        </div>
        <div>
          <dt>Detail forms</dt>
          <dd>{modeledDetails?.toLocaleString() ?? "—"}</dd>
        </div>
      </dl>

      <button className="focus-detail" type="button" onClick={onFocusDetail}>
        <ScanLine size={15} />
        Enter architecture scan
      </button>
      <small className="data-caveat">
        <Focus size={11} aria-hidden="true" />
        Select a building to separate official attributes from the inferred
        style study.
      </small>
    </aside>
  );
}
