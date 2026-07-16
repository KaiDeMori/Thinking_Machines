# Soundscapes — M5 build plan

Status: **preliminary.** The shape is agreed; the items under *Open decisions* and *Groundwork* are not yet settled. This is the milestone's main planning file — the roadmap points here. The *why* lives in the design docs (`music/music_topic.md`, `music/soundscapes.md`) and the realm mechanism in `otis/realms/realms.md`; this doc is the *what* and *how* of the build.

## Scope — three pieces, one curated source

M5 is one milestone with three build artifacts that share a single curated source (the music realm):

1. **The music topic (write side)** — a fifth static intent. Otis learns the listener (habits, environment, setup, taste) and writes it to a Music notebook page through the existing notebook tools. No new store, no new tool.
2. **The music realm (the curated source)** — a new base, always-available, pure-prose realm (`otis/realms/music.realm.md`) holding the repertoire and how-tos. Reached two ways: main-Otis pulls it through `read_realm` mid-conversation; the read-side side-call attaches its body directly.
3. **The soundscape side-call (read side)** — a thinking-time, read-only, topic-aware Haiku call over `request_side_call`, no online tools, best-effort with a static fallback. Surfaces a listening suggestion during the wait through a music thinking-visual.

## What already exists (reuse)

- `request_side_call` (`src/anthropic/side_call.ts`) — the thin side-call method, already carrying the salient-words call. Offline Haiku is proven.
- The salient-words precedent (`src/thinking_visuals/thinking_visual_content.ts`) — the exact shape the read side copies: a `Thinking_visual_context` method that assembles instruction + context, calls the side-call, parses the reply, and falls back statically. Its `read_conversation_excerpt` already gives topic-awareness.
- The realm registry (`src/otis/realm_tools.ts`) — a build-time glob of `otis/realms/*.realm.md`; dropping `music.realm.md` registers it in the `read_realm` enum, listing, and returned body with no code change.
- The intent seam (`src/otis/otis_prose_layers.ts`, `src/pages/topic_start_page.ts`) — `available_intents` drives the static buttons; a new intent needs a `?raw` import, an `Intent_id` entry, and an array entry. `find_intent_by_id` then picks it up via `known_intents`. The music turn falls through to the default `realm_tool_bundle` (only `clouds_in_the_sky` is special-cased in `prompt_box.ts`).
- The notebook store (`src/storage/notebook_store.ts`) — `read_notebook(user_id)` returns `{ pages: Record<title, markdown> }`; the Music page is an ordinary page written by the notebook tools Otis already has.
- The thinking-visual catalog + overlay (`thinking_visual_catalog.ts`, `thinking_visual_overlay.ts`) — visuals are catalog entries with a `create(context)`; the overlay hands each one the shared `Thinking_visual_context`.

## Open decisions (settle before detailing steps)

### A — The music thinking-visual: a dedicated world, or an always-on suggestion? *(the big one)*

- **A1 (lean):** a new music *world* in the catalog, opt-in from the shelf like `away` and the cloud worlds. The suggestion shows only when the user has picked it. Cheap, and fits the existing per-visual architecture — a catalog entry plus a `create_*` implementation that consumes `request_soundscape`.
- **A2:** surface the suggestion at the overlay level, above or around any chosen visual, so it shows regardless of the selected world. Broader reach, more architecture, and it competes visually with the chosen world.

Recommend A1 for M5 (it matches "surfaces through a music thinking-visual"); revisit A2 only if we later want the suggestion omnipresent.

### B — When the side-call fires

Downstream of A. With A1, the visual's activation is the gate — the call fires only when the music visual is shown, so no separate condition is needed. With A2 we would need an explicit gate (always / music-topic-only / only-when-taste-is-known). Recommend adopting A1 so B needs no extra logic.

### C — Finding the taste in the notebook

The side-call needs the person's music taste; `read_notebook` returns all pages by title.

- **C1:** a canonical page title ("Music"), enforced in the intent and notebook-stance prose; the side-call reads `pages["Music"]`. Deterministic, but brittle to title drift.
- **C2 (lean):** pass the person information plus the relevant notebook page(s) to Haiku and let it use what fits. Robust, and the notebook is small so it stays cheap. We still softly nudge Otis toward a "Music" title, as a convention rather than a hard dependency.
- **C3:** person information only — too thin; the Music page is the point.

