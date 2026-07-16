# Soundscapes — M5 build plan

Status: groundwork (M5.1–M5.5) and the build cluster (M5.6–M5.9) built and green; M5.10 closes; authoring follows. This is the milestone's main planning file — the roadmap points here. Design rationale is in `soundscapes/write_side.md` and `soundscapes/read_side.md`; the realm mechanism is in `otis/realms/realms.md`. This doc covers what to build and in what order.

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

## What's done (M5.1–M5.5)

The groundwork is built and green. M5.6–M5.9 consume these, already in place:

- `find_realm_body(name): string | null` (`realm_tools.ts`) — a realm's body from the registry, or `null`.
- `request_soundscape(): Promise<string>` on `Thinking_visual_context`, implemented in `build_thinking_visual_context` (`thinking_visual_content.ts`) as a fallback-returning stub — M5.8 fills it, M5.9 calls it.
- `read_listener_taste(): Promise<string>` (`thinking_visual_content.ts`) — person information + the `Listening` notebook page (falling back to other pages), `""` when empty.
- The `soundscape` `intent_questions` label in all three locales (EN "How about music?", DE "Wie wär's mit Musik?").
- `render_markdown_to_safe_html` (`src/markdown/render_markdown.ts`) now adds `target="_blank"` + `rel="noopener noreferrer"` to links.

## Build

M5.6–M5.9 are built and green, on stub content exactly as specified below; M5.10 (tests and close) and authoring remain.

### M5.6 — Soundscape intent and button (built)

In `otis_prose_layers.ts`: add `import soundscape_intent_layer from "../../otis/intents/soundscape.intent.md?raw"`, add `"soundscape"` to the `Intent_id` union, and append `{ intent_id: "soundscape", intent_layer: soundscape_intent_layer }` to `available_intents` (the fifth entry, after `discuss`). `find_intent_by_id` then resolves it via `known_intents`, and `topic_start_page.ts` renders the button automatically (label from `intent_questions.soundscape`, already in place). No change to `prompt_box.ts`: the soundscape turn falls through to the default `realm_tool_bundle`, and the soundscape realm is reachable because it is a base realm. Create `otis/intents/soundscape.intent.md` as a raw-prose stub (one placeholder line; intent files carry no frontmatter).

### M5.7 — Soundscape realm file (built)

Create `otis/realms/soundscape.realm.md`: frontmatter `name: soundscape` plus a `description` (the when-to-reach line the `read_realm` listing shows main-Otis), and a non-empty placeholder body — `parse_realm_file` drops a file missing any of name/description/body, so the stub must be complete. The base glob then registers it automatically, so `read_realm` lists it and `find_realm_body("soundscape")` returns the body. Add `soundscape` to the roster in `otis/realms/README.md` Status (noted as stubbed). The real description and repertoire are authored later.

### M5.8 — Soundscape side-call (built)

Fill `request_soundscape` in `build_thinking_visual_context` (it returns the fallback today). Compose the context from labelled sections — the repertoire (`find_realm_body("soundscape")`), the listener (`read_listener_taste()`), and the current conversation (`read_conversation_excerpt`) — dropping empty ones; if all are empty, return the fallback without a call. Otherwise `request_side_call({ model: auxiliary_model, instruction: soundscape_instruction, context, max_tokens })` (a small budget, ~200); return the trimmed reply, or the fallback on null/empty (never throws). Add `import soundscape_instruction from "./prompts/soundscape.md?raw"` and create that file as a stub whose brief is: one suggestion naming both audio and environment, one or two sentences, a link when the repertoire offers one, fitting the conversation's mood.

### M5.9 — Soundscape visual (built)

Add `src/thinking_visuals/visuals/soundscape.ts` with `create_soundscape(context): Active_thinking_visual`, modelled on `away.ts`: on `start()` call `context.request_soundscape()` and, guarding against `dispose`, set a container's `innerHTML = render_markdown_to_safe_html(suggestion)` (links open in a new tab via the renderer); `finish()` / `dispose()` mirror `away`. Add `styles/soundscape.css` for the centred suggestion (model on `away.css`). Register in `thinking_visual_catalog.ts`: `{ id: "soundscape", world_id: "soundscape", hint_icon: "🎧", accessible_name: "Soundscape", create: create_soundscape }`. The shelf surfaces it automatically — a world outside the cloud switch hits the shelf's `default` case, one button with the `Mode_placeholder` image and the accessible name, exactly like `away`; no thumbnail or custom-style wiring. Depends on M5.8.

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
