"use client";

import { Pause, Play, Sun } from "lucide-react";
import type { CSSProperties } from "react";

type SolarPreset = {
  label: string;
  minutes: number;
};

type SolarOrbitProps = {
  timeMinutes: number;
  formattedTime: string;
  elevation: number;
  azimuth: number;
  isPlaying: boolean;
  presets: SolarPreset[];
  onTimeChange: (minutes: number) => void;
  onTogglePlaying: () => void;
  onNow: () => void;
  onOrientTowardSun: () => void;
};

const orbitPosition = (minutes: number) => {
  const progress = Math.max(0, Math.min(1, (minutes - 360) / 960));
  return {
    progress,
    lift: Math.max(0, Math.sin(progress * Math.PI)),
  };
};

export function SolarOrbit({
  timeMinutes,
  formattedTime,
  elevation,
  azimuth,
  isPlaying,
  presets,
  onTimeChange,
  onTogglePlaying,
  onNow,
  onOrientTowardSun,
}: SolarOrbitProps) {
  const position = orbitPosition(timeMinutes);
  const orbitStyle = {
    "--orbit-progress": position.progress,
    "--orbit-lift": position.lift,
  } as CSSProperties;

  return (
    <section
      className="solar-orbit"
      aria-label="Sunlight time controls"
      style={orbitStyle}
    >
      <div className="orbit-readout">
        <span>Manhattan light</span>
        <strong>{formattedTime}</strong>
        <small>
          {elevation > 0
            ? `${Math.round(elevation)}° elevation / ${Math.round(azimuth)}° azimuth`
            : "Sun below the horizon"}
        </small>
      </div>

      <button
        className="orbit-play"
        type="button"
        aria-label={
          isPlaying ? "Pause sunlight animation" : "Play sunlight animation"
        }
        aria-pressed={isPlaying}
        onClick={onTogglePlaying}
      >
        {isPlaying ? (
          <Pause size={15} fill="currentColor" />
        ) : (
          <Play size={15} fill="currentColor" />
        )}
      </button>

      <div className="orbit-control">
        <svg
          className="orbit-curve"
          viewBox="0 0 1000 78"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <path d="M 18 69 Q 500 -6 982 69" />
        </svg>
        <div className="orbit-horizon" aria-hidden="true" />
        {presets.map((preset) => {
          const presetPosition = orbitPosition(preset.minutes);
          const presetStyle = {
            "--preset-progress": presetPosition.progress,
            "--preset-lift": presetPosition.lift,
          } as CSSProperties;
          return (
            <button
              key={preset.label}
              type="button"
              className={
                Math.abs(timeMinutes - preset.minutes) < 20
                  ? "orbit-preset active"
                  : "orbit-preset"
              }
              style={presetStyle}
              aria-label={`Set light to ${preset.label}`}
              onClick={() => onTimeChange(preset.minutes)}
            >
              <i />
              <span>{preset.label}</span>
            </button>
          );
        })}
        <span className="orbit-sun" aria-hidden="true">
          <Sun size={17} />
        </span>
        <input
          className="orbit-range"
          type="range"
          min="360"
          max="1320"
          step="5"
          value={timeMinutes}
          onChange={(event) => onTimeChange(Number(event.target.value))}
          aria-label="Simulated Manhattan time"
        />
        <span className="orbit-start" aria-hidden="true">
          6 AM
        </span>
        <span className="orbit-end" aria-hidden="true">
          10 PM
        </span>
      </div>

      <div className="orbit-actions">
        <button type="button" onClick={onNow}>
          Now
        </button>
        <button
          type="button"
          aria-label="Orient map toward the sun"
          onClick={onOrientTowardSun}
        >
          <Sun size={14} />
          <span>Face sun</span>
        </button>
      </div>
    </section>
  );
}
