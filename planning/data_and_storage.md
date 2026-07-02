# Data & storage

What we store, and where it lives. All client-side (see [technology.md](technology.md)).

## The data model

- **Notebook**  [decided] — one **per user**: Otis's own honest read of the person, kept as a small set of named markdown **pages** (an app-owned page map; full design in [otis_notebook.md](otis_notebook.md)). Its reserved page **`Who I'm thinking with`** is the persistent "model of the user" (this is the former "character sheet"): what they know, where they come from, interests, how they like to think, listening habits, and **voice-calibration** hints (see [what_is_Otis.md](what_is_Otis.md)). The reserved page is **born at meet-Otis**: it is created empty as the conversation opens, and at the wrap Otis writes its first sense of the person into it by its own hand — the same `notebook_*` write it uses ever after; it starts empty and grows over time across all sessions, so onboarding only has to *start* it, never complete it (see [new_user_onboarding.md](new_user_onboarding.md)). Otis maintains the notebook through narrow `notebook_*` tools; the reserved page rides in `user_context` every Topic (see [prompt_composition.md](prompt_composition.md)).
- **Topics**  [decided] — per-discourse working notes. A Topic holds the notes for one concrete thing the user is thinking/learning/talking about. There is a shelf of **Topics** and **at most one active Topic**, named by a small **active-Topic pointer** (zero or one). A Topic is never "ended" or "completed" — it is either the active one or sits on the shelf. Starting a new Topic, or *continuing* one from Home, sets the pointer; *Back to Home* clears it (the Topic stays on the shelf). On app-open a set pointer resumes straight into the conversation; otherwise the user lands on Home. See [application_flow.md](application_flow.md).
- **Conversations persist — always**  [decided] — every conversation with Otis is kept in full, turn by turn, persist-early, no exceptions: Topic turns in their Topic record, and conversations *outside* the Topic loop (meet-Otis now; situation-creation with M5) in their own per-user record. A transcript never lives only in memory — the user's words are never lost, and the kept record is what makes real human testing and debugging possible at all.
- **`user_situation`**  [parked] — **the situation/mood mechanism is scratched for now** (location proved a leaky, culture-specific proxy for the person's *communication situation*; a revival would be a lightweight per-session **emoji-mood tap or a tool Otis calls**, not a managed preset list — and a *hint, not a gate*). The storage/assembler plumbing stays **dormant** (null → omitted); nothing writes it today. *Original intent, kept for reference:* the user's *real-world* setting, distinct from the model's token context (named literally to avoid overloading "context"). Stored as reusable **presets** ("scenes"). **For now each preset is `{ location, description }`** — a location plus a short description (calm, noisy, …); richer fields can come later. Location is an important attribute, not the identity. At least one preset is required to start. Presets are created during onboarding **and any time later**, via a standalone **mood-select** flow that depends only on the *persisted* notebook (not on the onboarding conversation), so a returning user can add a scene without redoing onboarding (see [new_user_onboarding.md](new_user_onboarding.md)). At Topic start the active preset defaults to the most-likely one, shown prominently and changeable in one tap (see [interaction_loop.md](interaction_loop.md)). Feeds soundscape and tone choices (see [soundscapes.md](soundscapes.md)).
- **Structured store**  [decided] — citations and cached online resources, kept in a structured form for reuse and fact-checking (see [model_providers.md](model_providers.md) and [documents.md](documents.md)).

## Where it lives  [decided]

- **localStorage** — small config only (name, language, provider settings), plus **per-user session state**: the **active-Topic pointer** and the in-progress prompt draft, kept in a small `session_state` blob **keyed by `user_id`** (`thinking_machines.session_state.<user_id>`, owned by `session_state_store`) so nothing bleeds across the people who share one browser. Synchronous, string-only, ~5 MB. Synchronous matters here: the pointer is read at app-open before any async work, and the draft must not lose the last keystrokes to a crash.
- **IndexedDB** — everything heavy: the **notebook** (its own `notebooks` object store, one record per user keyed by `user_id` — the `Who I'm thinking with` reserved page plus any dynamic pages), conversation/Topic history, out-of-Topic conversations (meet-Otis; later situation-creation), uploaded documents, cached resources, citations. This is the "browser DB" from the seed doc. *(The former `character_sheet` — the model-of-the-user — moves out of the `user_profiles` store and becomes the notebook's reserved page; `user_situation` stays on the user profile.)*

Keep the boundary explicit so it never gets muddled: *small config → localStorage; everything else → IndexedDB.*

## Context-window strategy  [decided]

- **1BFC** — "one big-fat context". Opus 4.8 has a **1M** window, so the whole conversation just fits. This is the default and, in practice, all we need.
- When a conversation eventually grows too large, lean on Anthropic's **server-side compaction** (beta). See [model_providers.md](model_providers.md).

## Users  [decided]

On start, either a user is already "logged in" or we ask for a **name**. This is **personalisation, not security** — no auth, no protection. It exists so friends and family can share one browser and each keep their own notebook and Topics. The name is freely chosen, and we leave what it means to the user.

Everything per-user is keyed by `user_id`, including the **session state** above. So **switching users lands calmly on Home while each user keeps their own** active Topic and draft — a switch preserves them rather than clearing them, and a freshly-created user simply has an empty namespace (the previous person's live Topic can never bleed in). A returning user's set pointer resumes their conversation on the next app-open.

## Backup / restore  [decided]

Provide a one-click export of **all** relevant data + config into a downloadable **zip**, and a matching restore. Use a JS zip library (the "Imaginer" app already does this — reuse that approach). This covers device switching and plain backups.
