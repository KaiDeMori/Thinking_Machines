# Clouds in the sky (enhanced) — experimentation plan and findings

Goal: a pure-CSS/SVG recreation of the classic Windows XP "Bliss" wallpaper — rolling green hills under a blue sky — where the hills and sky are static and only the clouds move. No raster image of the scene; everything is drawn with gradients, shapes, and SVG filters. Reference image lives at `assets/raw/Bliss_(Windows_XP).png`.

We build slowly: get a good static composition first, then add motion one increment at a time, keeping a hand-composed static frame as the guaranteed fallback.

Design stance: visual pleasantry outranks historic accuracy. Getting the hills approximately right is enough to trigger recognition in anyone who knows the photo; for everyone else it should simply look nice. We match Bliss only as far as it serves a pleasant scene, and judge by eye as we go.

## Integration surface

This is not a throwaway sketch — the lab imports the real app asset, so experiments land directly in the shipped files.

- Lab page: `src/dev/lab/clouds_in_the_sky_enhanced.html` mounts the visual full-screen and gives Start / Run / Finish / Stop / Reset buttons.
- Lab driver: `src/dev/lab/clouds_in_the_sky_enhanced_lab.ts` calls the factory and wires the buttons to the lifecycle.
- Visual factory: `src/thinking_visuals/visuals/clouds_in_the_sky_enhanced.ts` — `create_clouds_in_the_sky_enhanced()` returns an `Active_thinking_visual`.
- Shared CSS: `src/styles/clouds_in_the_sky_enhanced.css` — currently just a flat blue box.

Lifecycle contract (`Active_thinking_visual`): `element`, `start()`, `run()`, `finish()`, `stop()`. The factory today sets `element.dataset.phase` to `drifting` on `start()` and `cleared` on `finish()`; `stop()` removes the element. So motion intensity can be driven from CSS `[data-phase]` selectors — a natural place to make the sky respond to the thinking lifecycle later (idle → drifting → cleared).

We build the sustained `run` state first — the settled, drifting Bliss sky — and treat it as the thing to get beautiful. The `start`, `finish`, and `stop` transitions (appearing, clearing, leaving) are fine-tuned afterwards, in M9.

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

Photoreal tier (upgrade later): SVG `feTurbulence type="fractalNoise"` (not `turbulence`, which gives ripples) fed into `feDisplacementMap` to warp soft white shapes into genuine fractal cumulus. Layer two or three at different `baseFrequency`/`scale`; optionally add `feDiffuseLighting` + `feDistantLight` for sunlit tops and shadowed undersides. Best fidelity, at a real paint cost.

### Clouds — motion (the open design question)

What the clouds "do", cheap to showy:

- Horizontal drift — a `translateX` keyframe loop with a seamless whole-tile-width (or duplicated-strip) wrap so the restart is invisible. The canonical Bliss "clouds slide by". GPU-composited, effectively free.
- Parallax — two to four drift layers at different speeds, sizes, and opacity. Large depth payoff, still transform-only; the differing speeds also hide the loop seam.
- Breathing — subtle opacity (about 0.7 to 1.0) and/or a few-percent scale pulse, staggered per cloud. "Alive" without directional motion; opacity and transform both composite cheaply.
- Form and dissolve — per-cloud opacity fade-in on entry and fade-out on exit, so clouds gather as they arrive and thin out as they leave. Removes the hard edge pop and adds a sense that weather is happening.
- feTurbulence morph — animate `baseFrequency` so the vapour slowly roils and shape-shifts. The most alive-looking option, but animating a filter attribute repaints every frame on the CPU/filter pipeline (not GPU-composited) and every source warns it can hurt performance badly. Standard mitigation: keep the filter static and drift the filtered element with a cheap transform; reserve real morphing for a small, constrained area. Note also that animating `seed` jumps between unrelated noise fields (visible flicker) — use a looping `baseFrequency` value list, or the animated `feColorMatrix` hueRotate trick, for a smooth loop.

Working target for a polished, calm-but-interesting sky: drift + parallax + gentle form/dissolve as the always-on cheap layer, with feTurbulence morph reserved as an optional, small-area flourish behind a toggle.

