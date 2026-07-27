import { expect, test } from "@playwright/test";

test("renders an idle 3D Manhattan scene and completes the route flow", async ({
  context,
  page,
}, testInfo) => {
  test.skip(testInfo.project.name.includes("mobile"), "desktop flow");
  await context.grantPermissions(["geolocation"], {
    origin: "http://localhost:3000",
  });
  await context.setGeolocation({
    longitude: -73.9903,
    latitude: 40.7359,
  });
  const mapResponses: Array<{ url: string; status: number }> = [];
  const pageErrors: string[] = [];
  page.on("response", (response) => {
    if (
      /maplibre-gl-worker|\.pbf(?:$|\?)|manhattan-land\.geojson/.test(
        response.url(),
      )
    ) {
      mapResponses.push({ url: response.url(), status: response.status() });
    }
  });
  page.on("pageerror", (error) => pageErrors.push(error.message));

  await page.goto("/");
  await expect(page.locator("main.experience")).toHaveAttribute(
    "data-sun-mode",
    "world-space",
  );
  await expect(page.locator("main.experience")).toHaveAttribute(
    "data-basemap",
    /network|fallback/,
  );
  await expect(page.locator("main.experience")).toHaveAttribute(
    "data-architecture-lens",
    "material",
  );
  await expect(
    page.getByRole("button", { name: "Place instrument" }),
  ).toHaveAttribute("aria-pressed", "true");
  const sceneStatus = page.locator(".scene-status");
  await expect(sceneStatus).toHaveAttribute("data-map-status", "ready");
  await expect
    .poll(async () =>
      Number(await sceneStatus.getAttribute("data-visible-buildings")),
    )
    .toBeGreaterThan(100);

  const canvas = page.locator("canvas.maplibregl-canvas");
  await expect(canvas).toBeVisible();
  const box = await canvas.boundingBox();
  expect(box?.width).toBeGreaterThan(900);
  expect(box?.height).toBeGreaterThan(500);
  expect(
    mapResponses.some(
      ({ url, status }) => url.endsWith(".mjs") && status === 200,
    ),
  ).toBe(true);
  expect(
    mapResponses.some(
      ({ url, status }) => url.includes(".pbf") && status === 200,
    ),
  ).toBe(true);
  expect(
    mapResponses.some(
      ({ url, status }) =>
        url.includes("manhattan-land.geojson") && status === 200,
    ),
  ).toBe(true);

  // The map canvas must settle when the user is not interacting. This catches
  // accidental triggerRepaint loops while allowing CSS-only marker animation.
  await page.waitForTimeout(900);
  const idleFrame = await canvas.evaluate((element) =>
    (element as HTMLCanvasElement).toDataURL(),
  );
  await page.waitForTimeout(500);
  const nextIdleFrame = await canvas.evaluate((element) =>
    (element as HTMLCanvasElement).toDataURL(),
  );
  expect(nextIdleFrame).toBe(idleFrame);

  const search = page.getByRole("combobox", {
    name: /search a Manhattan landmark/i,
  });
  await search.fill("world trade");
  await search.press("Enter");
  await expect(page.locator(".location-note")).toContainText(
    "World Trade Center",
  );

  await page.getByRole("button", { name: "Place instrument" }).click();
  await page.getByRole("button", { name: /Locate me/i }).click();
  await expect(page.locator(".location-note")).toContainText(
    "Using your current position",
  );
  await page.getByRole("button", { name: "Place instrument" }).click();
  await page.getByRole("button", { name: /Return to demo origin/i }).click();
  await expect(page.locator(".location-note")).toContainText(
    "Demo start: Greenwich Village",
  );

  await page.getByRole("button", { name: "Form instrument" }).click();
  await expect(
    page.getByRole("complementary", { name: "Architecture controls" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Show city massing" }).click();
  await expect(page.locator("main.experience")).toHaveAttribute(
    "data-architecture-detail",
    "massing",
  );
  await page
    .getByRole("button", { name: "Show architectural detail" })
    .click();
  await expect(page.locator("main.experience")).toHaveAttribute(
    "data-architecture-detail",
    "detail",
  );
  await page.getByRole("button", { name: "View buildings by era" }).click();
  await expect(page.locator("main.experience")).toHaveAttribute(
    "data-architecture-lens",
    "era",
  );
  await expect(page.getByText("Pre-1946")).toBeVisible();
  await page.getByRole("button", { name: "Enter architecture scan" }).click();
  await expect(
    page.getByRole("complementary", { name: "Architecture controls" }),
  ).toBeHidden();
  await page.getByRole("button", { name: "Walk instrument" }).click();
  await page.getByRole("button", { name: "Cocktails" }).click();
  await expect(page.getByRole("button", { name: "Cocktails" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.getByRole("slider", { name: "Walking time" }).fill("25");
  await expect(page.getByText("25 min")).toBeVisible();
  await page
    .getByRole("button", { name: /Find places in the light/i })
    .click();
  await expect(page.getByTestId("discovery-results")).toBeVisible();
  await expect(page.locator(".result-card")).toHaveCount(3);
  await expect(page.locator(".route-summary")).toContainText("Route study");
  await expect(page.locator(".destination-marker")).toBeVisible();

  await page.getByRole("button", { name: /About/i }).click();
  await expect(
    page.getByRole("dialog", { name: /Choose a feeling/i }),
  ).toBeVisible();
  await page.getByRole("button", { name: /Close how it works/i }).click();

  const timeSlider = page.getByRole("slider", {
    name: "Simulated Manhattan time",
  });
  await timeSlider.fill("720");
  await expect(timeSlider).toHaveValue("720");
  await page
    .getByRole("button", { name: /Play sunlight animation/i })
    .click();
  await expect
    .poll(async () => Number(await timeSlider.inputValue()))
    .toBeGreaterThan(720);
  await page
    .getByRole("button", { name: /Pause sunlight animation/i })
    .click();
  await page.getByRole("button", { name: "Now" }).click();
  await expect(timeSlider).not.toHaveValue("720");
  await page
    .getByRole("button", { name: "Orient map toward the sun" })
    .click();
  expect(pageErrors).toEqual([]);
});

test("keeps discovery and route controls usable on mobile", async ({
  page,
}, testInfo) => {
  test.skip(!testInfo.project.name.includes("mobile"), "mobile flow");
  await page.goto("/");
  await expect(page.locator(".scene-status")).toHaveAttribute(
    "data-map-status",
    "ready",
  );
  await expect(page.locator("main.experience")).toHaveAttribute(
    "data-architecture-lens",
    "material",
  );
  await expect(page.locator("canvas.maplibregl-canvas")).toBeVisible();
  await page.getByRole("button", { name: "Form instrument" }).click();
  await page.getByRole("button", { name: "View buildings by fabric" }).click();
  await expect(page.locator("main.experience")).toHaveAttribute(
    "data-architecture-lens",
    "material",
  );
  await expect(page.getByText("Masonry")).toBeVisible();
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Walk instrument" }).click();
  await expect(page.getByRole("button", { name: "Dinner" })).toBeVisible();
  await page.getByRole("button", { name: "Coffee" }).click();
  await expect(page.getByRole("button", { name: "Coffee" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page
    .getByRole("button", { name: /Find places in the light/i })
    .click();
  await expect(page.getByTestId("discovery-results")).toBeVisible();
  await expect(page.locator(".route-summary")).toContainText("Route study");
});
