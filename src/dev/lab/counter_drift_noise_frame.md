# Counter-drifting noise: the noise-frame sandwich

Goal: the turbulence noise field translates opposite to a cloud's drift (cloud left, noise right), indefinitely and seam-free, with the feathering never degrading. The lab page for this is `counter_drift_noise_frame_lab.html`.

## Why the two prior candidates behaved the way they did

Fixed filter, drifting cloud (the anchor probe's screen mode) works forever because unstitched feTurbulence is an infinite pure function of user space — the spec's reference algorithm computes `vec = point × baseFrequency` with no region input, so there is nothing to run out of. But the noise stands still on screen; only the relative motion comes from the cloud's own drift.

Moving the noise instead by scrolling the rendered raster (animated `feOffset`, optionally with `feTile`) is structurally doomed, for three independent reasons:

1. `feOffset` shifts a finite image inside the filter region and the vacated pixels are defined to become transparent black (Filter Effects §9.1). Transparent black fed into `feDisplacementMap` gives the constant displacement `scale·(0−0.5)` — no wispiness, just the blurred blob shifted by a constant. That is exactly the "underlying, unfiltered-looking cloud" symptom. The same failure is documented in the wild: Stack Overflow 73711166's animated-feOffset displacement dies once `dx` passes roughly 8000–12000.
2. A seamless wrap of the offset would have to be a whole noise period. The Perlin lattice repeats every 256 cells (`bx0 &= 0xFF` in the spec code; `kBlockSize = 256` in Skia), so the field's exact period is `256 / baseFrequency` — 25,600 px at our 0.01. A raster big enough to scroll through one period is five screens wide; per frame, per cloud.
3. The `feTile` + `stitchTiles="stitch"` escape is broken in Chromium: Skia's turbulence ignores the stitch tile's x/y (the wrap is hardcoded to origin) and mishandles the wrap values on the GPU (Skia bug 11155, confirmed against today's Skia main), on top of stitch's frequency snapping — the mechanism behind the bistable churn flip.

The root mistake in both raster approaches: they move the noise as an image. The image is finite; the noise function is not.

## The sandwich

Move the noise as a coordinate system instead. Three nested nodes:

- Outer node — carries the cloud's screen drift, exactly as today. No filter.
- Noise frame — the middle node, carries the filter reference and a translate. The noise field is anchored to this node's local user space, so this translate is the noise's screen motion, applied to the already-filtered raster.
- Carrier/body — the inner node, translated by exactly the negative of the noise frame's translate, so the puffs stay where the outer node put them while the noise field slides through them.

Bookkeeping (all in screen px): `S` is the cloud's screen position (outer), `D` is the cloud's position inside the noise field. The noise frame translates by `−D`, the carrier by `+D`; the noise's screen phase is then `N = S − D`. For cloud speed `v` leftward and noise speed `w` rightward: `Ṡ = −v` and `Ḋ = −(v + w)`. Every value is a plain translate updated per frame — no feOffset, no feTile, no stitching, `stitchTiles="noStitch"` throughout.

Region handling is what killed the earlier "move the filter" attempt, and the sandwich makes it a non-issue:

- SVG stage: the filter is `filterUnits="userSpaceOnUse"` and its x/y/width/height are set every frame to the carrier's current box plus a margin (blur reach + scale/2). Region geometry cannot disturb the noise (see fact 1 below), so this is pure windowing — the finite raster window rides the cloud while the infinite function stays pinned to the frame.
- HTML stage: no explicit region; Blink resolves the region from the ink overflow of the filtered element's contents, which follows the counter-translated body wherever it goes.

`D` is wrapped by whole noise periods (`256 / baseFrequency_x` = 25,600 px) so an endless run never accumulates coordinates; the wrap teleports the field by exactly one lattice period, which is invisible because the field is exactly periodic. The lab's "Jump one noise period" button performs one such teleport on demand — if the renderer honors the lattice period, the jump cannot be seen. Wrapping to the symmetric interval also keeps noise-space coordinates small (≤ 1024 at the finest octave), far from any precision or validity limits.

The old candidates are the sandwich's degenerate cases: noise speed 0 is the screen-pinned probe, and folding the frame's translate to zero is the element-anchored rigid drift.

## Verified fact base

Every claim below was verified against the primary source (spec text and reference code grepped from a downloaded snapshot; Skia/Blink lines fetched and matched verbatim). Workflow agents located the sources; nothing was accepted on their word alone.

1. Unstitched turbulence is region-independent, anchored to the filtered element's local space. Spec: the reference `turbulence()` uses only `point × baseFrequency`; stitch is the sole path where tile geometry enters. Chromium: the noise is an `SkShader` in an `SkImageFilters::Shader` — "The shader is defined in the image filter's local coordinate system" (SkImageFilters.h); all backends compute `noiseVec = (local + 0.5) × baseFrequency`; the region/subregion only crops. Empirically: our churn-flip labs (noStitch made region geometry irrelevant).
2. Filter first, then the element's own transform. SVG2 rendering model: "effects are applied to the rendered result of the group immediately before any transforms on the group are applied". Same for CSS filter + transform on HTML. So a translate on the noise frame moves the finished noise rigidly — the mechanism the probe's element-anchored mode already demonstrated.
3. The noise field is exactly periodic with period `256 / baseFrequency` per axis. Spec: `& 0xFF` lattice mask, octaves double as `vec *= 2`, so one fundamental period wraps all octaves identically. Skia: `kBlockSize = 256`, `latticeLookup = (U32)(iround(floorValX)) & 0xFF`. This is what makes the `D` wrap seamless. Nobody in the wild appears to publish this trick for SVG; the closest documented analog is After Effects' fractal-noise offset looping.
4. Skia has no negative-coordinate cliff. The spec's reference code (`t = vec + 4096; (int)t`) breaks below −4096 noise units, but Skia uses a true `floor` plus unsigned masking (CPU) and repeat-wrapped 256-wide lattice textures (GPU), correct arbitrarily far negative. Caveat noted for completeness: the GPU shaders compute in SkSL `half`; on mobile GPUs where that is real fp16, the finest octave degrades once noise coordinates reach ~1024 — irrelevant on desktop, and the symmetric wrap keeps us at that boundary at worst.
5. The region re-resolves as content moves. SVG: a per-frame transform change forces layout, a bbox change invalidates the cached filter data, and the region is re-resolved against the new reference box (verified through Blink's `layout_svg_container.cc` → `svg_resources.cc` → `filter_effect_builder.cc` chain); our explicit per-frame region sidesteps even that. HTML: `PaintLayer::UpdateFilterReferenceBox` rebuilds the reference box from ink overflow including descendants each prepaint. One honest gap: CSSWG issue 13964 leaves the HTML region unspecified, and smfr claims Blink uses the border box for percentage regions — which contradicts both the Blink trace and our own flip-lab evidence (the stitch tile demonstrably breathed with the ink box). The lab page settles it by eye: if percentages bound to the border box, the HTML stage would visibly clip within a minute.

Also confirmed in passing: Blink divides baseFrequency by the filter scale, so the period in CSS px is zoom-independent, and the wrap constant stays correct under page zoom.

## What the lab page must show

1. SVG stage: wisps stream rightward through the leftward-drifting silhouette, region outline glued to the cloud, no degradation over many passes and period wraps.
2. "Jump one noise period" is invisible in motion and on pause.
3. HTML stage: same behavior with divs + CSS filter, churn on — this is the direct blueprint for the shipped visual, and it doubles as the empirical answer to the region-basis gap in fact 5.

## Per-cloud versus whole-sky, and what the fps said

Two multi-cloud shapes of the same technique:

- Per-cloud sandwiches: every cloud gets its own frame/carrier trio referencing one shared filter def (percentage regions, since explicit region values live on the def and cannot differ per cloud). Each cloud carries its own `D`, so per-cloud noise windows and even per-cloud wind are possible.
- Whole-sky (the unified turbulence layer): one noise frame wraps the entire cloud layer and carries the filter plus the wind translate `N`; each cloud sits inside at local `S − N`. Per-cloud `D` disappears; one explicit `userSpaceOnUse` region follows the viewport in frame space (`x = −N − margin`, sky-band height), and `N` wraps by the period. Cross-cloud pattern variety comes from position in the one field.

Measured in the lab (one machine, display caps at 32 fps): a single per-cloud sandwich runs at the cap, but the per-cloud variant collapses immediately — 2 clouds ≈ 20 fps, 3 clouds ≈ 12 fps, worse from there — because every sandwich re-runs blur, turbulence, and displacement over its own mostly-overlapping region and the filtered surfaces then composite on top of each other. Churn costs about another 10 fps on top. The whole-sky variant pays one filter pass regardless of cloud count and is the architecture of record for multiple clouds; the per-cloud variant remains valid for a single hero cloud or for a future per-cloud-wind experiment. Look difference to keep in mind: whole-sky filters the flattened union, so overlapping clouds feather as one shape, and per-cloud blend/goo interplay changes.

## Integration sketch for the shipped visual

Whole-sky: the cloud container gains one noise-frame child that carries `filter: url(#clouds-scene-turbulence)` and `translate3d(N)`, all cloud elements move inside it, and the simulation places each cloud at `left − N` instead of `left` (one subtraction — per-cloud code is otherwise untouched). `Ṅ = +w`, wrapped by the period; the filter's explicit region follows the viewport in frame space each frame.

The per-cloud variant for reference: `.cloud` keeps the simulation's screen placement, a noise-frame child carries the filter and `translate3d(−D)`, a body child carries `translate3d(+D)` and the puffs, with `D` integrating `−(v + w)` per cloud and wrapping by the period.

- Whole-sky puts every per-cloud transform below the filter, so the existing flip, size envelope, and bob need no changes — none of them can touch the noise. (In the per-cloud variant, flip and envelope would have to move to the innermost node, or they would mirror the wind and modulate its speed.)
- Pattern variety: whole-sky gets it from position — each cloud sits elsewhere in the one field, so the known "every cloud shares the same noise pattern" limit dissolves. (The per-cloud variant achieves the same with a random initial `D`.)
- Churn is compatible: under noStitch, breathing ink boxes cannot reshuffle the field (the churn-flip fix stands). Measured cost on the lab machine is about 10 fps, so churn under turbulence may become a per-mode taste decision.
- The noise wind speed `w` is a candidate mode knob; 0 must reproduce today's look exactly.

## Files

- `counter_drift_noise_frame_lab.html` — the standalone proof, SVG and HTML stages, sliders for both speeds, displacement, churn, region outline, period-jump button, endless-run wrap counters.
- `spec_snapshot_filter_effects_1.html` / `.txt` — Filter Effects Level 1 snapshot used for grepping; keep or delete freely.

## Sources

- Filter Effects Level 1, feTurbulence reference code, filterUnits, §9.1 undefined pixels — https://www.w3.org/TR/filter-effects-1/
- SVG2 rendering model, effect-before-transform ordering — https://www.w3.org/TR/SVG2/render.html
- Skia shader-in-local-space — https://github.com/google/skia/blob/main/include/effects/SkImageFilters.h
- Skia Perlin implementation (floor, mask, stitch wrap) — https://github.com/google/skia/blob/main/src/opts/SkRasterPipeline_opts.h
- Blink feTurbulence (stitch gets subregion size only; zoom scaling) — https://source.chromium.org/chromium/chromium/src/+/main:third_party/blink/renderer/platform/graphics/filters/fe_turbulence.cc
- Skia stitch-tile-origin divergence — https://groups.google.com/g/skia-discuss/c/uAOdXbjbaBg (Skia bug 11155; Monorail link dead)
- feOffset run-out in the wild — https://stackoverflow.com/questions/73711166/
- HTML filter region unspecified — https://github.com/w3c/csswg-drafts/issues/13964
