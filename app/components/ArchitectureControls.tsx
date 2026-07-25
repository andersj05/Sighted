"use client";

import { Focus, X } from "lucide-react";

export type ArchitectureDetail = "massing" | "detail";

type ArchitectureControlsProps = {
  detail: ArchitectureDetail;
  modeledBuildings: number | null;
  modeledTiers: number | null;
  onDetailChange: (detail: ArchitectureDetail) => void;
  onFocusDetail: () => void;
  onClose: () => void;
};

export function ArchitectureControls({
  detail,
  modeledBuildings,
  modeledTiers,
  onDetailChange,
  onFocusDetail,
  onClose,
}: ArchitectureControlsProps) {
  return (
    <aside
      className="instrument-sheet architecture-sheet"
      aria-label="Architecture controls"
    >
      <header className="instrument-heading">
        <div>
          <span>04 / Architecture</span>
          <h2>Read the city by form.</h2>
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
        Official roof heights and footprints become stepped silhouettes at
        street scale. Facade rhythm and material are clearly marked as inferred.
      </p>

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
          <small>Fast / city scale</small>
        </button>
        <button
          type="button"
          className={detail === "detail" ? "active" : ""}
          aria-label="Show architectural detail"
          aria-pressed={detail === "detail"}
          onClick={() => onDetailChange("detail")}
        >
          <span>02</span>
          Detail
          <small>Tiers / facade cadence</small>
        </button>
      </div>

      <dl className="architecture-stats">
        <div>
          <dt>Building bodies</dt>
          <dd>{modeledBuildings?.toLocaleString() ?? "—"}</dd>
        </div>
        <div>
          <dt>Procedural tiers</dt>
          <dd>{modeledTiers?.toLocaleString() ?? "—"}</dd>
        </div>
      </dl>

      <button className="focus-detail" type="button" onClick={onFocusDetail}>
        <Focus size={15} />
        Enter street detail
      </button>
      <small className="data-caveat">
        Select any building to inspect its source and inferred characteristics.
      </small>
    </aside>
  );
}
