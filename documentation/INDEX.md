1305 3844
# Documentation — the map

This folder is the documentation source of truth for the Otis app. Each document covers one subject and stands on its own.

The code is the ground truth. Anything stated as fact in these documents is based on the actual code; where a document and the code disagree, the code wins. This folder describes what is built. What is planned lives in the current milestone file, which `Status.md` names.

Files under this folder that this map does not list are handed to a session by the user when the task needs them.

## `documentation/experience/` — the person's journey

- `documentation/experience/application_flow.md` — the journey, the pages, the fixed actions, the conversation page.
- `documentation/experience/interaction_loop.md` — the intents, and how Otis thinks with the person.
- `documentation/experience/thinking_time.md` — the deferred reveal, the waiting states, the thinking visuals' life cycle.
- `documentation/experience/thinking_visuals.md` — the worlds, the visual shelf, the panels, the custom styles.
- `documentation/experience/cloud_worlds.md` — the shared architecture of the cloud worlds and the custom styles' records.
- `documentation/experience/conversation_history.md` — the taxonomy, the library, shelving, Otis's history tools.

## `documentation/otis/` — how Otis is assembled

- `documentation/otis/prompt_composition.md` — how a turn is assembled: prose layers, messages, tool bundles, side-calls.
- `documentation/otis/notebook.md` — the notebook and the person information.
- `documentation/otis/realms/realms.md` — the realms and the `read_realm` tool.
- `documentation/otis/ruse_generator.md` — the ruse_generator activity.
- `documentation/otis/resolve_and_assemble.md` — the resolve and assemble pattern.
- `documentation/otis/string_templating.md` — the `{{name}}` templating of authored markdown.

## `documentation/onboarding/`

- `documentation/onboarding/onboarding.md` — the steps, the completion flag, resume.
- `documentation/onboarding/meet_otis.md` — the meeting.

## `documentation/soundscapes/`

- `documentation/soundscapes/Soundscapes.md` — the soundscape intent, the suggestion side-call, and the repertoire; the soundscape world is parked.

## `documentation/platform/` — the technical substrate

- `documentation/platform/technology.md` — the technical ground: static client, build, diagnostics log, markdown rendering, console helpers, testing.
- `documentation/platform/model_providers.md` — the Anthropic seam: models, thinking, caching, native tools, the API key.
- `documentation/platform/data_and_storage.md` — the storage seam and unreadable stored values.
- `documentation/platform/data_vaulting_map.md` — the vault map: which stored values are vaulted, which are not, and the rules.
- `documentation/platform/internationalisation.md` — the interface languages.

## Conventions

- Terms follow `documentation/Terminology.md`: one word for one thing, used with exactly the meaning defined there.
- Plain, precise engineering English throughout. Persona prose (the voice-y, first-person register) lives only under `otis/` — the files that become Otis's actual prompt. When a document here must reference persona text, it quotes it as data, never adopts it as terminology.
- Present tense, current state only. Words that anchor a sentence to the moment it was written — "still", "now", "stays", "remains", "already" — go stale silently, because a later reader cannot see what they contrasted against, while a plain statement of what is true either holds or is visibly wrong. A problem the project actually hit, such as a framework bug or a resource limit, is the exception and is described properly as the condition it is.
- Filesystem paths are relative to the repo root, in backticks: `documentation/otis/prompt_composition.md`, `otis/intents/`.
- No line numbers in any plan — refer to sections, functions, or concepts by name.