### D — The fallback line

Best-effort means that on a null or failed reply the visual shows a static curated default. Options: a dedicated line in the side-call prompt asset, the first concrete entry parsed from the realm body, or a UI-localised string. Recommend a small static English default — the suggestion text is Otis-facing content and stays English; only the button label is localised.

### E — Do we need an API spike?

Milestone discipline opens with a just-in-time spike. Here the read side reuses the shipped `request_side_call`, the write side reuses intents plus the notebook tools, and the realm reuses the glob — there is **no new API surface**. The one unknown is prompt quality (does Haiku give a good, on-mood, concrete suggestion from the realm body), which is hand-tuned authoring, not an API spike. Recommend skipping the formal spike and noting the reuse in the milestone log.

### Decided, for the record

- A static fifth button, accepting the goal-vs-subject axis-mix (see `music/music_topic.md`).
- The music-topic turn inherits the app's global online availability like every other topic; the soundscape flows themselves use no online tools.

## Groundwork / preparation

Small seams to add with, or just before, the build:

- **Realm-body accessor** — a clean read for the music realm's body (e.g. `find_realm_body("music")` in `realm_tools.ts`) so the side-call does not reach into `realm_registry` ad hoc. `music` is an ordinary prose realm, so it sits in `realm_registry` (the online realm is the one split out).
- **`Thinking_visual_context` method** — add `request_soundscape()` to the interface and implement it in `build_thinking_visual_context`. Low blast radius: visuals *consume* the context, so only the builder, the interface, and the new music visual touch it.
- **Notebook taste read** — reuse `read_notebook(user_id)` plus the person-information read; add a small extractor per Decision C. Current-user id comes from `read_current_user`.
- **Localisation** — add the `music` button label to `intent_questions` in `UI_strings_english.ts`, `UI_strings_deutsch.ts`, and the `UI_strings_contract.ts` type. The conversation stays English; only the label is localised.
- **New-tab links** — soundscapes.md requires suggestion links to open with `target="_blank"` + `rel="noopener noreferrer"` at the markdown-render layer; confirm the renderer already does this (a small change if not).
- **README touch-up** — `otis/realms/README.md`'s Status list gains `music` once the realm is authored (deferred until then).

## Authoring work (craft, not engineering)

Persona register, Otis-facing, so English throughout (only the button label is localised):

- **`music.realm.md`** — the repertoire and how-tos, shaped from `misc/soundscape_ideas.md`. Includes a one-time collect of concrete lists and URLs (for example the full SomaFM channel list with descriptions that the seed asks for).
- **`music.intent.md`** — the doorways that elicit listener habits and taste (not the repertoire, which lives in the realm); the soft Music-page convention per Decision C.
- **`thinking_visuals/prompts/soundscape.md`** — the thin side-call instruction: one concrete, on-mood suggestion with a link, offline.
- **The fallback line** — per Decision D.

## Build steps (sketch — to detail after the decisions)

1. Groundwork seams (realm-body accessor, context method, localisation contract, link rendering).
2. Write side: `music.intent.md` plus registration and the button string.
3. The realm file (authoring) — registry pickup is automatic.
4. Read side: the `request_soundscape` method, its instruction prompt, and the fallback.
5. The music visual (per Decision A) and its wiring to `request_soundscape`.
6. Tests and close (reconciliation): restore green and re-assert the intended behaviour.

## Test and close

- The realm registry includes `music`; `read_realm` lists it.
- The soundscape side-call: its request is Haiku with no online tools; context assembly folds the realm body, the taste, and the excerpt; a null reply yields the fallback.
- Intent: `available_intents` includes `music`; the button renders; the label is present in both locales.
- Visual: the catalog includes the music visual; the overlay activates it and it invokes `request_soundscape`.
- `tsc`, `npm test`, and `npm run build` green.

## Out of scope / deferred

- The omnipresent suggestion (A2) if A1 is chosen.
- Any music-specific storage — there is none; the notebook is the single bridge.
- Online tools in any soundscape flow — excluded by design.
