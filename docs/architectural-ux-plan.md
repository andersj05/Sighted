# Sighted Architectural Light Atlas

## Product intent

Sighted is a map-first instrument for finding where Manhattan will feel best at a given moment. The interface should behave like a quiet spatial tool, not a dashboard placed over a map.

## Experience architecture

### Persistent spatial instruments

1. **Mode rail** — a 64 px vertical rail for Place, Walk, Light, and Architecture. A mode changes the map lens; it does not open a permanent dashboard. Saved scenes remain a planned instrument.
2. **Place command** — an on-demand command sheet for landmark search and locating the user. It closes after the origin is set.
3. **Solar orbit** — a bottom-edge light ribbon. Dragging its solar handle changes time continuously; preset markers expose dawn, high sun, golden hour, sunset, and now.
4. **Context inspector** — a compact right-edge sheet used for either a selected building or ranked places. It is closed by default and supports collapsed, peek, and full states.

### Novel controls

- **Solar orbit:** time and sun direction become one spatial control. The handle travels along the day arc instead of a generic range track.
- **Light lens:** a map mode that reveals sun-facing façades, shadow corridors, and the remaining direct-sun window around the selected point.
- **Walk weave:** route alternatives are shown as Fastest, Sunniest, and Shadiest threads, with segment-level exposure rather than one undifferentiated line.
- **Architecture scan:** hovering or selecting a building opens a thin vertical section showing era, estimated floor cadence, roofline class, height, and sunlight direction.
- **Scene bookmarks:** a saved scene combines origin, time, atmosphere, walk range, camera, and selected route so the user can compare moments rather than only places.

## Responsive behavior

### Desktop

- Map occupies the full viewport.
- Mode rail consumes 56 px.
- Context sheets use at most 336 px and exist only while relevant.
- Solar orbit occupies 72 px collapsed and 132 px while actively manipulated.
- Search opens as a 420 px command sheet anchored to the rail.

### Mobile

- Bottom mode dock replaces the left rail.
- Context inspector becomes a three-detent sheet: 96 px peek, 42 svh browse, 78 svh detail.
- Solar orbit becomes a thumb-reachable arc above the mode dock.
- The map remains visible behind every sheet and retains at least 42% of viewport height.

## Motion contract

- Micro feedback: 120–160 ms.
- Sheet and inspector transitions: 240–320 ms using `cubic-bezier(0.16, 1, 0.3, 1)`.
- Time-of-day palette interpolation: 420 ms.
- Camera motion: 650–900 ms, never triggered by hover.
- Layout and camera transitions are sequenced so they do not compete.
- Every transform has a reduced-motion path with zero spatial travel.

## Architectural rendering contract

### LOD 0 — borough view

- Official footprint and roof-height massing.
- One extrusion draw path.
- Labels and streets remain legible.

### LOD 1 — neighborhood view

- Construction-era and height-class material expression.
- Real ground elevation is used as the extrusion base.
- Roofline class and floor cadence are encoded in vector-tile properties.
- Rooftop/crown detail is enabled only above the neighborhood zoom threshold.

### LOD 2 — close range

- Procedural setback/crown tiers for eligible tall footprints.
- Façade cadence appears as restrained horizontal floor bands or patterns.
- Selected buildings gain an outline and architecture metadata.
- Work is capped to visible/selected geometry; no permanent render loop is allowed.

### Architecture lens

The Form instrument is a compact three-reading atlas rather than a filter
dashboard:

- **Light** keeps the solar palette dominant so mass and shadow remain primary.
- **Era** separates pre-1946, 1946-79, 1980-99, and 2000+ construction.
- **Fabric** separates inferred masonry, stone, glass, and metal envelopes.

Fabric is the default city reading, so Manhattan arrives with architectural
variation before the user opens Form. Each material family has three
deterministic tonal variants and a dedicated window/mullion cadence. Choosing a
lens automatically enables progressive detail. Entering Architecture Scan
closes the sheet, moves to the close-range LOD, and returns the map to the full
viewport. On mobile, the sheet is capped to 42% of the viewport so the city
remains visible while controls are open.

Eligible roofs gain deterministic water-tower, stair-bulkhead, mechanical,
crown-cap, or spire silhouettes without creating another render path. Facades
use material-specific punched windows, ribbon bands, curtain-wall modules, and
mortar/mullion colors.

### Sighted cartography

The provider supplies street, water, park, and label geometry, but not the
visual language. At runtime its paint rules are cloned and translated into a
Sighted-native palette: near-black water, ink-green land, restrained warm road
hierarchy, muted parks, and low-contrast labels with a dark halo. Generic POIs,
provider building layers, highway shields, and fill textures are removed.

