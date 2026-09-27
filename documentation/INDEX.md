# Documentation — the map

This folder is the documentation source of truth for the Otis app. Each doc covers one aspect and stands on its own; **this file is the only index** — the docs do not link to each other, so start here and open what you need.

The code is the ground truth. Anything stated as fact in these docs is based on the actual code; where a doc and the code disagree, the code wins. This folder describes what is built. What is planned lives in the current milestone file, which `Status.md` (repo root) names, together with the milestone's `[OPEN]` items.

Files under this folder that this index does not list are handed to a session by the user when the task needs them.

## experience/ — the person's journey

- `experience/application_flow.md` — the whole journey, the pages and navigation, and the flow diagrams.
- `experience/interaction_loop.md` — the intent buttons, the human-initiates rule, and the escape hatches.
- `experience/thinking_time.md` — the deferred reveal and the three thinking visuals.
- `experience/thinking_visuals.md` — the visual worlds, the shelf of styles and its hotkeys, custom styles, watch time, and the earned clouds intent (all built).
- `experience/cloud_worlds_consolidation.md` — the shared architecture behind the cloud worlds: the meadow, the frame loop, the panels, the CSS shadow boundary, and the two fractal engines (SVG and WebGL).
- `experience/custom_styles_plan.md` — the custom styles the person saves: the wrapper, the store and cache, the emblem, the dialog, and the controller.
- `experience/conversation_history.md` — the conversation history: the vocabulary, the principles, the shelf's categories and unsorted region, the delete control, the sort dialog and its proposal call, Otis's read tools with their caps and frame line, and the earned "What have we talked about?" intent with its write tools.
- `experience/visuals_nomenclature.md` — the quick-reference card for the driver/author terminology (Scene Time, Complete Scene, author mode).

## otis/ — how Otis is assembled

- `otis/prompt_composition.md` — the prose layers, the assembler, the intents, the tool bundles, and the side-calls.
- `otis/notebook.md` — the notebook pages and the person information, with their tools and stores.
- `otis/realms/realms.md` — the `read_realm` seam and the realm roster.
- `otis/ruse_generator.md` — the ruse_generator activity: the flow, the six resolved states, and the two renderings.
- `otis/resolve_and_assemble.md` — the resolve/assemble pattern: how a tool unfolds deterministic signals into typed state, then renders per-state directives to the receiver.
- `otis/string_templating.md` — the `{{name}}` templating mechanism for authored markdown: flat, total, checked at build.

## onboarding/

- `onboarding/onboarding.md` — the steps (language → appearance → visual → welcome → meet Otis), the onboarding completion flag, and the resume.
- `onboarding/meet_otis.md` — the meeting and the seeding of the person read.

## soundscapes/

- `soundscapes/Soundscapes.md` — the soundscapes design: audio + environment, the intent (write) and the visual (read).

## platform/ — the technical substrate

- `platform/technology.md` — the build stack, the static-client constraint, the target platform, markdown, theming, fonts, testing, and naming.
- `platform/model_providers.md` — the Anthropic seam, the models, caching, the native tools, and document intake.
- `platform/data_and_storage.md` — the stores, the localStorage/IndexedDB split, the schema versions and what a breaking change obliges, the storage seam and what happens when stored data cannot be read, the unsent prompts and the atomic conversation and meeting turns, and backup/restore.
- `platform/internationalisation.md` — the i18n architecture.

## Conventions

- Terms follow `Terminology.md`: one word for one thing, used with exactly the meaning defined there.
- Plain, precise engineering English throughout. Persona prose (the voice-y, first-person register) lives only under `otis/` — the files that become Otis's actual prompt. When a doc here must reference persona text, it quotes it as data, never adopts it as terminology.
- Present tense, current state only. Words that anchor a sentence to the moment it was written — "still", "now", "stays", "remains", "already" — go stale silently, because a later reader cannot see what they contrasted against, while a plain statement of what is true either holds or is visibly wrong. A problem the project actually hit, such as a framework bug or a resource limit, is the exception and is described properly as the condition it is.
- Naming follows the project standard: `loose_snake_case` for files and most identifiers, `Loose_snake_head_case` for classes; standard abbreviations (`DB`, `SQL`, `JSON`, `UI`, `API`) stay normally cased; prefer full English words. (`INDEX.md` is a convention filename, exempt like `README`.)
- No line numbers in any plan — refer to sections, functions, or concepts by name.
