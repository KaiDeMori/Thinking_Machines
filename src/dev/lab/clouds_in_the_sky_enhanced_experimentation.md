# Clouds in the sky (enhanced) — experimentation plan and findings

Goal: a pure-CSS/SVG recreation of the classic Windows XP "Bliss" wallpaper — rolling green hills under a blue sky — where the hills and sky are static and only the clouds move. No raster image of the scene; everything is drawn with gradients, shapes, and SVG filters. Reference image lives at `assets/raw/Bliss_(Windows_XP).png`.

We build slowly: get a good static composition first, then add motion one increment at a time, keeping a hand-composed static frame as the guaranteed fallback.

Design stance: visual pleasantry outranks historic accuracy. Getting the hills approximately right is enough to trigger recognition in anyone who knows the photo; for everyone else it should simply look nice. We match Bliss only as far as it serves a pleasant scene, and judge by eye as we go.

## Glossary

The single vocabulary, used verbatim across the lab labels, tooltips, and this document. A sky holds many clouds. Each parameter is either a spread — a low/high pair that each cloud is randomly drawn from, creating variety between clouds — or an envelope — a curve one cloud follows over its own life.

Scene
- Cloud count (`target_cloud_count`) — how many clouds share the sky at once.

Spread (how clouds differ from each other)
- Smallest cloud (`scale_min`) — size of the smallest clouds.
- Largest cloud (`scale_max`) — size of the largest clouds.
- Shortest life (`lifespan_min_seconds`) — the briefest a cloud lives.
- Longest life (`lifespan_max_seconds`) — the longest a cloud lives.

Envelope (how one cloud changes over its life)
- Birth scale (`birth_scale_percent`) — starting size as a percentage of a cloud's full size; 100 = constant, lower makes clouds grow in from small.
- Fade in (`fade_in_seconds`) — seconds to fade in when a cloud appears.
- Fade out (`fade_out_seconds`) — seconds to fade out as a cloud leaves.

Motion
- Drift (`speed_scale`) — sideways drift speed, shown as px/s of the fastest (closest) cloud.
- Bob (`bob_min_pixels` / `bob_max_pixels`) — vertical sway amplitude range, in pixels, that each cloud is drawn from.
- Churn (`churn_pixels`) — how much each cloud's shape wobbles.

Look
- Blur (`blur_pixels`) — edge softness.
- Opacity (`layer_opacity`) — overall see-through-ness of the cloud layer.
- Blend (`blend`) — how overlapping clouds blend.
- Silhouette (`silhouette`) — symmetric (cartoon) or varied.
- Turbulence (`turbulence`) — fractal wispy edges.
- Goo (`goo`) — merge overlaps into blobs.

## Integration surface

This is not a throwaway sketch — the lab imports the real app asset, so experiments land directly in the shipped files.

- Lab page: `src/dev/lab/clouds_in_the_sky_enhanced.html` mounts the visual full-screen; the lab driver adds Start / Finish / Dispose / Reset / Export buttons.
- Lab driver: `src/dev/lab/clouds_in_the_sky_enhanced_lab.ts` calls the factory and wires the buttons to the trigger functions; mounting auto-starts the ramp, so the lab is never a dead empty sky.
- Visual factory: `src/thinking_visuals/visuals/clouds_in_the_sky_enhanced.ts` — `create_clouds_in_the_sky_enhanced()` returns an `Active_thinking_visual`.
- Shared CSS: `src/styles/clouds_in_the_sky_enhanced.css` — the sky gradient, hills, and cloud/puff styling.

Lifecycle contract (`Active_thinking_visual`): `element`, `start()`, `finish()`, `dispose()`. Two vocabularies that share no words. The trigger functions above are commands the caller invokes. The internal states — `idle`, `ramp_up`, `running`, `ramp_down`, `stopped` — are what the scene currently is, set only by the simulation and mirrored onto `element.dataset.phase`. `start()` drives `idle → ramp_up`, and the simulation auto-advances `ramp_up → running` once the ramp completes. `finish()` drives any active state into `ramp_down`, which auto-advances to `stopped` once the last cloud is gone; `finish()` is valid from any active state, since a fast response can arrive mid-`ramp_up`. `dispose()` removes the element and is independent of phase — the "Show me" reveal disposes the visual whatever state it is in. No CSS depends on the enhanced visual's `data-phase`; the cloud population is driven entirely by the JS simulation.

