# Prompt composition — assembling Otis

Otis is not a single prompt. Every model call is **assembled at send time** from a few layers, so each concern lives in its own editable, swappable file (matches the "persona as a versioned artifact" decision in [what_is_Otis.md](what_is_Otis.md)).

## The layers  [leaning]

Prose layers, composed into the model's system context in order:

1. **character** — global, always on. The always-on core, `../otis/Otis.md`: who Otis is, voice, the spoiler-free co-thinker stance, escape hatches. Written as first-person dispositions, not rules. See [what_is_Otis.md](what_is_Otis.md).
2. **intent** — exactly one, chosen by the clicked question button. One md file per question. See [interaction_loop.md](interaction_loop.md).
3. **user context** — dynamic, assembled from stored data (not a static file): the **notebook** reserved page `Who I'm thinking with` **plus the dynamic page titles** (page *bodies* arrive on demand via `notebook_read_page`, the same metadata-first split as `read_realm`) + the `language_hint` (soft, mixed-mode-friendly). Data shapes in [data_and_storage.md](data_and_storage.md) and [otis_notebook.md](otis_notebook.md); `language_hint` in [technology.md](technology.md).
4. **realm** — optional, transient, **conversation-driven**. A *mode of being, not a body of knowing*: a stance layer pulled in only while it's relevant, then dropped, so the always-on core stays small. The core must stand alone with **zero** realms loaded — a realm only *enriches*, never *rescues*, so a missed or failed load degrades to plain-good Otis, never to broken Otis. **A realm is not a prompt layer at all** — neither its body nor its map sits in the system context. What tells Otis realms exist and when to reach for one is the **`read_realm` tool itself**: its description carries the stance + a registry-derived listing, and Otis pulls a realm's body mid-conversation as the tool's result. First realms: **tender** (something painful surfaces), **scaffold_yield** (the struggle has stopped working), **enough** (the session has ripened). Naming, the frontmatter convention, and the full detail live in `../otis/realms/README.md`.
5. **activity** — optional and transient. Layered in **only while an activity is active**, then removed. First (and for V1, only) activity: **find-the-error** (see [interaction_loop.md](interaction_loop.md)). Usually empty.

**Realms load one way — Otis pulls them.**  [decided]  A realm has **no app-state trigger** and there is **no assembler realm slot**: the earlier "deterministic realm the assembler composes" was a phantom, because its only real examples — which intent is active, find-the-error running — are already the **intent** and **activity** layers. So a realm is **only ever conversation-driven**: Otis reads the moment (a turn toward something painful, a push for the answer, a session gone ripe) and calls `read_realm`. The round-trip folds into the thinking-time beat and stays **silent** — no "let me check my notes".

Passed **alongside** the prose (not a prose layer):

- **tools** — Anthropic's **native server-side tools** (`web_search`, `web_fetch`; later `code_execution`) plus any **custom tools** we write (e.g. SFX, the `read_realm` realm loader above). The web tools cover fetch/fact-check natively; custom tools are defined by code and derived for prompts. See [model_providers.md](model_providers.md).

So one call = `character + intent + user_context + (active activity)` as system context, the user's prompt as the user message, and the applicable `tools` in the tools parameter. Realms are **entirely a tools concern**: the `read_realm` tool (its stance + registry-derived listing, riding in the tools parameter) is what makes realms known and reachable, and a realm's **body** enters mid-stream only as that tool's result. Nothing about realms touches the system context.

## Thinking-time side-calls — a third pattern  [decided]

Beyond the main-turn layers (a **realm** is prose Otis pulls) and the engine-backed **activity**, a **thinking-time side-call** is a separate, parallel call fired *while the main turn is already in flight* — during the thinking wait — with its **own** small composition, never the main turn's layers. It cannot be part of the main call (that call is already out), so it is architecturally its own thing. First one: the **soundscape suggestion** behind the music thinking-visual — read-only over the notebook, its own thin prompt and model, web tools on, best-effort. Full design in [soundscapes.md](soundscapes.md).

## Onboarding — the composition outside the Topic loop  [leaning]

Onboarding lives *outside* the four-button Topic loop and has its own composition (see [new_user_onboarding.md](new_user_onboarding.md)):

