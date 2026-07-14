# Cloud spawn/despawn — build plan

Plan for retiring the per-cloud fade-in/fade-out and grow/shrink envelope in `clouds_in_the_sky`, replacing it with the steady-appearance model `fractal_clouds` already ships: a cloud keeps the size and opacity it was born with for its entire crossing, entering just beyond the right edge and leaving once fully past the left edge. Ground truth for the target behaviour is the existing `fractal_clouds.ts` — this is a port of a proven pattern, not a new design. Design source for the current behaviour: `cloud_worlds_consolidation.md` (The `clouds_in_the_sky` world, The `fractal_clouds` world); the code is ground truth where they disagree.

## The two state machines

Both cloud worlds carry two independent state machines; this plan touches only the second one.

The per-Scene ramp (`Sim_phase`: `idle → ramp_up → running → ramp_down → stopped`) governs how many clouds should exist right now — it ramps the target population count over `start_ramp_seconds`/`finish_ramp_seconds` on Scene start/finish and gates whether spawning is allowed at all. Identical in both worlds today; this plan leaves it untouched.

The per-cloud spawn/despawn behaviour governs what a single cloud looks like and does between the moment it is spawned and the moment it is removed. This is the machine that differs between the two worlds today, and the one this plan brings `clouds_in_the_sky` in line with `fractal_clouds`.

## Target behaviour

A cloud is created at full size and full opacity (whatever its settings determine) and never changes either for as long as it exists. It always spawns just beyond the right edge, except during the Scene's ramp-up (and Respawn / population reconciliation), when clouds are scattered at random positions across the current viewport so the sky doesn't read as empty for the first couple of minutes at typical drift speeds — a placement choice, not a fade. A cloud is removed only once its whole footprint has drifted fully past the left edge (or, after a viewport shrink, fully past the right spawn line) — never from age. This is exactly `fractal_clouds.ts`'s current model.

## Changes

Simulation (`src/thinking_visuals/visuals/clouds_in_the_sky.ts`):

- `place_cloud` drops the `swell`/`size_factor` scale term and the `cloud_fade_alpha` opacity write; it only ever sets `transform: translate(...) scaleX(flip)`, mirroring `fractal_clouds.ts`'s `place_cloud`. `cloud_fade_alpha` is deleted.
- The `Cloud` interface drops `lifespan_seconds` and `envelope_lifespan_seconds`. `age_seconds` stays — it still drives the bob oscillation's phase and is not a fade artefact.
- `create_cloud` drops the `lifespan_seconds` computation and the settings reads for `lifespan_min_seconds`/`lifespan_max_seconds`.
- The removal check in `update` drops the `expired` branch; a cloud leaves only via `outside_left`/`outside_right`, matching `fractal_clouds.ts`.
- The forced-lifespan-truncation loop that shortens excess clouds' lives during ramp-down is deleted; ramp-down already stops spawning (`may_spawn` false) and lets the excess clouds drift out on their own, exactly as `fractal_clouds.ts`'s ramp-down does with no equivalent step.
- The spawn call in `update` currently splits 50/50 between `"anywhere"` and `"edge"` placement even while `running` — a second, independent bug relative to the target behaviour, since it lets replacement clouds appear in mid-sky at full opacity outside of ramp-up. It is replaced with `fractal_clouds.ts`'s phase-gated rule: across-the-sky placement only during `ramp_up`, edge-only once `running`.
- `spawn_cloud`'s `Spawn_placement` parameter (`"edge" | "anywhere"`) is replaced by two named functions matching `fractal_clouds.ts`: `spawn_cloud_entering` (edge) and `spawn_cloud_across_sky` (random x). `spawn_cloud_mid_life` — whose whole purpose was picking an age partway through the fade cycle so a respawned cloud reads as already visible — is deleted; its call sites (`respawn_now`, `reconcile_population`) call `spawn_cloud_across_sky` instead, same as `fractal_clouds.ts`.

Settings and types (same file):

