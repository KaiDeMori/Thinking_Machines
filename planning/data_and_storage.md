# Data & storage

What we store, and where it lives. All client-side (see [technology.md](technology.md)).

## The data model

- **Character sheet**  [decided] — one **per user**. The persistent "model of the user": what they know, where they come from, interests, how they like to think, listening habits, and **voice-calibration** hints (see [soki_persona.md](soki_persona.md)). **First seeded during onboarding** — a short *meet-Soki* conversation that a structured-output call turns into the initial sheet; it starts thin and grows over time across all sessions, so onboarding only has to *start* it, never complete it (see [new_user_onboarding.md](new_user_onboarding.md)).
- **Topics**  [decided] — per-discourse working notes. A Topic holds the notes for one concrete thing the user is thinking/learning/talking about. There is a shelf of **Topics** and **at most one active Topic**, named by a small **active-Topic pointer** (zero or one). A Topic is never "ended" or "completed" — it is either the active one or sits on the shelf. Starting a new Topic, or *continuing* one from Home, sets the pointer; *Back to Home* clears it (the Topic stays on the shelf). On app-open a set pointer resumes straight into the conversation; otherwise the user lands on Home. See [application_flow.md](application_flow.md).
- **`user_situation`**  [decided] — the user's *real-world* setting, distinct from the model's token context (named literally to avoid overloading "context"). Stored as reusable **presets** ("scenes"). **For now each preset is `{ location, description }`** — a location plus a short description (calm, noisy, …); richer fields can come later. Location is an important attribute, not the identity. At least one preset is required to start. Presets are created during onboarding **and any time later**, via a standalone **mood-select** flow that depends only on the *persisted* sheet (not on the onboarding conversation), so a returning user can add a scene without redoing onboarding (see [new_user_onboarding.md](new_user_onboarding.md)). At Topic start the active preset defaults to the most-likely one, shown prominently and changeable in one tap (see [interaction_loop.md](interaction_loop.md)). Feeds soundscape and tone choices (see [soundscapes.md](soundscapes.md)).
- **Structured store**  [decided] — citations and cached online resources, kept in a structured form for reuse and fact-checking (see [model_providers.md](model_providers.md) and [documents.md](documents.md)).

## Where it lives  [decided]

- **localStorage** — small config only (nickname, language, provider settings, current visual mode, the **active-Topic pointer**, the in-progress prompt draft). Synchronous, string-only, ~5 MB.
- **IndexedDB** — everything heavy: conversation/Topic history, uploaded documents, cached resources, citations. This is the "browser DB" from the seed doc.

Keep the boundary explicit so it never gets muddled: *small config → localStorage; everything else → IndexedDB.*

## Context-window strategy  [decided]

- **1BFC** — "one big-fat context". Opus 4.8 has a **1M** window, so the whole conversation just fits. This is the default and, in practice, all we need.
- When a conversation eventually grows too large, lean on Anthropic's **server-side compaction** (beta). See [model_providers.md](model_providers.md).

## Users  [decided]

On start, either a user is already "logged in" or we ask for a **nickname**. This is **personalisation, not security** — no auth, no protection. It exists so friends and family can share one browser and each keep their own character sheet and Topics. The nickname is freely chosen.

## Backup / restore  [decided]

Provide a one-click export of **all** relevant data + config into a downloadable **zip**, and a matching restore. Use a JS zip library (the "Imaginer" app already does this — reuse that approach). This covers device switching and plain backups.
