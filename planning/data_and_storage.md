# Data & storage

What we store, and where it lives. All client-side (see [technology.md](technology.md)).

## The data model

- **Notebook**  [decided] — one **per user**: a small, app-owned set of named markdown **subject pages** (a page map; full design in [notebook.md](notebook.md)). A page holds the *depth* of a subject the user keeps returning to. The notebook has **no reserved or special pages** — Otis's read of the person is a separate thing (next bullet). Otis maintains the notebook through narrow `notebook_*` tools; the page titles ride in `user_context` every Topic, bodies on demand (see [prompt_composition.md](prompt_composition.md)).
- **Person information**  [decided] — one **per user**, kept **outside** the notebook: Otis's persistent, honest read of the person, a single markdown string under the heading **`Who I'm thinking with`**, kept lean — where they come from, their interests, **what they already know and roughly how well across the fields that come up** (their level — expert here, a beginner there), how they like to think, listening habits, and **voice-calibration** hints (see [what_is_Otis.md](what_is_Otis.md)). It holds the **map** of what they know; the *depth* of any one subject accretes on its own notebook page. It is **born at meet-Otis**: created empty as the conversation opens, and at the wrap Otis writes its first sense of the person by its own hand via `person_information_write` — the same write it uses ever after; it starts empty and grows over all sessions, so onboarding only has to *start* it, never complete it (see [new_user_onboarding.md](new_user_onboarding.md)). Its full content rides in `user_context` every prompt (see [prompt_composition.md](prompt_composition.md)).
- **Topics**  [decided] — per-discourse working notes. A Topic holds the notes for one concrete thing the user is thinking/learning/talking about. There is a shelf of **Topics** and **at most one active Topic**, named by a small **active-Topic pointer** (zero or one). A Topic is never "ended" or "completed" — it is either the active one or sits on the shelf. Starting a new Topic, or *continuing* one from Home, sets the pointer; *Back to Home* clears it (the Topic stays on the shelf). On app-open a set pointer resumes straight into the conversation; otherwise the user lands on Home. See [application_flow.md](application_flow.md).
- **Conversations persist — always**  [decided] — every conversation with Otis is kept in full, turn by turn, persist-early, no exceptions: Topic turns in their Topic record, and conversations *outside* the Topic loop (meet-Otis) in their own per-user record. A transcript never lives only in memory — the user's words are never lost, and the kept record is what makes real human testing and debugging possible at all.
- **Structured store**  [decided] — citations and cached online resources, kept in a structured form for reuse and fact-checking (see [model_providers.md](model_providers.md) and [documents.md](documents.md)).

## Where it lives  [decided]

- **localStorage** — small config only (name, language, provider settings), plus **per-user session state**: the **active-Topic pointer** and the in-progress prompt draft, kept in a small `session_state` blob **keyed by `user_id`** (`thinking_machines.session_state.<user_id>`, owned by `session_state_store`) so nothing bleeds across the people who share one browser. Synchronous, string-only, ~5 MB. Synchronous matters here: the pointer is read at app-open before any async work, and the draft must not lose the last keystrokes to a crash.
- **IndexedDB** — everything heavy: the **notebook** (its own `notebooks` object store, one record per user keyed by `user_id` — the subject pages), the **person information** (its own `person_information` object store, one record per user keyed by `user_id` — the `Who I'm thinking with` string), conversation/Topic history, out-of-Topic conversations (meet-Otis), uploaded documents, cached resources, citations. This is the "browser DB" from the seed doc.

Keep the boundary explicit so it never gets muddled: *small config → localStorage; everything else → IndexedDB.*

## Context-window strategy  [decided]

- **1BFC** — "one big-fat context". Opus 4.8 has a **1M** window, so the whole conversation just fits. This is the default and, in practice, all we need.
- When a conversation eventually grows too large, lean on Anthropic's **server-side compaction** (beta). See [model_providers.md](model_providers.md).

## Users  [decided]

On start, either a user is already "logged in" or we ask for a **name**. This is **personalisation, not security** — no auth, no protection. It exists so friends and family can share one browser and each keep their own notebook and Topics. The name is freely chosen, and we leave what it means to the user.

Everything per-user is keyed by `user_id`, including the **session state** above. So **switching users lands calmly on Home while each user keeps their own** active Topic and draft — a switch preserves them rather than clearing them, and a freshly-created user simply has an empty namespace (the previous person's live Topic can never bleed in). A returning user's set pointer resumes their conversation on the next app-open.

## Backup / restore  [decided]

Provide a one-click export of **all** relevant data + config into a downloadable **zip**, and a matching restore. Use a JS zip library (the "Imaginer" app already does this — reuse that approach). This covers device switching and plain backups.
