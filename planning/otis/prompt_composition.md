# Prompt composition

Every model call is assembled at send time from a few prose layers plus a set of tools, so each concern lives in its own editable file. The assembler is `src/otis/otis_prompt_assembler.ts`; the authored prose lives under `otis/`.

## The layers

`assemble_otis_system_prompt(prose_layers, user_context)` composes the system prompt in a fixed order, trimming and dropping empty sections:

1. **character** — `otis/Otis.md`, always on: who Otis is, the voice, the spoiler-free co-thinker stance, the escape hatches.
2. **chat_legend** — `otis/chat_legend.md`, always on: the chat's visibility rules stated once — what the person sees, the `<shown_in_chat>` marker, the order invariant — so no tool needs per-item "already shown" prose. It is a default-valued parameter on `assemble_otis_system_prompt`, not a field of `Otis_prose_layers`, so both compositions carry it by construction and no caller can forget it. See `string_templating.md` (the `<shown_in_chat>` marker).
3. **intent** — exactly one, chosen by the clicked button: one of the five static topic buttons, or the one dynamically-earned button. One file per intent in `otis/intents/`: `learn_about`, `interests`, `on_your_mind`, `discuss`, `soundscape`, and `clouds_in_the_sky` (rendered only once earned — see `experience/thinking_visuals.md`).
4. **notebook_stance** — `otis/notebook_stance.md`, always on: the discipline for what Otis keeps, sitting directly above the user-context section it introduces.
5. **user_context** — dynamic, rendered from stored data (not a file): the person information under the heading `Who I'm thinking with` (rendered whenever the record exists, showing `(empty — nothing written here yet)` when blank), the notebook's page titles under `Other notebook pages you have opened`, and the `language_hint` line. Page *bodies* arrive on demand through the `notebook_read_page` tool.

The authored layers arrive as plain strings; the loader that reads the `otis/*.md` files is a separate thin seam (`otis_prose_layers.ts`, Vite `?raw` imports), so persona authoring can feed alternate character/intent files through the same composer without touching the filesystem. `user_context` is assembled by `otis_user_context.ts` from the current user's notebook, person information, and resolved locale.

Activities are a tools concern, not an assembler layer: the one activity, the ruse_generator (M6), reaches Otis through its tool alone — no standing prose layer, so Otis learns of it from the tool description (the way a realm enters through `read_realm`, never as a slot).

## The request

`assemble_otis_prompt(input)` wraps the composed system prompt with the running `conversation` messages, the `model`, `max_tokens`, and the `tools` list (added only when non-empty), and returns an `Anthropic.MessageCreateParamsNonStreaming`. Both functions are pure and Anthropic-native by design — they speak `MessageCreateParams`, not a provider abstraction. This is the seam where the technical spine and the authored persona meet.

## Tools per turn

Tools are combined by a generic tool-bundle seam (`compose_tool_bundles`, `tool_composition.ts`): each bundle carries its tool definitions and, usually, a dispatch function; two bundles defining the same tool name is an error regardless. The topic-conversation turn composes the notebook bundle, the person-information bundle, the ruse_generator bundle, and a realm bundle — the base one, except on the one intent gated to a wider roster, which composes the union of the base and gated registries instead (see `realms/realms.md`, Gated realms). Meet-Otis composes the notebook bundle, the person-information bundle, the base realm bundle, and its own `end_meeting` bundle. These are custom tools we write and dispatch ourselves. Anthropic's native server-side online tools (`web_search`, `web_fetch`) are different in kind — server-executed, no local dispatch — so they ride a dispatch-less bundle instead (`dispatch` is optional on `Tool_bundle`; a call to one never arrives as a `tool_use` block to route). They enter the request through the online realm, coupled with its ground-rules prose and gated by the `enable_online_mode` config flag (see `platform/model_providers.md`, Server-side online tools, and Realms below).

So one topic turn is `character + chat_legend + intent + notebook_stance + user_context` as the system prompt, the conversation as the messages, and the notebook, person-information, ruse_generator, and realm tools alongside — with `read_realm` among them, the way a realm enters.

## Realms — a tools concern

A realm is not an assembler layer. Otis pulls one mid-conversation through the `read_realm` tool, whose result colours the turn and is then let go. There is no deterministic app-state realm slot. Most realms are pure prose; the one exception is the online realm, which couples its ground-rules body with the native online tools so the two are present together or not at all. The realm mechanism is described in `realms/realms.md`.

## Thinking-time side-calls

Beyond the main turn, a thinking-time side-call is a separate call fired while the main turn is already in flight, during the wait, with its own small composition and its own model — never the main turn's layers. All side-calls run through one thin, options-steered method, `request_side_call` (`src/anthropic/side_call.ts`): the caller passes model, instruction/context, an optional system prompt, optional custom tools, and whether online tools are on (`online: true`, gated to `Online_model_id` at compile time — a Haiku-plus-online request does not type-check). The salient-words call stays Haiku with no online tools; the soundscape suggestion (M5) also uses no online tools — it attaches the soundscape catalogue's body (the `otis/soundscapes/repertoire/` files, assembled at build by `src/otis/soundscape_repertoire.ts`, distinct from the soundscape realm main-Otis reaches through `read_realm`) as context, alongside the notebook, and never pulls a realm itself, since a side-call runs one request with no tool loop. The method still supports an online side-call for callers that need it later — it attaches the native `web_search` / `web_fetch` tool specs to the request (the same specs the main turn carries through the online realm — see `platform/model_providers.md`, Server-side online tools).

## Onboarding composition

Meet-Otis uses the same composer with its own layers: `character + chat_legend + meet_otis script + notebook_stance + user_context`, the script riding in the intent slot (`otis/onboarding/meet_otis.script.md`). Its close is Otis's own first write of the person information through `person_information_write` — the same write it uses ever after, no separate seed call.
