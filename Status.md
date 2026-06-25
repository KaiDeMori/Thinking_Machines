# Status — the hand-over baton

> How to use and update this file: see `HandOver_protocol.md`.

## Where we are right now

**M0, M1, and the flow correction (FC1–FC5) are complete and verified**, and the **first M2 sweep** (the "clear the decks of placeholder text" pass — real intent layers, real welcome/explain/intro copy, real Topic titles) is done. The app walks the full journey end-to-end with draft autosave and crash-resume.

**M3 — the experience layer — is now well underway.** Three of its four pieces are built and verified:

- **Deferred reveal** (`conversation_page.ts`): the calm waiting area, fuzzy-timing copy (no countdown), the user-initiated **"Show me"** gate, reply **pre-rendered and cached** for an instant reveal, the locked "Go make a tea…" away invitation, and crash-resume of an interrupted turn.
- **Real theming**: `src/styles/theme_tokens.css` (light / dark / pastel palettes) + `app.css`, applied live via `data-theme` on the document root (`src/theme/theme_application.ts`), with an editable **Appearance** page in Configuration. ("Ancient style" is named in onboarding copy but deliberately not built — it falls back to the default.) App-wide submit shortcuts (Ctrl/Cmd+Enter) also landed.
- **Thinking visuals — first mode, end-to-end.** New `src/thinking_visuals/` module: a small **mode registry**, the **Window** visual (a calm, CSS-driven drifting sky), a **stage** that hosts the visual plus a per-turn **mode chooser**, and a **per-user remembered "last choice"** default. The sky's clouds drift while Soki thinks and **come to rest — pausing, fading, the sky brightening — when the reply is ready**: that settling *is* the ambient readiness cue (no ping, badge, or sound). Sky palettes are theme-aware; all motion is dropped under `prefers-reduced-motion`. The chooser stays **hidden while only one mode exists** (no lone-button placeholder); registering a second mode reveals it automatically. Styling in `src/styles/thinking_visuals.css`, wired into the waiting area in `conversation_page.ts`. `tsc`, `npm test` (49 tests), and `npm run build` all pass.

**Soundscapes / SFX is not a build task** — per `planning/soundscapes.md` the app makes **no sound of its own**; "soundscapes" means Soki *conversationally suggesting* external listening (soma.fm / Spotify / the user's own setup), which is persona/notebook work, not engineering.

Two onboarding screens (**meet-Soki**, **first-situation**) still show placeholder copy on purpose — they need live model calls / structured output and the mood images, which belong to **M4** (notebook seeding + the `user_situation` mood-flow). The **notebook** supersedes the old "character sheet" (only the `character_sheet` code field name remains, renamed when the notebook store is built in M4).

## Next step

**Continue the M3 thinking visuals — build the other two semantic modes** so the chooser becomes real:

- **Screen** — generative animation of important words from the conversation, animated and dissolving (mild engagement, keeps the mind near the topic).
- **Away** — Soki suggests leaving entirely; pairs with the locked "Go make a tea. I'll be here, and your thought will be waiting." copy. Note: that line currently lives **unconditionally** in the waiting area; when Away is built, move it so it belongs to the Away mode rather than every wait.

Each is just a new entry registered in `thinking_visual_modes.ts` (id + a hint icon + a `create()` returning a `Thinking_visual`). The chooser, the icon hint, the "default = previous turn's choice" persistence, and the thinking→ready settle are **already wired** and light up the moment a second mode exists. See `planning/thinking_time.md`. After that, the rest of M3 is polish.

Smaller threads, none a gate: persona is continuously refinable by hand (`Soki.md`, realms, intents); the small **realm code seam** (assembler realm slot + the `read_realm` tool) is still unwired.
