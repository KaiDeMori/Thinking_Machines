# Soundscapes — M5 build plan

Status: preliminary. Decision M5.1 is unresolved; groundwork and build steps are sketched pending it. This is the milestone's main planning file — the roadmap points here. Design rationale is in `music/music_topic.md` and `music/soundscapes.md`; the realm mechanism is in `otis/realms/realms.md`. This doc covers what to build and in what order.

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

No API spike: there is no new API surface (see Reuse). The only open unknown is prompt quality, which is authoring, not an API question. Record the reuse in the milestone log.

## Decision (resolve first)

### M5.1 — Music visual placement

- Option A: dedicated world in the catalog, opt-in from the shelf like `away` and the cloud worlds. The suggestion shows only when the user selects it. Cost: one catalog entry plus a `create_*` that consumes `request_soundscape`. Reach is limited to users who pick it.
- Option B: overlay-level suggestion rendered over any selected visual. The suggestion always shows. Cost: more code, and it competes visually with the selected world.

The choice also fixes the trigger: with Option A the visual's activation is the trigger and no extra logic is needed; Option B needs an explicit one.

Recommendation: A.

## Settled

- Static fifth button; the goal-vs-subject axis-mix is accepted (`music/music_topic.md`).
- The music-topic turn keeps the app's global online availability; the soundscape flows use no online tools.
- Taste lookup: pass person information plus the Music page to the side-call, found by a soft "Music" title convention with a fallback to the other pages. Not a canonical-title dependency.
- Fallback: a static English line held in the side-call prompt asset. Suggestion text is Otis-facing and stays English; only the button label is localised.

## Groundwork

### M5.2 — Realm-body accessor

Add a read for the music realm body (e.g. `find_realm_body("music")` in `realm_tools.ts`) so the side-call does not index `realm_registry` ad hoc. `music` is a prose realm and sits in `realm_registry`; the online realm is the one split out.

### M5.3 — Context method

Add `request_soundscape()` to `Thinking_visual_context` and implement it in `build_thinking_visual_context`. Blast radius is small: visuals consume the context, so only the builder, the interface, and the new music visual change.

### M5.4 — Notebook taste read

Reuse `read_notebook(user_id)` and the person-information read. Pass person information plus the Music page (soft "Music" title convention, fallback to other pages) to the side-call. Current-user id from `read_current_user`.

### M5.5 — Localisation strings

Add the `music` button label to `intent_questions` in `UI_strings_english.ts`, `UI_strings_deutsch.ts`, and the `UI_strings_contract.ts` type. Conversation stays English; only the label is localised.

### M5.6 — New-tab link rendering

soundscapes.md requires suggestion links to open with `target="_blank"` and `rel="noopener noreferrer"` at the markdown-render layer. Confirm the renderer does this; small change if not.

## Build

### M5.7 — Music intent and button

Author `otis/intents/music.intent.md` (collects listener habits and taste; the repertoire lives in the realm, not here; soft Music-page convention per M5.4). Register in `otis_prose_layers.ts`. Depends on M5.5.

### M5.8 — Music realm file

Author `otis/realms/music.realm.md` (frontmatter + body) from `misc/soundscape_ideas.md`. Includes a one-time collect of concrete lists and URLs (e.g. the SomaFM channel list with descriptions). Registry pickup is automatic. Update `otis/realms/README.md` Status.

### M5.9 — Soundscape side-call

Add the `request_soundscape` method: assemble realm body (M5.2) + taste (M5.4) + conversation excerpt as context; Haiku, no online, no tools; author the instruction prompt `thinking_visuals/prompts/soundscape.md`; on a null or failed reply, show the static fallback line held in that prompt asset. Depends on M5.2, M5.3, M5.4.

### M5.10 — Music visual and wiring

Add the music visual per M5.1 and wire it to `request_soundscape`; render the suggestion with new-tab links (M5.6). Depends on M5.1, M5.3, M5.9.

### M5.11 — Tests and close

- Realm registry includes `music`; `read_realm` lists it.
- Side-call request is Haiku with no online tools; context folds realm body + taste + excerpt; null reply yields the fallback.
- `available_intents` includes `music`; button renders; label present in both locales.
- Catalog includes the music visual; overlay activates it and it invokes `request_soundscape`.
- `tsc`, `npm test`, `npm run build` green.

## Out of scope

- Overlay-level suggestion (M5.1 Option B) if Option A is chosen.
- Music-specific storage — none; the notebook is the single bridge.
- Online tools in any soundscape flow.
