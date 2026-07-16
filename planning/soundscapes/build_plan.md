# Soundscapes — M5 build plan

Status: groundwork (M5.1–M5.5) built and green; build steps (M5.6–M5.10) sketched. This is the milestone's main planning file — the roadmap points here. Design rationale is in `soundscapes/write_side.md` and `soundscapes/read_side.md`; the realm mechanism is in `otis/realms/realms.md`. This doc covers what to build and in what order.

## Scope

Three artifacts sharing one curated source (the soundscape realm):

- Write side — a fifth static intent (id `soundscape`, button "How about music?"). Otis collects listener habits, environment, setup, and taste, and writes them to a Listening notebook page via the existing notebook tools. No new store, no new tool.
- Curated source — a new base, always-available, pure-prose realm `otis/realms/soundscape.realm.md` holding the repertoire and how-tos. Read two ways: main-Otis via `read_realm`; the read-side side-call attaches its body directly.
- Read side — a thinking-time, read-only, conversation-aware Haiku call over `request_side_call`. No online tools. Best-effort with a static fallback. Renders a soundscape suggestion (audio + environment, one unit — see `soundscapes/read_side.md`) during the wait through the soundscape visual.

## Reuse (already built)

- `request_side_call` (`src/anthropic/side_call.ts`) — the side-call method; already runs the salient-words call. Offline Haiku is proven.
- Salient-words path (`src/thinking_visuals/thinking_visual_content.ts`) — the shape the read side copies: a `Thinking_visual_context` method that assembles instruction + context, calls the side-call, parses the reply, falls back statically. Its `read_conversation_excerpt` supplies conversation-awareness.
- Realm registry (`src/otis/realm_tools.ts`) — build-time glob of `otis/realms/*.realm.md`. Adding `soundscape.realm.md` registers it in the `read_realm` enum, listing, and body with no code change.
- Intent seam (`src/otis/otis_prose_layers.ts`, `src/pages/topic_start_page.ts`) — `available_intents` drives the static buttons. A new intent needs a `?raw` import, an `Intent_id` entry, and an array entry; `find_intent_by_id` picks it up. The soundscape turn falls through to the default `realm_tool_bundle` (only `clouds_in_the_sky` is special-cased in `prompt_box.ts`).
- Notebook store (`src/storage/notebook_store.ts`) — `read_notebook(user_id)` returns `{ pages: Record<title, markdown> }`. The Listening page is an ordinary page.
- Visual catalog + overlay (`thinking_visual_catalog.ts`, `thinking_visual_overlay.ts`) — visuals are catalog entries with `create(context)`; the overlay passes each the shared `Thinking_visual_context`. The soundscape visual is one such entry, opt-in from the shelf like `away`.

No API spike is needed: there is no new API surface (see Reuse). The only unknown is prompt quality, which is authoring.

## Ground rules

- Terminology: the write side is the **soundscape topic** (intent id `soundscape`, button "How about music?"); the read side is the **soundscape visual** (a thinking-time visual). A soundscape = audio + environment, treated as one unit (see `soundscapes/read_side.md`).
- The soundscape topic is a fifth static button, deliberately mixing goals and subjects (see `soundscapes/write_side.md`).
- The soundscape-topic turn keeps the app's global online availability; the soundscape flows use no online tools.

## Groundwork

### M5.1 — Realm-body accessor

In `realm_tools.ts`, add `export function find_realm_body(name: string): string | null` returning `realm_registry.find((realm) => realm.name === name)?.body ?? null`. `realm_registry` already holds every base realm (the online split only affects bundle composition), so `soundscape` is present once its file exists. Returns `null` when the realm is absent, so the side-call degrades to its fallback (enrich, never rescue). No change to the tool bundles or `read_realm`.

### M5.2 — Context method

In `thinking_visual.ts`, add `request_soundscape(): Promise<string>` to `Thinking_visual_context` — returns render-ready markdown (one suggestion, or the fallback line; never throws). Implement it in `build_thinking_visual_context` (`thinking_visual_content.ts`) beside `request_salient_words` / `request_away_hint`. The other visuals only consume the context, so they are untouched; the interface, the builder, and the soundscape visual change, and `tsc` enforces that the builder implements it.