The sustained `running` state — the settled, drifting Bliss sky — was built first and treated as the thing to get beautiful; the ramp transitions were added afterwards, in M9 below.

Architecture decision for the layered scene: the factory builds a small DOM subtree inside its root div (sky layer, hill layers, cloud layers) rather than stacking everything into one element's background, because parallax and per-cloud fades need independently animated elements. CSS in the shared stylesheet drives all of it. Class names follow the existing kebab BEM style already in that file (`thinking-visual--clouds-in-the-sky-enhanced`); TS identifiers stay loose_snake_case.

## Scene decomposition

Three independent layers that compose cleanly:

1. Sky — static.
2. Hills — static.
3. Clouds — the only moving part.

### Sky (static)

Single element, vertical multi-stop `linear-gradient` from a deep zenith blue to a pale, almost-white horizon (the pale band reads as atmospheric haze and sells depth). A soft `radial-gradient` sun/atmosphere bloom is stacked as the first layer in the comma-separated background list (first layer paints on top) and anchored low and off-centre, so it glows just above the hills. Pure CSS, no markup.

### Hills (static)

Decisive constraint: `clip-path: polygon()` supports straight segments only — no beziers — so it cannot draw Bliss's smooth roll. Shape options, worst to best for our goal:

- border-radius blobs — pure CSS, but each crest is an ellipse; hard to make an irregular ridge look natural.
- clip-path polygon — faceted / low-poly; wrong character for Bliss.
- inline SVG `<path>` with cubic-bezier `C`/`S` commands and `preserveAspectRatio="none"` to stretch full width — a true smooth ridge, self-contained, no external asset. This is the chosen method.

Cheapest depth win, independent of shape method: layer two or three hills, with the distant ones placed higher and rendered bluer and lower-contrast (aerial perspective), the near hill lower and brighter.

Note from the reference hunt: almost every "Windows XP in CSS" demo online cheats and drops in the raster wallpaper. A genuinely pure-CSS hill is a custom SVG-path build, not a copy-paste.

### Clouds — rendering (two tiers)

Cheap tier (start here): clusters of white `radial-gradient`s, or a `border-radius` blob softened with `filter: blur()`. Truly image-free and GPU-cheap, but reads as smooth / slightly cartoon puffs. Good enough to lock composition and doubles as the static fallback.

Photoreal tier (upgrade later): SVG `feTurbulence type="fractalNoise"` (not `turbulence`, which gives ripples) fed into `feDisplacementMap` to displace soft white shapes into genuine fractal cumulus. Layer two or three at different `baseFrequency`/`scale`; optionally add `feDiffuseLighting` + `feDistantLight` for sunlit tops and shadowed undersides. Best fidelity, at a real paint cost.

### Clouds — motion (the open design question)

What the clouds "do", cheap to showy:

- Horizontal drift — a `translateX` keyframe loop with a seamless whole-tile-width (or duplicated-strip) wrap so the restart is invisible. The canonical Bliss "clouds slide by". GPU-composited, effectively free.
- Parallax — two to four drift layers at different speeds, sizes, and opacity. Large depth payoff, still transform-only; the differing speeds also hide the loop seam.
- Breathing — subtle opacity (about 0.7 to 1.0) and/or a few-percent scale pulse, staggered per cloud. "Alive" without directional motion; opacity and transform both composite cheaply.
- Form and dissolve — per-cloud opacity fade-in on entry and fade-out on exit, so clouds gather as they arrive and thin out as they leave. Removes the hard edge pop and adds a sense that weather is happening.
- feTurbulence morph — animate `baseFrequency` so the vapour slowly roils and shape-shifts. The most alive-looking option, but animating a filter attribute repaints every frame on the CPU/filter pipeline (not GPU-composited) and every source warns it can hurt performance badly. Standard mitigation: keep the filter static and drift the filtered element with a cheap transform; reserve real morphing for a small, constrained area. Note also that animating `seed` jumps between unrelated noise fields (visible flicker) — use a looping `baseFrequency` value list, or the animated `feColorMatrix` hueRotate trick, for a smooth loop.