The result is one continuous composition. Streets and labels remain useful
context under the 3D city while ground, façade, panels, solar lighting, and
selection states share the same contrast and color system. The local-first
fallback uses the same background token.

### Source-honesty contract

- NYC Open Data provides footprint, roof height, and recorded construction year.
- Style family, material, window rhythm, floor count, setback geometry, and
  rooftop features are deterministic interpretations and are labeled as such.
- `facade_variant` is a stable visual seed, not a claim about a surveyed
  building color.
- PLUTO's building class and land-use fields are the next citywide inputs for
  improving envelope inference; the public dictionary does not define a
  citywide surveyed exterior-material field.
- The style taxonomy is informed by the Landmarks Preservation Commission's
  architectural resources, but it is not a landmark designation or a claim that
  every individual facade has been surveyed.
- NYC Planning's 2014 3D model is the future truth path for selected roof
  structures and iconic buildings after conversion and provenance review.

Primary references:

- https://www.nyc.gov/site/lpc/designations/maps.page
- https://www.nyc.gov/site/lpc/applications/rowhouse-manual.page
- https://www.nyc.gov/content/planning/pages/resources/datasets/nyc-3d-model
- https://www.nyc.gov/assets/planning/download/pdf/data-maps/open-data/pluto_datadictionary.pdf

### Future LOD 2 truth path

NYC Planning publishes an older hybrid LOD 1/2 CityGML model derived from 2014 aerial imagery. Approximately 100 iconic buildings were captured at LOD 2. That dataset is suitable for a curated iconic-building pipeline after conversion and licensing/provenance review, but it must not be presented as a current citywide model.

## Performance budgets

- No additional continuously animating WebGL renderer.
- Demand-driven map repainting only.
- Maximum device pixel ratio: 1.5.
- Architectural detail begins at zoom 15 and remains data-driven.
- No more than three additional extrusion/facade layers.
- Main application chunk remains under 650 KB.
- Map interaction target: 50–60 FPS on a current mid-range laptop and at least 30 FPS on a current mid-range phone.

## Accessibility

- 44 × 44 px minimum touch targets.
- All map-only meanings have text equivalents in sheets.
- Visible keyboard focus is never clipped by map overlays.
- Solar orbit supports arrow keys and announces Manhattan time.
- Sheet detents preserve logical focus and use `aria-expanded`.
- Color is not the sole indication of route or light quality.

## Figma/code mapping

| Figma concept | Production concept |
| --- | --- |
| Mode Rail | `ExperienceModeRail` |
| Place Command / Walk Sheet | `DiscoveryControls` |
| Solar Orbit | `SolarOrbit` |
| Context Inspector | `BuildingInspector` + ranked results |
| Route Thread | MapLibre route layers |
| Architecture Scan | building feature-state + inspector |
| Sighted / Primitives | raw CSS values |
| Sighted / Semantic | public CSS custom properties |
| Sighted / Dimensions | spacing and control geometry |

## Current implementation

- Place and Walk are separate, keyboard-addressable instruments. Selecting an
  origin advances the flow to Walk instead of leaving a permanent search panel.
- Light is controlled by a world-space solar orbit. Its accessible range input
  remains keyboard operable while the visible thumb travels along the day arc.
- Architecture switches MapLibre tier and facade layers between Massing and
  Detail modes. Fabric is on by default; Light, Era, and Fabric recolor the
  existing extrusion paths without adding another layer. Selecting a rendered
  building opens a source-honest inspector with style, window, envelope, and
  roof readings.
- The network basemap is restyled at load time into the Sighted palette, so
  provider geometry remains available without importing provider colors or
  visual clutter into the experience.
- IBM Plex Sans Condensed, IBM Plex Sans, and IBM Plex Mono are bundled locally
  and match the Figma typography foundation without a third-party font request.
- The MapLibre container is explicitly pinned to the viewport to prevent its
  stylesheet from restoring the canvas to the browser-default 300 px height.
- Desktop uses a right-edge inspector; mobile uses a compact sheet above the
  solar ribbon and bottom instrument dock so the map remains continuously visible.

## Next feature sequence

1. Add a three-detent mobile inspector with focus restoration between states.
2. Turn Walk Weave into Fastest, Sunniest, and Shadiest route alternatives.
3. Add direct-sun-window overlays for outdoor venues and selected facades.
4. Add scene bookmarks for origin, time, atmosphere, camera, and route comparison.
5. Ingest curated, provenance-reviewed LOD 2 landmark geometry for iconic buildings.

