# Prompt composition — assembling Otis

Otis is not a single prompt. Every model call is **assembled at send time** from a few layers, so each concern lives in its own editable, swappable file (matches the "persona as a versioned artifact" decision in [what_is_Otis.md](what_is_Otis.md)).

## The layers  [decided]

The composer assembles these prose layers into the system context, in order: **character → intent → notebook_stance → user_context → activity**.

### character

Global, always on. The always-on core, `../otis/Otis.md`: who Otis is, voice, the spoiler-free co-thinker stance, escape hatches. Written as first-person dispositions, not rules. See [what_is_Otis.md](what_is_Otis.md).

### intent

Exactly one, chosen by the clicked question button. One md file per question. See [interaction_loop.md](interaction_loop.md).

### notebook stance

Always on since the notebook landed: `../otis/notebook_stance.md` — the discipline for what Otis keeps (the person read stays a lean model of the person, a subject earns its own notebook page, whole-content integrate-not-append), sitting directly above the user-context section it introduces. See [notebook.md](notebook.md).

### user context

Dynamic, assembled from stored data (not a static file): the **person information** `Who I'm thinking with` **plus the notebook's page titles** (page *bodies* arrive on demand via `notebook_read_page`, the same metadata-first split as `read_realm`) + the `language_hint` (soft, mixed-mode-friendly). Data shapes in [data_and_storage.md](data_and_storage.md) and [notebook.md](notebook.md); `language_hint` in [technology.md](technology.md).

### activity

Optional and transient. Layered in **only while an activity is active**, then removed. First (and for V1, only) activity: **find-the-error** (see [interaction_loop.md](interaction_loop.md)). Usually empty.

## Realms — reached through the `read_realm` tool  [decided]

A **realm** is a transient *mode of being, not a body of knowing*: a stance Otis enters while it's relevant, then lets go, so the always-on core stays small. The core stands alone with **zero** realms loaded — a realm only *enriches*, never *rescues*, so a missed or failed load leaves plain-good Otis.

Otis reaches a realm through one tool, **`read_realm`**, which carries the whole capability: its description holds the roster — each realm and the moment to enter it — and the stance for reaching silently; calling it returns the chosen realm's prose, which colours the turn, then is let go. So Otis reads the moment (a turn toward something painful, a push for the answer, a session gone ripe) and pulls the realm itself, mid-conversation — the round-trip folds into the thinking-time beat, no "let me check my notes". A realm is only ever **conversation-driven**: there is no deterministic, app-state realm, because the only candidates for one — the active intent, a running activity — are already their own layers.

First realms: **tender** (something painful surfaces), **scaffold_yield** (the struggle has stopped working), **enough** (the session has ripened). Naming, the frontmatter convention, and the full detail live in `../otis/realms/README.md`.

## Tools — passed in the `tools` parameter  [decided]