Decision: the motion is a JS simulation, not CSS keyframes. Seamlessness is explicitly not a goal — each mount is a unique, RNG-seeded scene. Clouds are entities that fade in as whole constructs (forming mid-sky or drifting in from the edge), drift with a gentle bob, and either dissolve in place or clip out at the borders with a grace margin. The catalogue above still informs the rendering-side choices, and the feTurbulence morph remains an optional later flourish.

## Performance constraints

- Animate only `transform` and `opacity` for the always-on motion; these are GPU-composited and do not repaint. Avoid animating `left`/`margin`/`background-position` (per-frame layout/paint).
- Treat SVG filter animation as expensive and opt-in: static filter drifted by transform is the default; animated `baseFrequency` only in a small region, measured before keeping.

This visual has no reduced-motion or accessibility handling, by design, and never will. It is a decorative motion visual — it only makes sense when a user actively chooses motion. Calmer or static alternatives for people who need them are provided elsewhere in the app and are out of scope here.

## Incremental build plan

Ordered milestones. Each one should look good and be committable on its own before moving on.

1. M0 — Baseline check. Confirm the visual mounts in the lab and the flat blue box renders. (Already true.)
2. M1 — Static sky. Replace the flat blue with the multi-stop linear-gradient plus the radial sun bloom. No motion. Compare against the reference.
3. M2 — Static hills. Add the SVG bezier hill as a layered element, then a second, more distant, bluer hill for aerial-perspective depth. Still static.
4. M3 — Static clouds, cheap tier. Hand-place radial-gradient / blurred-blob clouds to match the Bliss composition. This is also the static fallback.
5. M4 — Cloud simulation (replaces CSS drift, parallax, and the seamless loop). A requestAnimationFrame simulation drives clouds as entities: RNG-seeded so each mount is a unique scene; randomized depth sets size, speed, opacity, and height; each cloud fades in as a whole construct wherever it appears and fades out on death, or clips out at the border with a grace margin; density self-maintains by recycling. Parallax emerges from per-cloud depth, not discrete layers.
6. M5 — Organic motion. Replace the placeholder per-cloud sine bob with basic value noise (Perlin-ish) driving vertical drift and slight wind variation, for non-repeating movement.
7. M6 — Density and rhythm tuning. Tune spawn cadence, count, fade timings, and the mix of dissolve-in-place versus drift-off-edge until the scene feels right.
8. M7 — Photoreal upgrade (branch/optional). Swap the cheap blobs for feTurbulence + feDisplacementMap clouds, keeping drift on the element with a static filter.
9. M8 — Morph flourish (optional). Animate `baseFrequency` in a small area behind a toggle; measure paint cost and decide whether it stays.
10. M9 — Phase machine (done). The simulation ramps its cloud population between an empty sky and a full one, driven by the trigger functions rather than by CSS `[data-phase]`. See Progress.

## Progress

Static composition (M1–M3), the cloud simulation (M4), the feTurbulence rendering option, and a modes framework are implemented. `create_clouds_in_the_sky_enhanced(mode, seed?)` builds the sky (CSS background), a clouds container the simulation populates, the hills SVG, and the hidden turbulence filter.