- `Cloud_settings` drops `birth_scale_percent`, `fade_in_seconds`, `fade_out_seconds`, `lifespan_min_seconds`, `lifespan_max_seconds`.
- `shipped_cloud_modes`'s shared `motion` object drops the same five fields.

Panel roster (`src/thinking_visuals/panels/clouds_in_the_sky_controls.ts`):

- The corresponding control rows (`Lifespan` dual-range, `Birth scale`, `Fade in`, `Fade out`) are removed from the Clouds panel roster.

## Out of scope

- `fractal_clouds.ts` — already matches the target model; no changes.
- The per-scene ramp machine (`Sim_phase`, `begin_ramp_up`/`begin_ramp_down`, `start_ramp_seconds`/`finish_ramp_seconds`) in both worlds.
- The meadow, the frame loop, Author Mode, and the panels machinery — untouched; `clouds_in_the_sky`'s settings object stays flat, and the meadow reads only its own fields.
- `layer_opacity` — the container-level overall sky-layer transparency setting is a distinct, deliberate look control, unrelated to the per-cloud age fade being removed.
- The thumbnail/emblem painter (`thumbnail/clouds_in_the_sky_thumbnail.ts`, `thumbnail_params.ts`) — confirmed to read none of the fields being removed; motion-only fields including fade and lifespan were already excluded there by design.
- The lab (`src/dev/lab/`, `clouds_in_the_sky_enhanced.ts`) — stays untouched, per the consolidation doc's own rule that the lab is never edited in passing. Between the lab and git history, the removed model remains fully recoverable if ever needed again; nothing is preserved in the shipped world itself.

## Risks to verify after implementation

- Entry/exit margins: `clouds_in_the_sky` uses one `grace_pixels` (280px) for both the spawn offset and the removal threshold; `fractal_clouds` uses separate, smaller/larger values (`enter_grace_pixels` 40px, `exit_grace_pixels` 500px) because its noise-displacement filter can visibly extend a cloud well past its own bounding box. `clouds_in_the_sky`'s filters (turbulence displacement scale 42, goo blur, the `blur_pixels` setting up to 24px) reach far less than that, so 280px is likely already generous — no numeric change is planned, but worth a visual check once fade no longer masks the edges.
- No module outside this file, the lab, and the panel roster reads `lifespan_seconds`, `envelope_lifespan_seconds`, or the fields being removed — confirmed by a repo-wide search before writing this plan.

## Decisions locked

- Delete outright; nothing is kept dormant or feature-flagged in the shipped world. The lab plus git history are the record if this is ever revisited.
- The spawn-placement fix (phase-gated instead of 50/50) ships together with the fade/envelope removal — it is part of the same "clouds only ever appear at the edge outside of ramp-up" behaviour, not a separate change.
- Function naming follows `fractal_clouds.ts` exactly (`spawn_cloud_entering`, `spawn_cloud_across_sky`) so the two sibling engines stay easy to compare.

## Open questions

None — flag at sign-off if any decision above should go the other way.

## Documentation impact — deferred to the write-up pass

Not touched by this plan or its implementation; listed here so the later pass doesn't have to rediscover them.

- `cloud_worlds_consolidation.md`, "The `clouds_in_the_sky` world": the bullet on `envelope_lifespan_seconds` and the forced-fade-out-during-ramp-down deviation becomes obsolete and should be removed or replaced with a note that the world now matches `fractal_clouds`'s model.
- `cloud_worlds_consolidation.md`, "The `fractal_clouds` world": the line "per-frame placement is translate and fade opacity only" is already wrong today (confirmed against the code) and should read as translate-only, with no fade mention.
- `visuals_nomenclature.md`, "Complete Clouds": the "ages varied" phrasing was motivated by staggering the fade cycle; worth rereading once fade is gone, since ages will still vary from continuous spawning but no longer for that reason.
- `thinking_visuals.md`'s example `Stored_custom_style` JSON (Custom styles section): drop the same fade/birth/lifespan fields from the illustrative `settings` block.

## Status

Drafted, awaiting sign-off. Implementation (the Changes section) starts once approved; the documentation pass follows implementation, per the agreed three-step process.