### M5.3 — Notebook taste read

A read-only helper in `thinking_visual_content.ts` that assembles the listener's taste for the side-call: `read_person_information(user_id)` plus the Listening page from `read_notebook(user_id)` (`pages["Listening"]`), falling back to the other page bodies when it is absent (the soft convention). User id from `read_current_user_id()`; returns an empty string when there is no user or nothing stored, so the call still runs on the realm plus the conversation. Never writes.

### M5.4 — Localisation strings

Add `soundscape: string` to `intent_questions` in `UI_strings_contract.ts`, then supply the value in both locales: `UI_strings_english.ts` = "How about music?", `UI_strings_deutsch.ts` = a German label (e.g. "Wie wär's mit Musik?"). `tsc` enforces both once the contract key exists. This is the button label only; the conversation stays English.

### M5.5 — New-tab link rendering

The shared renderer is `render_markdown_to_safe_html` (`src/markdown/render_markdown.ts`, markdown-it + DOMPurify); it does not mark links today. Add `target="_blank"` + `rel="noopener noreferrer"` to anchors — a markdown-it `link_open` rule or a DOMPurify `afterSanitizeAttributes` hook (keeping `target` through sanitisation). It is the one shared renderer, so the change also reaches Otis's replies — acceptable, and desirable for external links. The soundscape visual renders its suggestion through this same function.

## Build

### M5.6 — Soundscape intent and button

Create `otis/intents/soundscape.intent.md` as a stub (raw prose placeholder; the doorways are authored later) and register it in `otis_prose_layers.ts` — a `?raw` import, an `Intent_id` entry, and an `available_intents` entry (id `soundscape`, button label per M5.4). Intent files are raw prose, no frontmatter. Depends on M5.4.

### M5.7 — Soundscape realm file

Create `otis/realms/soundscape.realm.md` with valid frontmatter (`name: soundscape`, a `description`) and a non-empty placeholder body — `parse_realm_file` drops a file missing any of the three, so the stub must be complete. Registry pickup is automatic. The real repertoire is authored later. Update `otis/realms/README.md` Status.

### M5.8 — Soundscape side-call

Add the `request_soundscape` method: assemble realm body (M5.1) + taste (M5.3) + conversation excerpt (reuse `read_conversation_excerpt`) as context; Haiku, no online, no tools; create the instruction prompt `thinking_visuals/prompts/soundscape.md` as a stub (tuned later) whose brief is one suggestion naming both audio and environment; on a null or failed reply, return a static English fallback line. Depends on M5.1, M5.2, M5.3.

### M5.9 — Soundscape visual

Add the soundscape visual (`create_soundscape`, catalog id `soundscape`), a dedicated opt-in visual like `away`; wire it to `request_soundscape`; render the suggestion with new-tab links (M5.5). Depends on M5.2, M5.8.

### M5.10 — Tests and close

- Realm registry includes `soundscape`; `read_realm` lists it.
- Side-call request is Haiku with no online tools; context folds realm body + taste + excerpt; null reply yields the fallback.
- `available_intents` includes `soundscape`; button renders; label present in both locales.
- Catalog includes the soundscape visual; overlay activates it and it invokes `request_soundscape`.
- `tsc`, `npm test`, `npm run build` green.

## Authoring (after M5.10)

The build lands green on stub content; the craft then fills the stubs, touching no code:

- `soundscape.intent.md` — the doorways and eliciting prose (see `soundscapes/write_side.md`).
- `soundscape.realm.md` — the curated repertoire and how-tos across both axes, including the one-time collect of concrete lists and URLs (SomaFM channels, stations, recordings) (see `soundscapes/read_side.md`).
- `thinking_visuals/prompts/soundscape.md` and the fallback line — the side-call instruction, tuned for one on-mood audio + environment suggestion.

The German button label (M5.4) is a UI translation, not this craft, and lands with the build.

## Out of scope

- Soundscape-specific storage — none; the notebook is the single bridge.
- Online tools in any soundscape flow.