- Sky (M1): multi-stop vertical linear-gradient with a soft radial horizon bloom, on the root element background.
- Hills (M2): inline SVG, two cubic-bezier paths (a hazier far ridge behind a brighter near hill) with vertical green gradients, stretched full-width via `preserveAspectRatio="none"`, painted in front of the clouds.
- Cloud rendering (M3): cheap tier — each cloud is a cluster of white circle puffs plus one blue-grey underside puff, softened by a parent `filter: blur()`, sized by a per-cloud scale. The silhouette comes from one of two generators chosen by the active mode: `symmetric` uses a fixed puff array (every cloud identical — the cartoon look), and `varied` generates a unique layout per cloud (a wide low shade puff, a central body, two shoulders, and one to three top bumps). The varied generator runs off a per-cloud shape RNG seeded from a single draw of the main RNG, so switching silhouette does not disturb the main stream — the same scene seed yields the same layout and motion across modes, and only the cloud shapes differ.
- Cloud simulation (M4): a `requestAnimationFrame` loop in the factory drives clouds as entities. A seeded RNG (mulberry32; the seed is stored on `element.dataset.sceneSeed`) makes every mount a unique scene. Each cloud gets a randomized depth that sets its size, drift speed, opacity, and height in the sky, plus a randomized lifespan, flip, and a placeholder sine bob. Clouds fade in as a whole construct — either forming mid-sky or drifting in from the right — hold, then fade out on death or clip out past the left border with a grace margin; density self-maintains by recycling. Parallax emerges from per-cloud depth, not discrete layers. The seamless loop, parallax layers, edge-fade mask, and CSS breathing from the earlier approach were all removed.

The simulation auto-starts on mount and is stopped and cleaned up by `stop()`. Motion is not yet gated by `[data-phase]`. Typecheck passes.

Modes framework: a `Cloud_mode` object holds everything for one look — the look fields (`id`, `label`, `silhouette`, `turbulence`, `goo`, `blend`) and every numeric knob (cloud count, size spread, life spread, birth scale, fade in/out, drift, bob, churn, blur, opacity — see the Glossary). `default_cloud_modes()` returns the array [cartoon, fluffy, turbulent, gooey], all sharing the same base motion values and differing in the look fields (gooey also starts with fewer, bigger clouds). `create_clouds_in_the_sky_enhanced(mode, seed?)` reads the mode live for both motion and rendering, applying the look attributes (blur, layer opacity, blend, turbulence, goo) to the cloud container each frame with change-detection, so mode edits take effect instantly without a re-mount. There is deliberately no global/per-mode split — one flat object shape is used everywhere, so adding or removing a knob is a single change, and a future convenience helper can copy one field across all modes.