- **Onboarding (meet Otis)** — the reserved page is created **empty** as the conversation opens, so this first composition's `user_context` carries just the `# Who I'm thinking with` heading, marked empty — the reserved page is always present, even blank. Composition: `character + onboarding_script + user_context`, with the `language_hint` applied and the `notebook_*` tools passed. The close is Otis's **own whole-page write** of its first sense of the person — its first write, through the same tools as ever after; there is **no separate structured-output seed call** (see [otis_notebook.md](otis_notebook.md), [new_user_onboarding.md](new_user_onboarding.md)).

These are neither the four-button **intents** nor the in-Topic **activities** (like find-the-error); they are sibling prose layers used before and around the Topic loop.

## File / folder layout  [leaning]

Authored md files (the static layers) live together. Tools are **not** here — they live in real code, and their prompt instructions are derived from it (see [model_providers.md](model_providers.md)).

```
otis/
  Otis.md                     # the always-on character core
  realms/
    tender.realm.md           # something painful surfaces
    scaffold_yield.realm.md   # the struggle has stopped working
    enough.realm.md           # the session has ripened
  intents/
    learn_about.intent.md     # "What do you want to learn about?"
    interests.intent.md       # "What interests you?"
    on_your_mind.intent.md    # "What is currently on your mind?"
    discuss.intent.md         # "What do you want to discuss?"
  activities/
    find_the_error.activity.md
  onboarding/
    meet_otis.script.md            # the listening stance after the authored opening
```

- The character core (`Otis.md`) and the first realms are authored in M2 (see [what_is_Otis.md](what_is_Otis.md)). The **content** of the intent and activity files is still to be authored — their semantics are [open].
- A **prompt assembler** (e.g. `assemble_otis_prompt`) reads the active layers + dynamic user context + the tool list and produces the final Anthropic Messages request (see [model_providers.md](model_providers.md)).

## The assembler interface  [decided]

Settled with M1 (the walking skeleton). The assembler is split so the interesting part is pure and unit-testable, and the SDK call stays at the edge (`src/otis/otis_prompt_assembler.ts`):

- **`assemble_otis_system_prompt(prose_layers, user_context) → string`** — pure. Composes the system context in the fixed layer order **character → intent → user_context → activity**. The authored prose layers (`character`, `intent`, optional `active_activity`) arrive as plain strings; the loader that reads the `otis/*.md` files is a separate thin seam (Vite `?raw` import — `otis_prose_layers.ts`), so persona authoring can feed *alternate* character/intent files through the same composer without touching the filesystem. `user_context` is the **structured** dynamic data — with the notebook (M4) it carries the reserved page `Who I'm thinking with` (read from the `notebooks` store) **plus the dynamic page titles**, alongside `language_hint` (see [otis_notebook.md](otis_notebook.md)); it is rendered to prose here, and empty fields are omitted (except the always-present reserved page, whose heading renders even when blank once the notebook exists) — a fresh M1 user has no notebook at all, so the skeleton's system prompt is just character + intent.
- **`assemble_otis_prompt(input) → Anthropic.MessageCreateParams`** — pure. Wraps the composed system prompt with the running `conversation` messages, the `model`, `max_tokens`, and the `tools` list (passed alongside the prose, empty until the native web tools land). The result is the final Messages request; the call seam (`src/anthropic/`) only *executes* it.

**The composer never gained a realm slot — by design, and this is settled.** `prose_layers` stays `character → intent → activity`; realms live **entirely in the `read_realm` tool** (stance + registry-derived listing + a `strict` name enum, all built from each realm file's YAML frontmatter), never in the pure composer. A realm **body** arrives mid-stream as a `read_realm` tool result — a sliver of model agency over its own context, outside the composer. The tool sets are combined per turn by a generic **tool-bundle** seam (`compose_tool_bundles`), so the topic-conversation turn and onboarding compose their own tools without coupling (see [roadmap_and_milestones.md](roadmap_and_milestones.md), M4).

Both functions are **Anthropic-native** by design — they speak `MessageCreateParams`, not a provider abstraction (see [model_providers.md](model_providers.md)). This is the seam where the bottom-up spine and the top-down persona work meet (see [roadmap_and_milestones.md](roadmap_and_milestones.md)).
