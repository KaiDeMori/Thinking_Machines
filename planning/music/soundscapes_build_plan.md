# Soundscapes — M5 build plan

Status: preliminary. Decisions M5.1–M5.5 are unresolved; groundwork and build steps are sketched pending those. This is the milestone's main planning file — the roadmap points here. Design rationale is in `music/music_topic.md` and `music/soundscapes.md`; the realm mechanism is in `otis/realms/realms.md`. This doc covers what to build and in what order.

## Scope

Three artifacts sharing one curated source (the music realm):

- Write side — a fifth static intent. Otis collects listener habits, environment, setup, and taste, and writes them to a Music notebook page via the existing notebook tools. No new store, no new tool.
- Curated source — a new base, always-available, pure-prose realm `otis/realms/music.realm.md` holding the repertoire and how-tos. Read two ways: main-Otis via `read_realm`; the read-side side-call attaches its body directly.
- Read side — a thinking-time, read-only, topic-aware Haiku call over `request_side_call`. No online tools. Best-effort with a static fallback. Renders a listening suggestion during the wait through a music thinking-visual.

## Reuse (already built)

- `request_side_call` (`src/anthropic/side_call.ts`) — the side-call method; already runs the salient-words call. Offline Haiku is proven.
- Salient-words path (`src/thinking_visuals/thinking_visual_content.ts`) — the shape the read side copies: a `Thinking_visual_context` method that assembles instruction + context, calls the side-call, parses the reply, falls back statically. Its `read_conversation_excerpt` supplies topic-awareness.
- Realm registry (`src/otis/realm_tools.ts`) — build-time glob of `otis/realms/*.realm.md`. Adding `music.realm.md` registers it in the `read_realm` enum, listing, and body with no code change.
- Intent seam (`src/otis/otis_prose_layers.ts`, `src/pages/topic_start_page.ts`) — `available_intents` drives the static buttons. A new intent needs a `?raw` import, an `Intent_id` entry, and an array entry; `find_intent_by_id` picks it up. The music turn falls through to the default `realm_tool_bundle` (only `clouds_in_the_sky` is special-cased in `prompt_box.ts`).
- Notebook store (`src/storage/notebook_store.ts`) — `read_notebook(user_id)` returns `{ pages: Record<title, markdown> }`. The Music page is an ordinary page.
- Visual catalog + overlay (`thinking_visual_catalog.ts`, `thinking_visual_overlay.ts`) — visuals are catalog entries with `create(context)`; the overlay passes each the shared `Thinking_visual_context`.

## Decisions (resolve first)

### M5.1 — Music visual placement

- Option A: dedicated world in the catalog, opt-in from the shelf like `away` and the cloud worlds. Suggestion shows only when the user selects it. Cost: one catalog entry plus a `create_*` that consumes `request_soundscape`.
- Option B: overlay-level suggestion rendered over any selected visual. Cost: more code; competes with the selected world.

Recommendation: A. Also settles M5.2.

### M5.2 — Side-call trigger

Depends on M5.1. With Option A, the visual's activation is the trigger — the call fires only when the music visual is shown; no extra condition. With Option B, an explicit trigger is needed (always / music-topic-only / taste-known-only).

Recommendation: adopt M5.1 Option A so no extra trigger logic is required.

### M5.3 — Notebook taste lookup

`read_notebook` returns all pages by title. The side-call needs the music taste.

- Option A: canonical page title "Music", enforced in prose; side-call reads `pages["Music"]`. Deterministic; breaks on title drift.
- Option B: pass person information plus the notebook page(s) to Haiku; let it select. Robust; notebook is small so cost is low. "Music" title kept as a soft convention, not a dependency.
- Option C: person information only. Too thin.

Recommendation: B.

### M5.4 — Fallback source

On a null or failed reply the visual shows a static default. Candidates: a dedicated line in the side-call prompt asset; the first entry parsed from the realm body; a localised UI string.

Recommendation: a static English default. Suggestion text is Otis-facing and stays English; only the button label is localised.

### M5.5 — Spike needed

Read side reuses `request_side_call`; write side reuses intents and notebook tools; realm reuses the glob. No new API surface. The only unknown is prompt quality (Haiku producing a concrete, on-topic suggestion from the realm body), which is prompt authoring, not an API question.

Recommendation: skip the spike; record the reuse in the milestone log.

### Settled

- Static fifth button; the goal-vs-subject axis-mix is accepted (`music/music_topic.md`).
- The music-topic turn keeps the app's global online availability; the soundscape flows use no online tools.

## Groundwork

### M5.6 — Realm-body accessor

Add a read for the music realm body (e.g. `find_realm_body("music")` in `realm_tools.ts`) so the side-call does not index `realm_registry` ad hoc. `music` is a prose realm and sits in `realm_registry`; the online realm is the one split out.

### M5.7 — Context method

Add `request_soundscape()` to `Thinking_visual_context` and implement it in `build_thinking_visual_context`. Blast radius is small: visuals consume the context, so only the builder, the interface, and the new music visual change.

### M5.8 — Notebook taste read

Reuse `read_notebook(user_id)` and the person-information read; add an extractor per M5.3. Current-user id from `read_current_user`.

### M5.9 — Localisation strings

Add the `music` button label to `intent_questions` in `UI_strings_english.ts`, `UI_strings_deutsch.ts`, and the `UI_strings_contract.ts` type. Conversation stays English; only the label is localised.

### M5.10 — New-tab link rendering

soundscapes.md requires suggestion links to open with `target="_blank"` and `rel="noopener noreferrer"` at the markdown-render layer. Confirm the renderer does this; small change if not.

## Build

### M5.11 — Music intent and button

Author `otis/intents/music.intent.md` (elicits listener habits and taste; the repertoire lives in the realm, not here; soft Music-page convention per M5.3). Register in `otis_prose_layers.ts`. Depends on M5.9.

### M5.12 — Music realm file

Author `otis/realms/music.realm.md` (frontmatter + body) from `misc/soundscape_ideas.md`. Includes a one-time collect of concrete lists and URLs (e.g. the SomaFM channel list with descriptions). Registry pickup is automatic. Update `otis/realms/README.md` Status.

### M5.13 — Soundscape side-call

Add the `request_soundscape` method: assemble realm body (M5.6) + taste (M5.8) + conversation excerpt as context; Haiku, no online, no tools; author the instruction prompt `thinking_visuals/prompts/soundscape.md`; fallback per M5.4. Depends on M5.3, M5.6, M5.7, M5.8.

### M5.14 — Music visual and wiring

Add the music visual per M5.1 and wire it to `request_soundscape`; render the suggestion with new-tab links (M5.10). Depends on M5.1, M5.7, M5.13.

### M5.15 — Tests and close

- Realm registry includes `music`; `read_realm` lists it.
- Side-call request is Haiku with no online tools; context folds realm body + taste + excerpt; null reply yields the fallback.
- `available_intents` includes `music`; button renders; label present in both locales.
- Catalog includes the music visual; overlay activates it and it invokes `request_soundscape`.
- `tsc`, `npm test`, `npm run build` green.

## Out of scope

- Overlay-level suggestion (M5.1 Option B) if Option A is chosen.
- Music-specific storage — none; the notebook is the single bridge.
- Online tools in any soundscape flow.
