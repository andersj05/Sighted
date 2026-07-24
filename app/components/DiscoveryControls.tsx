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
      <div className="eyebrow">Explore by atmosphere</div>
      <h1>
        Find your place
        <br />
        in the light.
      </h1>
      <p className="lede">
        Drop into Manhattan and discover what will feel right when you arrive.
      </p>

      <form className="search-wrap" role="search" onSubmit={submitSearch}>
        <label className="search-control">
          <Search size={17} />
          <input
            role="combobox"
            aria-label="Search a Manhattan landmark"
            placeholder="Search a Manhattan landmark"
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
          <span className="keycap">↵</span>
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
      <div className="search-message" aria-live="polite">
        {searchMessage}
      </div>

      <div className="origin-actions">
        <button className="primary-action" type="button" onClick={onLocate}>
          <LocateFixed size={17} />
          Use my location
        </button>
        <button
          className="icon-action"
          type="button"
          aria-label="Return to demo origin"
          onClick={onResetOrigin}
        >
          <Crosshair size={18} />
        </button>
      </div>
      <div className="location-note" aria-live="polite">
        <MapPin size={13} />
        {locationMessage}
      </div>

      <div className="section-rule" />
      <div className="field-header">
        <span>What are you in the mood for?</span>
        <span className="step-index">01</span>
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
          >
            {intent}
          </button>
        ))}
      </div>

      <div className="field-header walk-header">
        <span>How far would you walk?</span>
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

      <button className="discover-button" type="button" onClick={onDiscover}>
        Show places in the light
        <Navigation size={17} fill="currentColor" />
      </button>
    </aside>
  );
}
