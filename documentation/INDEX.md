# Documentation — the map

This folder is the documentation source of truth for the Otis app. Each doc covers one aspect and stands on its own.

The code is the ground truth. Anything stated as fact in these docs is based on the actual code; where a doc and the code disagree, the code wins. This folder describes what is built. What is planned lives in the current milestone file, which `Status.md` names, together with the milestone's `[OPEN]` items.

Files under this folder that this index does not list are handed to a session by the user when the task needs them.

## `documentation/experience/` — the person's journey

- `documentation/experience/application_flow.md` — the whole journey through the pages.
- `documentation/experience/interaction_loop.md` — the flow of a conversation.
- `documentation/experience/thinking_time.md` — the deferred reveal.
- `documentation/experience/thinking_visuals.md` — the visual worlds.
- `documentation/experience/cloud_worlds_consolidation.md` — the shared architecture behind the cloud worlds.
- `documentation/experience/custom_styles_plan.md` — the custom styles the person saves.
- `documentation/experience/conversation_history.md` — the conversation history.
- `documentation/experience/visuals_nomenclature.md` — the driver/author terminology of the visuals.

## `documentation/otis/` — how Otis is assembled

- `documentation/otis/prompt_composition.md` — the composition of every model call.
- `documentation/otis/notebook.md` — the notebook pages and the person information.
- `documentation/otis/realms/realms.md` — the realms.
- `documentation/otis/ruse_generator.md` — the ruse_generator activity.
- `documentation/otis/resolve_and_assemble.md` — the resolve/assemble pattern.
- `documentation/otis/string_templating.md` — the `{{name}}` templating of authored markdown.

## `documentation/onboarding/`

- `documentation/onboarding/onboarding.md` — the onboarding steps.
- `documentation/onboarding/meet_otis.md` — the meeting with Otis.

## `documentation/soundscapes/`

- `documentation/soundscapes/Soundscapes.md` — the soundscapes.

## `documentation/platform/` — the technical substrate

- `documentation/platform/technology.md` — the technology the app is built on.
- `documentation/platform/model_providers.md` — the Anthropic seam.
- `documentation/platform/data_and_storage.md` — the stored data.
- `documentation/platform/internationalisation.md` — the i18n architecture.

## Conventions

- Terms follow `documentation/Terminology.md`: one word for one thing, used with exactly the meaning defined there.
- Plain, precise engineering English throughout. Persona prose (the voice-y, first-person register) lives only under `otis/` — the files that become Otis's actual prompt. When a doc here must reference persona text, it quotes it as data, never adopts it as terminology.
- Present tense, current state only. Words that anchor a sentence to the moment it was written — "still", "now", "stays", "remains", "already" — go stale silently, because a later reader cannot see what they contrasted against, while a plain statement of what is true either holds or is visibly wrong. A problem the project actually hit, such as a framework bug or a resource limit, is the exception and is described properly as the condition it is.
- Filesystem paths are relative to the repo root, in backticks: `documentation/otis/prompt_composition.md`, `otis/intents/`.
- No line numbers in any plan — refer to sections, functions, or concepts by name.
