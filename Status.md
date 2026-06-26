# Status — the hand-over baton

> How to use and update this file: see `HandOver_protocol.md`.

## Where we are right now

**M0, M1, and the flow correction (FC1–FC5) are complete and verified**, and the **first M2 sweep** (the "clear the decks of placeholder text" pass — real intent layers, real welcome/explain/intro copy, real Topic titles) is done. The app walks the full journey end-to-end with draft autosave and crash-resume.

**M3 — the experience layer — is now well underway.** Three of its four pieces are built and verified:

- **Deferred reveal** (`conversation_page.ts`): the calm waiting area, fuzzy-timing copy (no countdown), the user-initiated **"Show me"** gate, reply **pre-rendered and cached** for an instant reveal, the locked "Go make a tea…" away invitation, and crash-resume of an interrupted turn.
- **Real theming**: `src/styles/theme_tokens.css` (light / dark / pastel palettes) + `app.css`, applied live via `data-theme` on the document root (`src/theme/theme_application.ts`), with an editable **Appearance** page in Configuration. ("Ancient style" is named in onboarding copy but deliberately not built — it falls back to the default.) App-wide submit shortcuts (Ctrl/Cmd+Enter) also landed.
- **Thinking visuals — clouds in the sky, end-to-end.** New `src/thinking_visuals/` module laid out as a clean acyclic graph — a contract leaf (`thinking_visual.ts`), the registry (`thinking_visual_catalog.ts` — the one place to add a visual), the host (`thinking_visual_overlay.ts`), and the visuals themselves under `visuals/`. Each visual is **opt-in** and **fills the viewport**, moving through three phases — **start** (an instant frame, no IO), **run** (the wait; the only place slow work like a Haiku call lives), **finish** (the reply arrived → transition to a rest state). The one built visual, **clouds in the sky** (`visuals/clouds_in_the_sky.ts`), fades in and drifts while Otis thinks, then **clears — clouds dissolving, sky brightening — when the reply arrives**: that clearing *is* the ambient readiness cue (no ping/badge/sound), and the bottom-centre **"Show me"** appears with it. The **overlay** (`thinking_visual_overlay.ts`) owns the full-viewport scene, **ESC** (purely visual — no conversation-state change), and the single shared reveal; the page shows **icon-only buttons** to step into a visual (always same place/order, **no remembered default**). While a visual is open the rest of the page is made `inert` and focus moves to the reveal (keyboard/AT). A shared **quick Haiku call** (`src/anthropic/quick_haiku_call.ts`, pinned to `otis_quick_haiku_model_id`, "not Otis's voice", degrades gracefully) is in place as **groundwork** for the visuals that need content. Theme-aware sky; `prefers-reduced-motion` drops all motion. Reviewed by a 5-dimension adversarial pass (6 findings fixed). `tsc`, `npm test` (52 tests), and `npm run build` all pass. **Pending: a human check of how the sky actually feels.**

**Flow polish around the visuals:** sending from Topic Start now **leaves for the conversation page immediately** (it persists the turn and hands off; the conversation page runs it, so the request fires exactly once); the **composer is hidden while Otis thinks or a reply waits**, returning only after reveal; and a **dev-only artificial thinking delay** (`src/dev/artificial_thinking_delay.ts` — Haiku-only, never in a production build) lets the wait be experienced while developing on the fast model.

**Soundscapes / SFX is not a build task** — per `planning/soundscapes.md` the app makes **no sound of its own**; "soundscapes" means Otis *conversationally suggesting* external listening (soma.fm / Spotify / the user's own setup), which is persona/notebook work, not engineering.

Two onboarding screens (**meet-Otis**, **first-situation**) still show placeholder copy on purpose — they need live model calls / structured output and the mood images, which belong to **M4** (notebook seeding + the `user_situation` mood-flow). The **notebook** supersedes the old "character sheet" (only the `character_sheet` code field name remains, renamed when the notebook store is built in M4).

## Next step

**Continue the M3 thinking visuals — build the other two visuals.** Each is just a new file in `thinking_visuals/visuals/` plus one entry in `thinking_visual_catalog.ts` (id + hint icon + a `create()` returning an `Active_thinking_visual` with start/run/finish/stop):

- **Animated typography** — important words from the conversation, animated and dissolving over the plain theme background (in the theme's own font and colours). Its **run** phase asks the shared **quick Haiku call** for the salient words.
- **Away** — minimal: the theme background plus a short, gentle suggestion to leave. It should **own the "Go make a tea…" line** that currently shows unconditionally in the waiting area (move it into Away when built). Later it personalizes via a prepared **`away_hints.md`** + the quick Haiku call (location + character sheet) — the architecture is ready, but the data arrives with **M4** (notebook + `user_situation`).

The overlay, the start/run/finish lifecycle, ESC, the shared "Show me", and the quick-Haiku helper are **already wired** — a new visual just registers and works. See `planning/thinking_time.md`. After that, the rest of M3 is polish.

Also pending: `planning/Nomenclature.md` still has stale thinking-visual entries (`thinking visual mode`, `mode registry`, `thinking visual stage`, `last choice`, `thinking visual phase`, `Window`) describing deleted code — prune to match the new vocabulary.

Smaller threads, none a gate: persona is continuously refinable by hand (`Otis.md`, realms, intents); the small **realm code seam** (assembler realm slot + the `read_realm` tool) is still unwired.