## Performance and accessibility constraints

- Animate only `transform` and `opacity` for the always-on motion; these are GPU-composited and do not repaint. Avoid animating `left`/`margin`/`background-position` (per-frame layout/paint).
- Treat SVG filter animation as expensive and opt-in: static filter drifted by transform is the default; animated `baseFrequency` only in a small region, measured before keeping.
- Wrap all motion in `@media (prefers-reduced-motion: no-preference)` so the static composition is the default for users who ask for reduced motion. The static frame must look finished on its own (no clouds parked at opacity 0).
- No `aria` attributes in this project (per project instruction); revisit accessibility semantics later if needed.

## Incremental build plan

Ordered milestones. Each one should look good and be committable on its own before moving on.

1. M0 — Baseline check. Confirm the visual mounts in the lab and the flat blue box renders. (Already true.)
2. M1 — Static sky. Replace the flat blue with the multi-stop linear-gradient plus the radial sun bloom. No motion. Compare against the reference.
3. M2 — Static hills. Add the SVG bezier hill as a layered element, then a second, more distant, bluer hill for aerial-perspective depth. Still static.
4. M3 — Static clouds, cheap tier. Hand-place radial-gradient / blurred-blob clouds to match the Bliss composition. This is also the static fallback.
5. M4 — Drift. Add the `translateX` loop with a seamless wrap to a single cloud layer.
6. M5 — Parallax. Split clouds into two to four layers at different speeds, sizes, and opacity.
7. M6 — Life. Add per-cloud form/dissolve, and optionally a subtle breathing pulse.
8. M7 — Photoreal upgrade (branch/optional). Swap the cheap blobs for feTurbulence + feDisplacementMap clouds, keeping drift on the element with a static filter.
9. M8 — Morph flourish (optional). Animate `baseFrequency` in a small area behind a toggle; measure paint cost and decide whether it stays.
10. M9 — Lifecycle and accessibility. Wire motion to `[data-phase]` (idle → drifting → cleared), and finish the `prefers-reduced-motion` fallback.

## Progress

M0–M6 implemented. `create_clouds_in_the_sky_enhanced()` now builds a DOM subtree (a clouds container with a far and a near cloud layer, each a duplicated-group track, plus the hills SVG), and the shared stylesheet paints the whole scene.

- Sky (M1): multi-stop vertical linear-gradient with a soft radial horizon bloom, on the root element background.
- Hills (M2): inline SVG, two cubic-bezier paths (a hazier far ridge behind a brighter near hill) with vertical green gradients, stretched full-width via `preserveAspectRatio="none"`, painted in front of the clouds.
- Clouds (M3): cheap tier — each cloud is a cluster of white circle puffs plus one blue-grey underside puff, softened by a parent `filter: blur()`; three clouds per layer, varied by scale and horizontal flip.
- Drift (M4): each layer's track is 200% wide holding two identical cloud groups, translated `-50%` on a linear infinite loop so the wrap is seamless.
- Parallax (M5): far and near layers run the same drift at different durations and opacities for depth.
- Life (M6): a horizontal mask on the cloud container fades clouds in and out at the screen edges (position-based, so the seamless loop is preserved), and each cloud runs a slow, staggered opacity breathing pulse. Duplicated clouds share the same breathing phase, so the two groups stay pixel-identical and the wrap remains seamless.

Motion is currently always-on and not yet gated by `[data-phase]`. The `prefers-reduced-motion` fallback is deferred to M9: an early version that froze the track was removed because the development machine has reduced-motion enabled, which silently froze the whole lab. When M9 re-adds the fallback it must ship with a lab override so the developer can still preview motion despite the OS setting. Typecheck passes.

Next: eyeball the composition in the lab against the reference and tune colours/positions, then M6 (per-cloud form/dissolve and optional breathing), then the M7 feTurbulence upgrade.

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
- prefers-reduced-motion — https://developer.mozilla.org/en-US/docs/Web/CSS/@media/prefers-reduced-motion
