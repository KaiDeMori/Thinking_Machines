# Turbulence + churn flip: definition, cause, and fix

Extracted from `clouds_in_the_sky_enhanced_experimentation.md`, where churn (`churn_pixels`, per-mode `--cloud-churn`) and the turbulence look are defined.

## Definition

With turbulence active and churn above zero, an individual cloud intermittently snaps between two distinct silhouettes — for example one with a small edge protrusion and one without — flipping back and forth rather than morphing smoothly. Each of the two states is otherwise stable, drifting only gently as churn continues. The effect is purely intra-cloud: it reproduces on a single isolated cloud with drift, bob, size envelope, and opacity variation all disabled, so churn under turbulence is the only moving input. "Glitch" here means exactly this bi-stable flip.

## Root cause

The turbulence look is an SVG filter applied per cloud element (`feTurbulence` fractal noise → `feDisplacementMap`), and the filter carries `stitchTiles="stitch"`. Stitching is the cause. When it is on, the user agent snaps the noise frequency so that a whole number of noise periods fits across the filter tile: the effective first-octave frequency becomes `round(tileWidth × baseFrequency) / tileWidth` per axis, with the exact crossover at the geometric mean `√(k·(k+1))` rather than the arithmetic midpoint. That count is an integer, so the snapped frequency — and with it the entire multi-octave noise field — is a step function of the tile's *size*: constant over a range of sizes, then jumping to a new configuration the moment the size crosses a boundary.

Churn supplies the size change. It animates each puff on its own small orbit, so the cloud element's ink-overflow box — the union of the painted puffs — breathes continuously in width and height. For a CSS `filter` that references an SVG filter on an HTML element, browsers size the turbulence tile to that ink-overflow box; this is not actually specified (CSSWG issue #13964) but is what Blink and Gecko do. So churn breathes the tile size, and stitching turns that continuous size change into a discrete reshuffle of the noise whenever the size crosses a period-count boundary. Each reshuffle re-warps the whole silhouette through `feDisplacementMap`; between crossings the count is fixed and the silhouette only drifts, because the puffs slide under a frozen noise configuration and the within-plateau frequency `count / size` changes only slightly. That is the flip.

The driver is tile *size*, not the box's position. In Chromium's renderer (Skia) the turbulence shader ignores the tile offset entirely and uses only the tile size — and mishandles the stitch wrap values — a known non-compliance tracked as Skia bug 11155. Independently, the spec's reference algorithm shows that without stitching the noise is sampled at absolute coordinates (`vec = point × baseFrequency`) and does not depend on the tile at all. So `stitchTiles` is the single thing that makes region geometry matter, and it makes only the size matter — which is why the earlier "the box origin hands off between puffs and jumps between positions" account was off: the union box is a `min`/`max` of continuous puff positions and moves continuously, the discreteness lives in the integer stitch math inside `feTurbulence`, and the origin is not even an input on this renderer.

## Why two states, and why only a few clouds

Two states, because the response is a quantiser crossing a single integer boundary under a periodic driver. Within one size plateau every stitch integer is constant and the field is frozen. When the breathing amplitude is just large enough to carry the size across one boundary and back each churn cycle, the period count toggles between two adjacent integers and the field snaps between exactly two locked configurations. The driver is strictly periodic and the map is a `round()`, so the result is a clean two-state toggle, with no sensitive dependence and no chaotic continuum.

Only a few clouds, because a flip requires the breathing size range to straddle a boundary, and the boundaries are sparse relative to churn's amplitude. They sit at roughly every `1 / baseFrequency` pixels of tile size — about 100 px in width and 71 px in height for the shipped `baseFrequency="0.01 0.014"`. A cloud's box is a couple hundred pixels each way and breathes by only a few pixels, so unless its size happens to sit within one breathing-amplitude of a boundary it stays inside a single plateau and merely wobbles. Landing on a boundary is a coincidence of the particular shape, which is why re-rolling changes which clouds flip and why the minority is small. The anisotropic frequency gives two independent chances — a width boundary or a height boundary — both rare.

## Fix

Any intervention that stops the tile size from crossing a boundary removes the flip:

1. `stitchTiles="noStitch"` (the default) — the most direct fix. Without stitching the noise no longer depends on tile size at all, so a breathing box cannot reshuffle it. It is a one-attribute change that leaves the region tracking content; the seam-hiding that stitching provides is unneeded when the whole cloud is a single tile, so confirm by eye that the look is unchanged.
2. A fixed tile — `filterUnits="userSpaceOnUse"` with an explicit rectangle covering the cloud plus its displacement margin. Churn then slides the puffs under a stationary noise field. This is the faithful fix already tested in the isolation lab; it keeps the look closest to the original and stays the most dynamic.
3. `contain: paint` on the cloud element — clamps the ink-overflow box to the border box, so the tile size stops breathing. It also removes the flip but produces a flatter, calmer wobble; a candidate for a separate mode rather than a drop-in replacement.
4. Churn at zero whenever turbulence is on — the simplest mitigation, no filter change.

## How we know

The mechanism is demonstrated deterministically in `bistable_glitch_hypothesis_test.html`: two stationary blobs share the identical stitched turbulence filter, and the only animated quantity is each filter's tile width, driven by a sine. One tile is centred on a period-count boundary and snaps at every crossing; the other sits inside a plateau, at the same amplitude, and only drifts. Turning `stitchTiles` off freezes both fields, showing that size stops mattering; raising the amplitude until the plateau tile's swing reaches a boundary makes it snap too, at exactly the crossing moment. This isolates tile size as the sole driver.

The earlier isolation (`turbulence_churn_flip_lab.html`) could not make that separation: its two clean fixes — a fixed `userSpaceOnUse` region and `contain: paint` — both pin the box's size and its origin at once, so they proved the box was involved but could not tell size from position, and its origin readout only appeared to correlate because a cloud's box size and position co-vary under churn. The Skia source (bug 11155) settles that it is size, and the deterministic test confirms it end to end.

## Sources

- Stitch algorithm — frequency snapped to `round(tileWidth × baseFrequency)` periods per axis: Filter Effects Level 1 `feTurbulence` reference code and `stitchTiles` prose. https://www.w3.org/TR/filter-effects-1/#feTurbulenceElement and https://developer.mozilla.org/en-US/docs/Web/SVG/Attribute/stitchTiles
- Chromium/Skia ignores the turbulence tile offset and uses only tile size (and mishandles wrap): skia-discuss thread and Skia bug 11155. https://groups.google.com/g/skia-discuss/c/uAOdXbjbaBg
- Without stitching the noise samples absolute coordinates, so region geometry is irrelevant: Filter Effects Level 1 `feTurbulence` reference algorithm (`vec = point × baseFrequency`).
- Filter region for a CSS filter on an HTML box with ink overflow is unspecified; Blink and Gecko track ink overflow: CSSWG issue #13964. https://github.com/w3c/csswg-drafts/issues/13964
