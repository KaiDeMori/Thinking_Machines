# Prompt composition

Every model call is assembled at send time from a few prose layers plus a set of tools, so each concern lives in its own editable file. The assembler is `src/otis/otis_prompt_assembler.ts`; the authored prose lives under `otis/`.

## The layers

`assemble_otis_system_prompt(prose_layers, user_context)` composes the system prompt in a fixed order, trimming and dropping empty sections:

1. **character** — `otis/Otis.md`, always on: who Otis is, the voice, the spoiler-free co-thinker stance, the escape hatches.
2. **intent** — exactly one, chosen by the clicked button: one of the four static question buttons, or the one dynamically-earned button. One file per intent in `otis/intents/`: `learn_about`, `interests`, `on_your_mind`, `discuss`, and `clouds_in_the_sky` (rendered only once earned — see `experience/thinking_visuals.md`).
3. **notebook_stance** — `otis/notebook_stance.md`, always on: the discipline for what Otis keeps, sitting directly above the user-context section it introduces.
4. **user_context** — dynamic, rendered from stored data (not a file): the person information under the heading `Who I'm thinking with` (rendered whenever the record exists, showing `(empty — nothing written here yet)` when blank), the notebook's page titles under `Other notebook pages you have opened`, and the `language_hint` line. Page *bodies* arrive on demand through the `notebook_read_page` tool.
5. **active_activity** — optional and transient; layered in only while an activity runs, otherwise `null`. The one planned activity is find-the-error (M6); the slot exists and is always `null` today.

The authored layers arrive as plain strings; the loader that reads the `otis/*.md` files is a separate thin seam (`otis_prose_layers.ts`, Vite `?raw` imports), so persona authoring can feed alternate character/intent files through the same composer without touching the filesystem. `user_context` is assembled by `otis_user_context.ts` from the current user's notebook, person information, and resolved locale.

## The request

`assemble_otis_prompt(input)` wraps the composed system prompt with the running `conversation` messages, the `model`, `max_tokens`, and the `tools` list (added only when non-empty), and returns an `Anthropic.MessageCreateParamsNonStreaming`. Both functions are pure and Anthropic-native by design — they speak `MessageCreateParams`, not a provider abstraction. This is the seam where the technical spine and the authored persona meet.

## Tools per turn

Tools are combined by a generic tool-bundle seam (`compose_tool_bundles`, `tool_composition.ts`): each bundle carries its tool definitions and a dispatch function; two bundles defining the same tool name is an error. The topic-conversation turn composes the notebook bundle, the person-information bundle, and a realm bundle — the base one, except on the one intent gated to a wider roster, which composes the union of the base and gated registries instead (see `realms/realms.md`, Gated realms). Meet-Otis composes the notebook bundle, the person-information bundle, the base realm bundle, and its own `end_meeting` bundle. All are custom tools we write. Anthropic's native server-side tools (`web_search`, `web_fetch`) join when their milestones land.

So one topic turn is `character + intent + notebook_stance + user_context` as the system prompt, the conversation as the messages, and the notebook/person-information/realm tools alongside — with `read_realm` among them, the way a realm enters.

## Realms — a tools concern

A realm is not an assembler layer. Otis pulls one mid-conversation through the `read_realm` tool, whose result colours the turn and is then let go. There is no deterministic app-state realm slot. The realm mechanism is described in `realms/realms.md`.

## Thinking-time side-calls

Beyond the main turn, a thinking-time side-call is a separate call fired while the main turn is already in flight, during the wait, with its own small composition and its own model — never the main turn's layers. The one built today is the quick Haiku call that fetches content for a thinking visual. The soundscape suggestion (M5) is the next one.

## Onboarding composition

Meet-Otis uses the same composer with its own layers: `character + meet_otis script + notebook_stance + user_context`, the script riding in the intent slot (`otis/onboarding/meet_otis.script.md`). Its close is Otis's own first write of the person information through `person_information_write` — the same write it uses ever after, no separate seed call.
