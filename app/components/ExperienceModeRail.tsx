"use client";

import {
  Building2,
  Footprints,
  Info,
  Search,
  Sun,
} from "lucide-react";

export type ExperienceMode = "place" | "walk" | "light" | "architecture";

const MODES: Array<{
  id: ExperienceMode;
  label: string;
  shortcut: string;
  icon: typeof Search;
}> = [
  { id: "place", label: "Place", shortcut: "1", icon: Search },
  { id: "walk", label: "Walk", shortcut: "2", icon: Footprints },
  { id: "light", label: "Light", shortcut: "3", icon: Sun },
  { id: "architecture", label: "Form", shortcut: "4", icon: Building2 },
];

type ExperienceModeRailProps = {
  activeMode: ExperienceMode | null;
  onModeChange: (mode: ExperienceMode) => void;
  onAbout: () => void;
};

export function ExperienceModeRail({
  activeMode,
  onModeChange,
  onAbout,
}: ExperienceModeRailProps) {
  return (
    <aside className="mode-rail" aria-label="Experience tools">
      <a className="rail-brand" href="#" aria-label="Sighted home">
        <Sun size={18} strokeWidth={1.8} />
        <span>Sighted</span>
      </a>

      <nav className="mode-nav" aria-label="Map instruments">
        {MODES.map(({ id, label, shortcut, icon: Icon }) => (
          <button
            key={id}
            type="button"
            className={activeMode === id ? "mode-button active" : "mode-button"}
            aria-label={`${label} instrument`}
            aria-pressed={activeMode === id}
            onClick={() => onModeChange(id)}
          >
            <Icon size={18} strokeWidth={1.7} />
            <span>{label}</span>
            <kbd>{shortcut}</kbd>
          </button>
        ))}
      </nav>

      <button
        className="mode-button rail-about"
        type="button"
        aria-label="About Sighted"
        onClick={onAbout}
      >
        <Info size={18} strokeWidth={1.7} />
        <span>About</span>
      </button>
    </aside>
  );
}
