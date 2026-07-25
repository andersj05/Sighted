"use client";

import {
  Crosshair,
  LocateFixed,
  MapPin,
  Navigation,
  Search,
} from "lucide-react";
import { FormEvent, useMemo, useState } from "react";
import type { Landmark } from "../lib/discovery";
import { searchLandmarks } from "../lib/discovery";

const intents = ["Dinner", "Cocktails", "Coffee", "Rooftop", "Quiet", "Lively"];

type DiscoveryControlsProps = {
  selectedIntent: string;
  walkMinutes: number;
  locationMessage: string;
  onIntentChange: (intent: string) => void;
  onWalkMinutesChange: (minutes: number) => void;
  onLocate: () => void;
  onResetOrigin: () => void;
  onSelectLandmark: (landmark: Landmark) => void;
  onDiscover: () => void;
};

export function DiscoveryControls({
  selectedIntent,
  walkMinutes,
  locationMessage,
  onIntentChange,
  onWalkMinutesChange,
  onLocate,
  onResetOrigin,
  onSelectLandmark,
  onDiscover,
}: DiscoveryControlsProps) {
  const [query, setQuery] = useState("");
  const [searchMessage, setSearchMessage] = useState("");
  const [suggestionsOpen, setSuggestionsOpen] = useState(false);
  const matches = useMemo(() => searchLandmarks(query, 4), [query]);

  const selectLandmark = (landmark: Landmark) => {
    setQuery(landmark.name);
    setSearchMessage(`${landmark.name}, ${landmark.neighborhood}`);
    setSuggestionsOpen(false);
    onSelectLandmark(landmark);
  };

  const submitSearch = (event: FormEvent) => {
    event.preventDefault();
    const [first] = matches;
    if (!first) {
      setSearchMessage("Try World Trade Center, Times Square, SoHo, or Flatiron.");
      return;
    }
    selectLandmark(first);
  };

  return (
    <aside className="control-panel" aria-label="Discovery controls">
      <div className="panel-intro">
        <span className="eyebrow">Manhattan field guide / 01</span>
        <h1>Find the city at its best hour.</h1>
        <p>Set a mood, a walking range, and a moment in the sun.</p>
      </div>

      <form className="search-wrap" role="search" onSubmit={submitSearch}>
        <label className="search-control">
          <Search size={17} />
          <input
            role="combobox"
            aria-label="Search a Manhattan landmark"
            placeholder="Street, landmark, neighborhood"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setSearchMessage("");
              setSuggestionsOpen(Boolean(event.target.value));
            }}
            aria-expanded={suggestionsOpen && matches.length > 0}
            aria-controls="landmark-suggestions"
            autoComplete="off"
          />
          <span className="keycap">Enter</span>
        </label>
        {suggestionsOpen && query && matches.length > 0 ? (
          <div className="search-suggestions" id="landmark-suggestions">
            {matches.map((landmark) => (
              <button
                key={landmark.name}
                type="button"
                onClick={() => selectLandmark(landmark)}
              >
                <span>{landmark.name}</span>
                <small>{landmark.neighborhood}</small>
              </button>
            ))}
          </div>
        ) : null}
      </form>

      {searchMessage ? (
        <div className="search-message" aria-live="polite">
          {searchMessage}
        </div>
      ) : null}

      <div className="origin-actions">
        <button
          className="primary-action"
          type="button"
          aria-label="Locate me"
          onClick={onLocate}
        >
          <LocateFixed size={16} />
          Use my position
        </button>
        <button
          className="icon-action"
          type="button"
          aria-label="Return to demo origin"
          onClick={onResetOrigin}
        >
          <Crosshair size={17} />
        </button>
      </div>
      <div className="location-note" aria-live="polite">
        <MapPin size={12} />
        {locationMessage}
      </div>

      <div className="field-header">
        <span>01 / Atmosphere</span>
        <span className="step-index">Choose one</span>
      </div>
      <div className="chip-grid">
        {intents.map((intent) => (
          <button
            className={
              selectedIntent === intent ? "intent-chip active" : "intent-chip"
            }
            type="button"
            key={intent}
            onClick={() => onIntentChange(intent)}
            aria-pressed={selectedIntent === intent}
            aria-label={intent}
          >
            <span className="intent-index">
              {String(intents.indexOf(intent) + 1).padStart(2, "0")}
            </span>
            <span>{intent}</span>
          </button>
        ))}
      </div>

      <div className="field-header walk-header">
        <span>02 / Walking range</span>
        <strong>{walkMinutes} min</strong>
      </div>
      <input
        className="walk-slider"
        type="range"
        min="5"
        max="30"
        step="5"
        value={walkMinutes}
        onChange={(event) => onWalkMinutesChange(Number(event.target.value))}
        aria-label="Walking time"
      />
      <div className="range-labels">
        <span>5 min</span>
        <span>30 min</span>
      </div>

      <button
        className="discover-button"
        type="button"
        aria-label="Find places in the light"
        onClick={onDiscover}
      >
        Search the light map
        <Navigation size={16} fill="currentColor" />
      </button>
    </aside>
  );
}
