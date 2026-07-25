# Sighted experience roadmap

Sighted should behave like a time-aware field guide, not a generic restaurant
finder laid over a 3D map. The product advantage is the relationship between
place, walking effort, weather, building geometry, and a specific moment.

## Product principles

1. The map is the interface. Controls should reveal the city rather than cover it.
2. Every recommendation explains why it fits the selected light and atmosphere.
3. Motion communicates a change in space, time, or route state; it is never decoration.
4. Analytical confidence is visible. Modeled, inferred, and community-verified
   claims must not look equivalent.
5. A useful mobile session should take less than thirty seconds from location to route.

## Next build: route as a sequence

The current route renders a lit gradient, origin/destination markers, and a GPU
checkpoint for each walking leg. The next iteration should turn that geometry
into a short visual itinerary:

- label turns with street names from the basemap;
- score each block for sun, shade, grade, and sidewalk comfort;
- offer `Fastest`, `Sunniest`, and `Shadiest` route variants;
- animate a single progress cursor only while the user scrubs or previews;
- show the next two decisions as editorial route cards instead of a dense list;
- preserve a static line and reduced-motion alternative.

This requires a routable pedestrian graph (Valhalla, OpenRouteService, or a
self-hosted equivalent), segment-level shade sampling, and cached route results.

## Interactive scenes

### Solar compass

The implemented `View sun` action turns and pitches the camera toward the
simulated world-space sun. Extend it with a small compass arc that explains
sunrise, solar noon, sunset, and the current azimuth without detaching the sun
from the map.

### Street-canyon lens

At close zoom, transition from the island model into a street-level section
showing the selected block, facade orientation, tree canopy, awnings, and the
predicted sunlight window for outdoor tables.

### Light clock

Let users drag through the next four hours while buildings and recommendations
update together. Mark meaningful transitions such as “terrace enters sun” or
“sunset clears the west facade,” rather than showing only clock ticks.

### Scene bookmarks

Package morning coffee, shaded lunch, golden-hour drinks, sunset rooftop, and
quiet evening as authored camera/time states. These are starting points, not
filters: users can still adjust every underlying parameter.

## Differentiating recommendations

- **Sun window:** “Direct sun from 5:42–6:26 PM,” with confidence and obstruction source.
- **Sunset line of sight:** score skyline obstruction and horizon direction, not
  only facade orientation.
- **Thermal comfort:** combine sun, wind, temperature, humidity, and shade.
- **Noise texture:** distinguish traffic, crowd, construction, and quiet courtyard.
- **Accessibility:** curb cuts, grade, crossing complexity, elevator access, and
  a low-exertion routing mode.
- **Plan B nearby:** pair every outdoor result with a credible indoor fallback.
- **Group overlap:** find a meeting place inside several users' walk-time polygons.
- **Light provenance:** let venues or visitors verify table orientation and
  seasonal outdoor setup without overwriting modeled data.

## Delivery sequence

1. Replace prototype venues with a licensed place-data provider and explicit
   outdoor-seating metadata.
2. Add a pedestrian routing service and segment-level route geometry.
3. Build an offline solar-analysis job that samples building obstruction by
   facade and fifteen-minute interval.
4. Add weather-aware comfort scoring and confidence labels.
5. Implement the street-canyon lens on a small, measured Manhattan pilot area.
6. Validate route comprehension, time-to-result, and recommendation trust with
   moderated mobile usability sessions before expanding the interaction set.

Performance budgets remain non-negotiable: no idle animation loop, no
unbounded building or shadow work, capped pixel density, route updates under
100 ms after cached data is available, and a usable local fallback when the
network basemap is unavailable.