Lab tooling: the controls sit in two bottom-corner panels — left holds Mode, Scene, Spread, and Envelope; right holds Motion and Look — with the lifecycle buttons top-left, so they stay clear of the sky. Each control carries a hover tooltip, and value readouts show real-world units (`%`, `px`, `px/s`, `s`); Cloud size and Drift store a factor internally but read out in pixels (via the visual's reference width and fastest-cloud speed). The lab owns the modes array and the current seed. A listbox picks the active mode; selecting one loads its values into every control and swaps the mode on the running scene live (`set_mode`), without a remount, so you A/B looks on the very same clouds. Numeric sliders, three checkboxes (Varied silhouette, Turbulence, Goo merge), and a Blend dropdown all write straight back into the active mode. Everything applies live: layer-wide looks (blur, opacity, blend, turbulence, goo) switch instantly with change-detection, and per-cloud traits (silhouette, size and lifespan draws) apply to newly-born clouds, so the sky morphs over a cloud-lifetime rather than resetting — the silhouette toggle works the same gradual way. Each slider's min/max is the authoritative authoring range: switching to a mode caps any out-of-range numeric value into the slider's range and writes the capped value back into the mode. Reset re-rolls the seed and re-mounts (the only intrusive control). Export prints the active mode as JSON, and `window.cloud_modes` exposes the array. The `G` key toggles the control panels for clean screenshots.

Cloud overlap uses a blend mode applied to `.clouds-scene__cloud` via a `--cloud-blend` custom property (set on the container, inherited by the clouds), scoped to cloud-on-cloud compositing by `isolation: isolate` on the container (so it does not change how clouds sit on the sky). Blend is a per-mode field, chosen live from the lab Blend dropdown. `normal` is plain additive alpha; because the cores are opaque (see option A), most modes are inert on the white, so blend mainly recolours the chromatic shade undersides.

Overlap brightening was solved structurally (option A), because blend modes could not touch it: the seam where two white cloud cores crossed is alpha accumulation, not colour (semi-transparent whites summing to a brighter, more opaque patch), and white is the fixed point of the separable blend modes so recolouring does nothing. Fix: cloud cores now render opaque — per-cloud opacity carries only the fade envelope (1 = fully present) — and the layer's translucency moved to a per-mode `layer_opacity` on the cloud container. CSS flattens the container first, so two overlapping opaque whites become a plain union (no seam) and the single container opacity applies uniformly. Depth is no longer carried by per-cloud alpha (that would reintroduce the seam); it comes from size, height, and speed.

Option B (the `gooey` mode): a `clouds-scene-goo` SVG filter — a blur followed by a steep alpha threshold via `feColorMatrix` — applied to the cloud container merges overlapping clouds into smooth metaball-style blobs. It is a per-mode `goo` boolean, applied via `data-goo` on the container, and re-rasterizes the whole moving cloud layer every frame (the per-frame filter cost we otherwise avoid), so it is opt-in per mode rather than a global default. Because the goo threshold hard-cuts edges, per-cloud blur is nearly inert under it (it only nudges blob size and merge bridging), so the gooey mode sets blur 0. It compounds with turbulence (very heavy, deliberately allowed because it is funny) and can pop faint clouds in/out as they cross the alpha threshold. The goo filter internals stay hardcoded for now.

Newly spawned clouds are positioned and given their opacity synchronously at spawn (and start at `opacity: 0`), so a cloud never paints one frame at its default top-left position before the simulation places it.

Each cloud's size follows a lifetime envelope: it arcs from its birth scale up to full base size at mid-life and back down over the rest of its life (a `sin` curve over age/lifespan), so clouds grow in and shrink out alongside the opacity fade. The starting size is the per-mode `birth_scale_percent` (100 = constant size). It is applied as a `scale()` in the per-frame transform, so it is GPU-composited with no layout cost.

Cloud shapes are gently dynamic: each puff runs a small, staggered CSS orbit (a four-point loop), with per-puff duration and phase drawn from the cloud's shape RNG and a shared amplitude from the per-mode `churn_pixels` (a `--cloud-churn` length on the container). Because the puffs are fused by blur (and goo), the churn reads as the whole silhouette breathing rather than individual circles moving; cartoon (no blur) shows it most, so its default churn is lower. It is pure CSS transform animation (GPU-composited); `churn_pixels: 0` is static.

### Turbulence + churn flip

The bi-stable silhouette-snap glitch (definition, root cause, fix, and the lab evidence behind it) is documented separately in `turbulence_churn_flipping_glitch.md`.

### Counter-drifting noise

The method for translating the noise field opposite to a cloud's drift, endlessly and seam-free (the noise-frame sandwich), plus the failure analysis of the raster-scroll attempts, is documented separately in `counter_drift_noise_frame.md`; the standalone proof is `counter_drift_noise_frame_lab.html`.

M7 prototype (feTurbulence): the visual injects a hidden SVG `<filter>` (feGaussianBlur → feTurbulence fractalNoise → feDisplacementMap) and toggles turbulence via `data-clouds` on the cloud container (`puffs` or `turbulence`). When a mode has `turbulence` on, the container carries `data-clouds="turbulence"` and the CSS swaps each `.clouds-scene__cloud`'s filter to `url(#clouds-scene-turbulence)`, which displaces the puff-blob into an irregular fractal edge; the simulation is untouched, so the static filter just rides along as the element drifts (the recommended cheap pattern). Known first-cut limits: a single shared filter and seed, so every cloud is displaced by the same noise pattern; and a fixed displacement scale, so smaller (far) clouds are displaced proportionally harder than large near ones. Blur has no effect while turbulence is on (its softening is baked into the filter).

The built-in modes are: cartoon (symmetric silhouette, no blur, no turbulence — crisp puff-circles, playful), fluffy (varied silhouette, blur up — soft cotton, calm/ambient), turbulent (varied silhouette, feTurbulence — irregular wispy edges, the most naturalistic and closest to real Bliss cumulus), and gooey (varied silhouette, goo merge — overlapping clouds fuse into silly metaball blobs). Each is independently tunable and exportable.

The simulation caps its per-frame time step, so when the frame rate drops the clouds simply move in slow motion; the motion can never jump or break, only slow — an acceptable, on-theme degradation for this visual.

Phase machine (M9): the visual starts as an empty blue sky (`idle`) and populates only on demand. `start()` begins `ramp_up`, where an effective target grows linearly from the count at the ramp's start up to the mode's cloud count over `start_ramp_seconds`; the existing spawn loop fills toward it, and because clouds now always spawn at age zero they fade in gradually. When the ramp completes the simulation auto-advances to `running`, the former steady state that spawns and recycles at full count. `finish()` begins `ramp_down`, where the effective target shrinks from the count at that moment down to zero over `finish_ramp_seconds`; the existing excess-cull shortens the lifespans of the surplus clouds, so progressively more of them are tagged to fade out as the target falls, giving a staggered clearing rather than a single synchronized fade. When the last cloud is gone the simulation auto-advances to `stopped`, an empty static sky. Only `ramp_up` and `running` ever spawn, so a cloud that expires mid-clearing is not replaced. The two ramp durations are fixed module constants, deliberately not per-mode knobs. The earlier pre-fill that seeded the sky with mid-life clouds at random ages was removed, since it is incompatible with a clean ramp from empty; its `"initial"` spawn placement is gone.

Interface cleanup done alongside M9: the shared `Active_thinking_visual` contract now separates trigger functions from internal states so no word means both. `run()` was removed — the `ramp_up → running` transition is internal and never called from outside — and `stop()` was renamed `dispose()`, teardown that is distinct from the `stopped` state. The overlay's `activate()` now calls only `start()` (it previously called `start()` then `run()` back-to-back as a placeholder). The other visuals (`clouds_in_the_sky`, `animated_typography`, `away`) fold their former `run()` work into `start()`, which is behaviour-preserving because the two were always called together in the same tick.

Next: tune each mode to taste in the lab and Export the values back into `default_cloud_modes()`; then remaining options include per-cloud turbulence seeds, M5 (value-noise organic bob), a "gooeyness" knob for the goo filter, and a convenience helper to copy a knob across all modes.

## References

Curated from the research pass; low-quality or unverifiable hits dropped.

Sky and hills:
- SVG path bezier basics — https://www.joshwcomeau.com/svg/interactive-guide-to-paths/
- SVG path reference — https://developer.mozilla.org/en-US/docs/Web/SVG/Tutorial/Paths
- Multiple backgrounds stacking order — https://ishadeed.com/article/css-multiple-backgrounds/
- clip-path polygon (confirms straight-edges-only) — https://developer.mozilla.org/en-US/docs/Web/CSS/basic-shape/polygon

Cloud rendering:
- Realistic clouds with SVG + CSS (feTurbulence + feDisplacementMap recipe) — https://css-tricks.com/drawing-realistic-clouds-with-svg-and-css/
- feTurbulence texture deep-dive (fractalNoise vs turbulence, octaves, lighting) — https://tympanus.net/codrops/2019/02/19/svg-filter-effects-creating-texture-with-feturbulence/
- feTurbulence attribute reference — https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Element/feTurbulence
- Cloud generator build (concrete parameters) — https://blog.logrocket.com/build-animated-cloud-generator-svg-css/

Cloud motion and performance:
- Pure-CSS drifting clouds walkthrough — https://thecodeplayer.com/walkthrough/pure-css3-animated-clouds-background
- Reference drift/parallax pen — https://codepen.io/Mark_Bowley/pen/LYZEBq
- SVG displacement + performance warnings — https://www.smashingmagazine.com/2021/09/deep-dive-wonderful-world-svg-displacement-filtering/
