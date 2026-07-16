# Soundscapes — M5 build plan

Status: preliminary. Groundwork and build steps below are sketched, to be detailed as we build. This is the milestone's main planning file — the roadmap points here. Design rationale is in `soundscapes/write_side.md` and `soundscapes/read_side.md`; the realm mechanism is in `otis/realms/realms.md`. This doc covers what to build and in what order.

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

Add a read for the soundscape realm body (e.g. `find_realm_body("soundscape")` in `realm_tools.ts`) so the side-call does not index `realm_registry` ad hoc. `soundscape` is a prose realm and sits in `realm_registry`; the online realm is the one split out.

### M5.2 — Context method

Add `request_soundscape()` to `Thinking_visual_context` and implement it in `build_thinking_visual_context`. Blast radius is small: visuals consume the context, so only the builder, the interface, and the soundscape visual change.

### M5.3 — Notebook taste read

Reuse `read_notebook(user_id)` and the person-information read. Pass person information plus the Listening page (soft "Listening" title convention, fallback to other pages) to the side-call. Current-user id from `read_current_user`.

### M5.4 — Localisation strings

Add the `soundscape` button label ("How about music?") to `intent_questions` in `UI_strings_english.ts`, `UI_strings_deutsch.ts`, and the `UI_strings_contract.ts` type. Conversation stays English; only the label is localised.

### M5.5 — New-tab link rendering

The read side (see `soundscapes/read_side.md`) requires suggestion links to open with `target="_blank"` and `rel="noopener noreferrer"` at the markdown-render layer. Confirm the renderer does this; small change if not.

## Build

### M5.6 — Soundscape intent and button

Author `otis/intents/soundscape.intent.md` (collects listener habits and taste; the repertoire lives in the realm, not here; soft Listening-page convention per M5.3). Register in `otis_prose_layers.ts` (intent id `soundscape`, button label "How about music?"). Depends on M5.4.

### M5.7 — Soundscape realm file

Author `otis/realms/soundscape.realm.md` (frontmatter + body) from `misc/soundscape_ideas.md`, covering both axes — audio options and environment how-tos — so a suggestion can name both. Includes a one-time collect of concrete lists and URLs (e.g. the SomaFM channel list with descriptions). Registry pickup is automatic. Update `otis/realms/README.md` Status.

### M5.8 — Soundscape side-call

Add the `request_soundscape` method: assemble realm body (M5.1) + taste (M5.3) + conversation excerpt as context; Haiku, no online, no tools; author the instruction prompt `thinking_visuals/prompts/soundscape.md` (output one suggestion naming both audio and environment); on a null or failed reply, show a static English fallback line held in that prompt asset. Depends on M5.1, M5.2, M5.3.

### M5.9 — Soundscape visual

Add the soundscape visual (`create_soundscape`, catalog id `soundscape`), a dedicated opt-in visual like `away`; wire it to `request_soundscape`; render the suggestion with new-tab links (M5.5). Depends on M5.2, M5.8.

### M5.10 — Tests and close

- Realm registry includes `soundscape`; `read_realm` lists it.
- Side-call request is Haiku with no online tools; context folds realm body + taste + excerpt; null reply yields the fallback.
- `available_intents` includes `soundscape`; button renders; label present in both locales.
- Catalog includes the soundscape visual; overlay activates it and it invokes `request_soundscape`.
- `tsc`, `npm test`, `npm run build` green.

## Out of scope

- Soundscape-specific storage — none; the notebook is the single bridge.
- Online tools in any soundscape flow.
