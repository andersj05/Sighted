import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { DiscoveryControls } from "../../app/components/DiscoveryControls";

const renderControls = () => {
  const handlers = {
    onIntentChange: vi.fn(),
    onWalkMinutesChange: vi.fn(),
    onLocate: vi.fn(),
    onResetOrigin: vi.fn(),
    onSelectLandmark: vi.fn(),
    onDiscover: vi.fn(),
  };
  render(
    <DiscoveryControls
      selectedIntent="Dinner"
      walkMinutes={15}
      locationMessage="Tap the map to move your origin"
      {...handlers}
    />,
  );
  return handlers;
};

describe("DiscoveryControls", () => {
  it("searches aliases and selects a Manhattan landmark", async () => {
    const user = userEvent.setup();
    const handlers = renderControls();

    await user.type(
      screen.getByRole("combobox", { name: /search a Manhattan landmark/i }),
      "world trade",
    );
    await user.click(
      screen.getByRole("button", { name: /World Trade Center/i }),
    );

    expect(handlers.onSelectLandmark).toHaveBeenCalledWith(
      expect.objectContaining({ name: "World Trade Center" }),
    );
    expect(screen.getByText(/World Trade Center, Financial District/i)).toBeVisible();
    expect(
      screen.queryByRole("button", { name: /World Trade Center/i }),
    ).not.toBeInTheDocument();
  });

  it("reports a useful message for an unknown landmark", async () => {
    const user = userEvent.setup();
    renderControls();
    const search = screen.getByRole("combobox", {
      name: /search a Manhattan landmark/i,
    });
    await user.type(search, "not a real place");
    await user.type(search, "{Enter}");
    expect(screen.getByText(/Try World Trade Center/i)).toBeVisible();
  });

  it("wires intent, distance, location, reset, and discovery actions", async () => {
    const user = userEvent.setup();
    const handlers = renderControls();

    await user.click(screen.getByRole("button", { name: "Cocktails" }));
    fireEvent.change(screen.getByRole("slider", { name: "Walking time" }), {
      target: { value: "25" },
    });
    await user.click(screen.getByRole("button", { name: /Use my location/i }));
    await user.click(
      screen.getByRole("button", { name: /Return to demo origin/i }),
    );
    await user.click(
      screen.getByRole("button", { name: /Show places in the light/i }),
    );

    expect(handlers.onIntentChange).toHaveBeenCalledWith("Cocktails");
    expect(handlers.onWalkMinutesChange).toHaveBeenCalledWith(25);
    expect(handlers.onLocate).toHaveBeenCalledOnce();
    expect(handlers.onResetOrigin).toHaveBeenCalledOnce();
    expect(handlers.onDiscover).toHaveBeenCalledOnce();
  });
});
