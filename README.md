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
npm run typecheck
npm run lint
npm run build
```

## Data attribution

- NYC OTI Building Footprints
- OpenStreetMap contributors
- OpenFreeMap / OpenMapTiles

The moving shadows in phase one are a performant visual approximation. They are
not yet the analytical sunlight model used to make venue recommendations.
