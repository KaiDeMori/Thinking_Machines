# Cloud spawn/despawn — build plan

## The rule

Two invariants, both worlds:

1. A cloud disappears only when fully off-screen.
2. A cloud appears only off-screen.

A cloud spawns off-screen right, holds its birth size and opacity for life, and is removed once fully off-screen left (or stranded right after a viewport shrink). Drift is the only motion that carries a cloud on- and off-screen.

## Pristine cloudless sky at start and end

Each scene begins and ends as an empty sky. Start: `start()` runs, the overlay unhides, the sky fills from the right by drift. End: `finish()` runs, spawning stops, the standing clouds drift off left until the sky is empty again.

## clouds_in_the_sky.ts

- `place_cloud`: transform is translate + flip only. Remove the `swell`/`size_factor` term and the opacity write; delete `cloud_fade_alpha`.
- `build_cloud_element`: build clouds at full opacity.
- `Cloud`: remove `lifespan_seconds` and `envelope_lifespan_seconds`; keep `age_seconds` for the bob phase.
- `create_cloud`: remove the lifespan computation and its settings reads.
- `update` removal check: keep `outside_left`/`outside_right`, remove `expired`.
- `update` spawn call: always spawn at the edge.
- Remove the ramp-down forced-lifespan-truncation loop (it removes visible clouds; invariant 1).
- Keep an across-sky spawner for the author paths (from `spawn_cloud("anywhere")`); drop `spawn_cloud_mid_life`'s age logic.
- `Cloud_settings` and `shipped_cloud_modes`'s `motion`: remove `birth_scale_percent`, `fade_in_seconds`, `fade_out_seconds`, `lifespan_min_seconds`, `lifespan_max_seconds`.
- `clouds_in_the_sky_controls.ts`: remove the `Lifespan`, `Birth scale`, `Fade in`, `Fade out` rows.

## fractal_clouds.ts

- `update` spawn call: always `spawn_cloud_entering()`.
- Keep `spawn_cloud_across_sky` for the author paths.

## Respawn / reconcile_population

Author-mode commands; keep across-sky placement for instant tuning feedback. `spawn_cloud_across_sky` (`fractal_clouds`) and the across-sky spawner (`clouds_in_the_sky`) serve these.

## Clumping — random birth-x spread

Spawn every cloud at `center_x = view_width + half_width + random_between(rng, min_offset, max_offset)` instead of a fixed line. `min_offset` sits at the off-screen boundary (see margin), and the band `max_offset - min_offset` is the only knob — wider band, rarer clumps. Applies to every spawn (ramp-up and post-exit respawn), both worlds. Even spread is the default; two clouds occasionally entering close together still happens.

## Margin — computed effect reach

Each world computes an off-screen reach `R` from live settings: the horizontal distance a cloud's paint spreads past its geometric box. Spawn boundary `view_width + half_width + R`; remove boundary `-(half_width + R)`; entry and exit symmetric. Replaces `grace_pixels` (`clouds_in_the_sky`) and `enter_grace_pixels`/`exit_grace_pixels` (`fractal_clouds`).

`R` from the active effects:

- `clouds_in_the_sky`: blur reach (`blur_pixels` scaled for the gaussian tail) + (turbulence ? `displacement/2` = 21 : 0) + (goo ? goo-blur reach : 0) + churn.
- `fractal_clouds`: `displacement_scale / 2` + fixed blur reach.

`feDisplacementMap` reach is `scale/2` (channel is ±0.5), so `fractal_clouds`'s default scale 200 gives `R` ≈ 100 px. Compute `R` per step from current settings (a few adds). `min_offset` for the clumping band is the spawn boundary above.

## Edit surface

The removed fields are read only by `clouds_in_the_sky.ts`, `fractal_clouds.ts`, their two control rosters, and the enhanced-clouds lab (untouched). Docs to rewrite after the code lands: `cloud_worlds_consolidation.md`, `visuals_nomenclature.md`, and the `Stored_custom_style` sample in `thinking_visuals.md`.
