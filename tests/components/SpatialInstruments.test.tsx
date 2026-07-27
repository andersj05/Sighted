import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { ArchitectureControls } from "../../app/components/ArchitectureControls";
import {
  BuildingInspector,
  type BuildingSelection,
} from "../../app/components/BuildingInspector";
import { ExperienceModeRail } from "../../app/components/ExperienceModeRail";
import { SolarOrbit } from "../../app/components/SolarOrbit";

describe("ExperienceModeRail", () => {
  it("exposes four compact, pressed-state instruments and the about action", async () => {
    const user = userEvent.setup();
    const onModeChange = vi.fn();
    const onAbout = vi.fn();
    render(
      <ExperienceModeRail
        activeMode="walk"
        onModeChange={onModeChange}
        onAbout={onAbout}
      />,
    );

    expect(screen.getByRole("button", { name: "Walk instrument" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await user.click(screen.getByRole("button", { name: "Light instrument" }));
    await user.click(screen.getByRole("button", { name: "About Sighted" }));

    expect(onModeChange).toHaveBeenCalledWith("light");
    expect(onAbout).toHaveBeenCalledOnce();
  });
});

describe("SolarOrbit", () => {
  it("keeps the visual orbit fully operable by range input and buttons", async () => {
    const user = userEvent.setup();
    const onTimeChange = vi.fn();
    const onTogglePlaying = vi.fn();
    const onNow = vi.fn();
    const onOrientTowardSun = vi.fn();
    render(
      <SolarOrbit
        timeMinutes={720}
        formattedTime="12:00 PM"
        elevation={55}
        azimuth={180}
        isPlaying={false}
        presets={[{ label: "Golden", minutes: 1140 }]}
        onTimeChange={onTimeChange}
        onTogglePlaying={onTogglePlaying}
        onNow={onNow}
        onOrientTowardSun={onOrientTowardSun}
      />,
    );

    await user.click(screen.getByRole("button", { name: "Set light to Golden" }));
    await user.click(
      screen.getByRole("button", { name: "Play sunlight animation" }),
    );
    await user.click(screen.getByRole("button", { name: "Now" }));
    await user.click(
      screen.getByRole("button", { name: "Orient map toward the sun" }),
    );

    expect(screen.getByRole("slider", { name: "Simulated Manhattan time" })).toHaveValue(
      "720",
    );
    expect(onTimeChange).toHaveBeenCalledWith(1140);
    expect(onTogglePlaying).toHaveBeenCalledOnce();
    expect(onNow).toHaveBeenCalledOnce();
    expect(onOrientTowardSun).toHaveBeenCalledOnce();
  });
});

describe("Architecture controls and inspector", () => {
  it("switches detail levels and reports model inventory", async () => {
    const user = userEvent.setup();
    const onDetailChange = vi.fn();
    const onLensChange = vi.fn();
    const onFocusDetail = vi.fn();
    render(
      <ArchitectureControls
        detail="detail"
        lens="ambient"
        modeledBuildings={45_311}
        modeledDetails={8_247}
        onDetailChange={onDetailChange}
        onLensChange={onLensChange}
        onFocusDetail={onFocusDetail}
        onClose={vi.fn()}
      />,
    );

    expect(screen.getByText("45,311")).toBeVisible();
    expect(screen.getByText("8,247")).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Show city massing" }));
    await user.click(screen.getByRole("button", { name: "View buildings by era" }));
    await user.click(
      screen.getByRole("button", { name: /Enter architecture scan/i }),
    );
    expect(onDetailChange).toHaveBeenCalledWith("massing");
    expect(onLensChange).toHaveBeenCalledWith("era");
    expect(onFocusDetail).toHaveBeenCalledOnce();
  });

  it("labels official and interpretive building data without overstating fidelity", () => {
    const building: BuildingSelection = {
      id: "101",
      heightFt: 640,
      floors: 49,
      year: 1931,
      era: "prewar",
      material: "limestone",
      roofline: "crown",
      roofFeature: "spire",
      styleFamily: "setback-deco",
      facadeRhythm: "vertical-tower-bays",
    };
    render(
      <BuildingInspector
        building={building}
        solarExposure="Directional daylight"
        onClose={vi.fn()}
      />,
    );

    expect(screen.getByText("Setback deco")).toBeVisible();
    expect(screen.getByText("640 ft")).toBeVisible();
    expect(screen.getByText("Vertical tower bays")).toBeVisible();
    expect(screen.getByText("Spire")).toBeVisible();
    expect(screen.getByText("Directional daylight")).toBeVisible();
    expect(screen.getByText(/Official: footprint, roof height/i)).toBeVisible();
    expect(screen.getByText(/interpretive/i)).toBeVisible();
  });
});