Alongside the prose, one call carries the applicable **tools** — today the **custom tools** we write (the `notebook_*` five, `person_information_write`, `read_realm` above, onboarding's `end_meeting`), combined per turn by the tool-bundle seam. Anthropic's **native server-side tools** (`web_search`, `web_fetch`; later `code_execution`) join when their milestones land — the first web-tools spike rides M5 (see [roadmap_and_milestones.md](roadmap_and_milestones.md)); they cover fetch/fact-check natively. Custom tools are defined by code and derived for prompts. See [model_providers.md](model_providers.md).

So one call = `character + intent + notebook_stance + user_context + (active activity)` as system context, the user's prompt as the user message, and the applicable **tools** in the tools parameter — `read_realm` among them, the way a realm enters.

## Thinking-time side-calls — a third pattern  [decided]

Beyond the main turn (its prose layers, a **realm** Otis pulls, an engine-backed **activity**), a **thinking-time side-call** is a separate, parallel call fired *while the main turn is already in flight* — during the thinking wait — with its **own** small composition, never the main turn's layers. It cannot be part of the main call (that call is already out), so it is architecturally its own thing. First one: the **soundscape suggestion** behind the music thinking-visual — read-only over the notebook, its own thin prompt and model, web tools on, best-effort. Full design in [soundscapes.md](soundscapes.md).

## Onboarding — the composition outside the Topic loop  [leaning]

Onboarding lives *outside* the four-button Topic loop and has its own composition — **meet Otis** (see [new_user_onboarding.md](new_user_onboarding.md)). The person information is created **empty** as the conversation opens, so this first composition's `user_context` carries just the `# Who I'm thinking with` heading, marked empty — the person read is always present, even blank. Composition: `character + onboarding_script + notebook_stance + user_context` (the script rides in the composer's intent slot), with the `language_hint` applied and the `notebook_*`, `person_information_write`, `read_realm`, and `end_meeting` tool bundles passed — `end_meeting` is the meeting's own wrap tool, onboarding-only (see [new_user_onboarding.md](new_user_onboarding.md)). The close is Otis's **own whole-content write** of its first sense of the person via `person_information_write` — its first write, through the same tool as ever after; there is **no separate structured-output seed call** (see [notebook.md](notebook.md), [new_user_onboarding.md](new_user_onboarding.md)).

These are neither the four-button **intents** nor the in-Topic **activities** (like find-the-error); they are sibling prose layers used before and around the Topic loop.

## File / folder layout  [leaning]

Authored md files (the static layers) live together. Tools are **not** here — they live in real code, and their prompt instructions are derived from it (see [model_providers.md](model_providers.md)).

```
otis/
  Otis.md                     # the always-on character core
  notebook_stance.md          # the always-on notebook discipline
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

- `Otis.md`, the three realms, the four intents, the notebook stance, and the meet-Otis script are **authored** — refined continuously as craft, never gated (see [what_is_Otis.md](what_is_Otis.md)). Only the **activity** content (find-the-error) is still a stub, authored with its milestone; its semantics remain [open].
- A **prompt assembler** (e.g. `assemble_otis_prompt`) reads the active layers + dynamic user context + the tool list and produces the final Anthropic Messages request (see [model_providers.md](model_providers.md)).

## The assembler interface  [decided]

Settled with M1 (the walking skeleton). The assembler is split so the interesting part is pure and unit-testable, and the SDK call stays at the edge (`src/otis/otis_prompt_assembler.ts`):

- **`assemble_otis_system_prompt(prose_layers, user_context) → string`** — pure. Composes the system context in the fixed layer order **character → intent → notebook_stance → user_context → activity**. The authored prose layers (`character`, `intent`, `notebook_stance`, optional `active_activity`) arrive as plain strings; the loader that reads the `otis/*.md` files is a separate thin seam (Vite `?raw` import — `otis_prose_layers.ts`), so persona authoring can feed *alternate* character/intent files through the same composer without touching the filesystem. `user_context` is the **structured** dynamic data — it carries the person information `Who I'm thinking with` (read from the `person_information` store) **plus the notebook's page titles** (read from the `notebooks` store), alongside `language_hint` (see [notebook.md](notebook.md)); it is rendered to prose here, and empty fields are omitted (except the always-present person information, whose heading renders even when blank once the record exists) — a fresh M1 user had none of this, so the skeleton's system prompt was just character + intent.
- **`assemble_otis_prompt(input) → Anthropic.MessageCreateParams`** — pure. Wraps the composed system prompt with the running `conversation` messages, the `model`, `max_tokens`, and the `tools` list (passed alongside the prose — the per-turn bundles: the `notebook_*` five, `person_information_write`, `read_realm`, onboarding's `end_meeting`). The result is the final Messages request; the call seam (`src/anthropic/`) only *executes* it.

The composer handles only the prose layers; **realms ride in the `read_realm` tool** (stance + registry-derived listing + a `strict` name enum, built from each realm file's YAML frontmatter), and a realm **body** arrives mid-stream as that tool's result — a sliver of model agency over its own context. Per-turn tool sets are combined by a generic **tool-bundle** seam (`compose_tool_bundles`), so the topic-conversation turn and onboarding compose their own tools without coupling (see [roadmap_and_milestones.md](roadmap_and_milestones.md), M4).

Both functions are **Anthropic-native** by design — they speak `MessageCreateParams`, not a provider abstraction (see [model_providers.md](model_providers.md)). This is the seam where the bottom-up spine and the top-down persona work meet (see [roadmap_and_milestones.md](roadmap_and_milestones.md)).
