# Documentation — the map

This folder is the documentation source of truth for the Otis app. Each doc covers one aspect and stands on its own.

The code is the ground truth. Anything stated as fact in these docs is based on the actual code; where a doc and the code disagree, the code wins. This folder describes what is built. What is planned lives in the current milestone file, which `Status.md` names, together with the milestone's `[OPEN]` items.

Files under this folder that this index does not list are handed to a session by the user when the task needs them.

## `documentation/experience/` — the person's journey

- `documentation/experience/application_flow.md`
  - whole journey
  - pages and navigation
  - flow diagrams
- `documentation/experience/interaction_loop.md`
  - intent buttons
  - human-initiates rule
  - thinking with the person
    - Socratic method
    - escape hatches
- `documentation/experience/thinking_time.md`
  - deferred reveal
  - thinking visuals
- `documentation/experience/thinking_visuals.md`
  - visual worlds
  - shelf of styles and its hotkeys
  - custom styles
  - watch time
  - earned clouds intent
- `documentation/experience/cloud_worlds_consolidation.md` — shared architecture behind the cloud worlds
  - meadow
  - frame loop
  - panels
  - CSS shadow boundary
  - fractal engines (SVG and WebGL)
- `documentation/experience/custom_styles_plan.md` — custom styles the person saves
  - wrapper
  - store and cache
  - emblem
  - dialog
  - controller
- `documentation/experience/conversation_history.md` — conversation history
  - vocabulary
  - principles
  - shelf's categories and unsorted region
  - delete control
  - sort dialog and its proposal call
  - Otis's read tools with their caps and frame line
  - earned "What have we talked about?" intent with its write tools
- `documentation/experience/visuals_nomenclature.md` — quick-reference card for the driver/author terminology
  - Scene Time
  - Complete Scene
  - author mode

## `documentation/otis/` — how Otis is assembled

- `documentation/otis/prompt_composition.md`
  - prose layers
  - assembler
  - intents
  - tool bundles
  - side-calls
- `documentation/otis/notebook.md`
  - notebook pages
  - person information
  - tools and stores
- `documentation/otis/realms/realms.md`
  - `read_realm` seam
  - realm roster
- `documentation/otis/ruse_generator.md` — ruse_generator activity
  - flow
  - resolved states
  - renderings
- `documentation/otis/resolve_and_assemble.md` — resolve/assemble pattern
  - resolve: signals → typed state
  - assemble: per-state directives → receiver
- `documentation/otis/string_templating.md` — `{{name}}` templating mechanism for authored markdown
  - flat
  - total
  - checked at build

## `documentation/onboarding/`

- `documentation/onboarding/onboarding.md`
  - steps (language → appearance → visual → welcome → meet Otis)
  - onboarding completion flag
  - resume
- `documentation/onboarding/meet_otis.md`
  - meeting
  - seeding of the person read

## `documentation/soundscapes/`

- `documentation/soundscapes/Soundscapes.md` — soundscapes design
  - audio + environment
  - intent (write)
  - visual (read)

## `documentation/platform/` — the technical substrate

- `documentation/platform/technology.md`
  - build stack
  - static-client constraint
  - target platform
  - markdown
  - theming
  - fonts
  - testing
  - naming
- `documentation/platform/model_providers.md`
  - Anthropic seam
  - models
  - caching
  - native tools
  - document intake
- `documentation/platform/data_and_storage.md`
  - stores
  - localStorage/IndexedDB split
  - schema versions and what a breaking change obliges
  - storage seam and what happens when stored data cannot be read
  - unsent prompts and atomic conversation and meeting turns
  - backup/restore
- `documentation/platform/internationalisation.md` — i18n architecture

## Conventions

- Terms follow `documentation/Terminology.md`: one word for one thing, used with exactly the meaning defined there.
- Plain, precise engineering English throughout. Persona prose (the voice-y, first-person register) lives only under `otis/` — the files that become Otis's actual prompt. When a doc here must reference persona text, it quotes it as data, never adopts it as terminology.
- Present tense, current state only. Words that anchor a sentence to the moment it was written — "still", "now", "stays", "remains", "already" — go stale silently, because a later reader cannot see what they contrasted against, while a plain statement of what is true either holds or is visibly wrong. A problem the project actually hit, such as a framework bug or a resource limit, is the exception and is described properly as the condition it is.
- Filesystem paths are relative to the repo root, in backticks: `documentation/otis/prompt_composition.md`, `otis/intents/`.
- No line numbers in any plan — refer to sections, functions, or concepts by name.
