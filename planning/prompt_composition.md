# Prompt composition — assembling Soki

Soki is not a single prompt. Every model call is **assembled at send time** from a few layers, so each concern lives in its own editable, swappable file (matches the "persona as a versioned artifact" decision in [soki_persona.md](soki_persona.md)).

## The layers  [leaning]

Prose layers, composed into the model's system context in order:

1. **character** — global, always on. One md file for now: who Soki is, voice, the spoiler-free co-thinker stance, escape hatches. See [soki_persona.md](soki_persona.md).
2. **intent** — exactly one, chosen by the clicked question button. One md file per question. See [interaction_loop.md](interaction_loop.md).
3. **user context** — dynamic, assembled from stored data (not a static file): the character sheet + the active `user_situation` (`{ location, description }`) + the `language_hint` (soft, mixed-mode-friendly). Data shapes in [data_and_storage.md](data_and_storage.md); `language_hint` in [technology.md](technology.md).
4. **activity** — optional and transient. Layered in **only while an activity is active**, then removed. First (and for V1, only) activity: **find-the-error** (see [interaction_loop.md](interaction_loop.md)). Usually empty.

Passed **alongside** the prose (not a prose layer):

- **tools** — Anthropic's **native server-side tools** (`web_search`, `web_fetch`; later `code_execution`) plus any **custom tools** we write (e.g. SFX). The web tools cover fetch/fact-check natively; custom tools are defined by code and derived for prompts. See [model_providers.md](model_providers.md).

So one call = `character + intent + user_context + (active activity)` as system context, the user's prompt as the user message, and the applicable `tools` in the tools parameter.

## File / folder layout  [leaning]

Authored md files (the static layers) live together. Tools are **not** here — they live in real code, and their prompt instructions are derived from it (see [model_providers.md](model_providers.md)).

```
soki/
  character/
    soki.character.md
  intents/
    learn_about.intent.md     # "What do you want to learn about?"
    interests.intent.md       # "What interests you?"
    on_your_mind.intent.md    # "What is currently on your mind?"
    discuss.intent.md         # "What do you want to discuss?"
  activities/
    find_the_error.activity.md
```

- The **content** of the intent and activity files is still to be authored — their semantics are [open], like the character/persona text itself.
- A **prompt assembler** (e.g. `assemble_soki_prompt`) reads the active layers + dynamic user context + the tool list and produces the final Anthropic Messages request (see [model_providers.md](model_providers.md)).
