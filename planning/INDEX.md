# Planning — the map

This folder is the planning source of truth for *Thinking Machines* (the "Otis" app). Each doc covers one aspect and stands on its own; **this file is the only index** — the docs do not link to each other, so start here and follow the links you need.

The code is the ground truth. Anything stated as fact in these docs is based on the actual code; where a doc and the code disagree, the code wins. Read `roadmap_and_milestones.md` first for what is built versus planned.

## At the root

- [roadmap_and_milestones.md](roadmap_and_milestones.md) — what is built, what is next, and the only place `[OPEN]` items live.

## experience/ — the user-facing journey

- [experience/application_flow.md](experience/application_flow.md) — the whole journey, the pages and navigation, and the flow diagrams.
- [experience/interaction_loop.md](experience/interaction_loop.md) — the four questions, the human-initiates rule, and the escape hatches.
- [experience/thinking_time.md](experience/thinking_time.md) — the deferred reveal and the three thinking visuals.
- [experience/thinking_visuals.md](experience/thinking_visuals.md) — the visual worlds, the shelf of styles, custom styles, watch time, and the earned clouds topic (all built).
- [experience/cloud_worlds_consolidation.md](experience/cloud_worlds_consolidation.md) — the shared architecture behind the cloud worlds: the meadow, the frame loop, the panels, the CSS shadow boundary, and the two fractal engines (SVG and WebGL).
- [experience/custom_styles_plan.md](experience/custom_styles_plan.md) — the user-saved custom styles: the wrapper, the store and cache, the emblem, the dialog, and the controller.
- [experience/visuals_nomenclature.md](experience/visuals_nomenclature.md) — the quick-reference card for the driver/author terminology (Scene Time, Complete Scene, author mode).

## otis/ — how Otis is assembled

- [otis/prompt_composition.md](otis/prompt_composition.md) — the prose layers, the assembler, the intents, the tool bundles, and the side-calls.
- [otis/notebook.md](otis/notebook.md) — the notebook pages and the person information, with their tools and stores.
- [otis/realms/realms.md](otis/realms/realms.md) — the `read_realm` seam and the realm roster.
- [otis/activities/ruse_generator_implementation_plan.md](otis/activities/ruse_generator_implementation_plan.md) — the ruse_generator (M6): the design of record, the architecture-check outcomes, and the ordered implementation steps.
- [otis/transparency_rollout_plan.md](otis/transparency_rollout_plan.md) — the transparency rollout (M7): shared response classification, transparent error states on the main turn, the `<shown_in_chat>` visibility convention, side-call refusal surfacing.
- [otis/resolve_and_assemble.md](otis/resolve_and_assemble.md) — the resolve/assemble pattern: how a tool unfolds deterministic signals into typed state, then renders per-state directives to the receiver.
- [otis/string_templating.md](otis/string_templating.md) — the `{{name}}` templating mechanism for authored markdown: flat, total, checked at build.

## onboarding/

- [onboarding/onboarding.md](onboarding/onboarding.md) — the new-user steps: language → appearance → name → visual → welcome.
- [onboarding/meet_otis.md](onboarding/meet_otis.md) — the meeting and the seeding of the person read.

## soundscapes/ — M5

- [soundscapes/Soundscapes.md](soundscapes/Soundscapes.md) — the soundscapes design: audio + environment, the topic (write) and the visual (read).

## platform/ — the technical substrate

- [platform/technology.md](platform/technology.md) — the build stack, the static-client constraint, markdown, theming, fonts, testing, and naming.
- [platform/model_providers.md](platform/model_providers.md) — the Anthropic seam, the models, the native tools, and document intake.
- [platform/data_and_storage.md](platform/data_and_storage.md) — the stores, the localStorage/IndexedDB split, users, and backup/restore.
- [platform/internationalisation.md](platform/internationalisation.md) — the i18n architecture.

## misc/ — parking lots

- [misc/M3_TBD.md](misc/M3_TBD.md) — deferred M3 polish.
- [misc/future_ideas.md](misc/future_ideas.md) — parked features and new realm ideas.
- [misc/soundscape_ideas.md](misc/soundscape_ideas.md) — the collecting ground for the M5 seed list.
- [misc/Side-Quests.md](misc/Side-Quests.md) — loose notes.

## Conventions

- Plain, precise engineering English throughout. Persona prose (the voice-y, first-person register) lives only under `otis/` — the files that become Otis's actual prompt. When a planning doc must reference persona text, it quotes it as data, never adopts it as terminology.
- Naming follows the project standard: `loose_snake_case` for files and most identifiers, `Loose_snake_head_case` for classes; standard abbreviations (`DB`, `SQL`, `JSON`, `UI`, `API`) stay normally cased; prefer full English words. (`INDEX.md` is a convention filename, exempt like `README`.)
- No line numbers in any plan — refer to sections, functions, or concepts by name.
