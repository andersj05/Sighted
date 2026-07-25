# Sighted

Sighted is a time-aware, 3D Manhattan discovery experience. The phase-one
feasibility build validates Manhattan-scale building rendering, real solar
position controls, responsive interaction, and a public-data ingestion path.

## Development

```bash
npm ci
npm run data:buildings
npm run dev
```

The building pipeline downloads Manhattan records from the official NYC Office
of Technology and Innovation Building Footprints service, normalizes height
metadata, and produces a local vector-tile pyramid. Generated tiles and raw
download caches are intentionally excluded from source control.

## Quality gates

```bash
npm run test:all
```

The harness includes unit tests for sunlight and ranking, component interaction
tests, vector-tile decoding checks, production server smoke tests, and desktop
plus mobile Playwright flows. Coverage thresholds are enforced with
`npm run test:coverage`.

GitHub Actions runs linting, type-checking, thresholded coverage, a production
build, rendered-HTML smoke tests, desktop/mobile browser flows, a high-severity
production dependency audit, CodeQL analysis, and client bundle/image
performance budgets. Browser jobs regenerate and cache the official NYC
building tiles, so CI validates a clean checkout rather than relying on local
generated data. Dependabot maintains both npm packages and workflow actions.

Development follows `main` → `dev` → `feat/*` branches with Conventional Commit
messages. Feature branches merge into `dev` only after every quality gate passes.

## Runtime reliability

The MapLibre parsing worker is pinned under `public/vendor/` so Vite, Cloudflare,
and local development load the same tested worker bundle. Manhattan's building
tiles are bundled locally. The labeled street basemap uses the keyless
OpenFreeMap Liberty style and falls back to a bundled minimal style when that
network service is unavailable. Local NYC building geometry, sunlight, routes,
and discovery interactions remain usable in fallback mode.

## Data attribution

- NYC OTI Building Footprints
- NYC Department of City Planning Borough Boundaries
- OpenFreeMap / OpenMapTiles / OpenStreetMap

The moving shadows in phase one are a performant visual approximation. They are
not yet the analytical sunlight model used to make venue recommendations.
