# Cloud spawn/despawn — build plan

## Target behaviour

A cloud spawns only when fully off-screen to the right, keeps its birth size and opacity for its whole life, and is removed only once fully off-screen — past the left edge, or, after a viewport shrink, stranded past the right edge. No fade, no grow/shrink, no age-based removal. Applies to both worlds.

The per-Scene ramp (`Sim_phase`, the population-count ramp on Scene start/finish) is separate and untouched by this plan.

## clouds_in_the_sky.ts

- `place_cloud`: drop the `swell`/`size_factor` term and the `cloud_fade_alpha` opacity write; transform is translate + flip only. Delete `cloud_fade_alpha`.
- `Cloud`: drop `lifespan_seconds`, `envelope_lifespan_seconds`. Keep `age_seconds` — it drives the bob phase.
- `create_cloud`: drop the lifespan computation and its settings reads.
- `update`'s removal check: drop `expired`, keep `outside_left`/`outside_right`.
- Delete the ramp-down forced-lifespan-truncation loop.
- `update`'s spawn call: always edge placement — no phase or coin-flip branch.
- `Cloud_settings` and `shipped_cloud_modes`'s `motion` object: drop `birth_scale_percent`, `fade_in_seconds`, `fade_out_seconds`, `lifespan_min_seconds`, `lifespan_max_seconds`.
- Panel roster (`clouds_in_the_sky_controls.ts`): remove the `Lifespan`, `Birth scale`, `Fade in`, `Fade out` rows.

## fractal_clouds.ts

- `update`'s spawn call: drop the `phase === "ramp_up"` branch; always `spawn_cloud_entering()`.
- Nothing else changes.

## Open question — Respawn / reconcile_population

Both worlds' Respawn action and Author Mode's cloud-count reconciliation place clouds across the sky for instant tuning feedback. Pick one:

- Exempt them (recommended): the automatic path always follows the target behaviour above; these two dev-only actions keep across-sky placement. `spawn_cloud_across_sky` stays in `fractal_clouds.ts`; `clouds_in_the_sky.ts` gets an equivalent (replacing `spawn_cloud_mid_life`, whose age logic goes regardless).
- No exceptions: Respawn/reconcile also only spawn at the edge and refill gradually. `spawn_cloud_across_sky` (and its `clouds_in_the_sky` equivalent) is deleted from both worlds entirely.

## Out of scope

- Per-scene ramp machine (`Sim_phase`, ramp timing, population-count math) — both worlds.
- Meadow, frame loop, Author Mode entry/exit, panels machinery.
- `layer_opacity` — container-level look setting, unrelated.
- Thumbnail/emblem painter — confirmed to read none of the removed fields; paints offline from Settings, unaffected either way.
- The lab (`src/dev/lab/`, `clouds_in_the_sky_enhanced.ts`) — untouched; git history is the record if ever needed.

## Risks to verify after implementation

- Cold-start clustering: ramp-up's target rises to full over ~2s with no spawn rate limit, so most of a scene's clouds get created within the same couple of frames from the same edge position, fanning out later via drift-speed variance. No rate-limiting planned unless this looks wrong.
- Entry/exit margins: `clouds_in_the_sky` uses one `grace_pixels` (280px); `fractal_clouds` splits `enter_grace_pixels`/`exit_grace_pixels` (40px/500px) for its filter's reach. No numeric change planned; check visually since no fade cushions a tight margin anymore.
- Confirmed via repo-wide search: nothing outside the two world files, the lab, and the panel roster reads the fields being removed.

## Documentation impact — deferred to the write-up pass

- `cloud_worlds_consolidation.md`: the `envelope_lifespan_seconds` bullet, the "translate and fade opacity only" line, and the ramp-up across-sky rationale all need rewriting.
- `visuals_nomenclature.md`, "Complete Clouds": "spread across the sky" / "ages varied" — rewrite depends on the open question's resolution.
- `thinking_visuals.md`'s example `Stored_custom_style` JSON: drop the removed fields from the sample.

## Status

Drafted, awaiting sign-off, including the open question above.
