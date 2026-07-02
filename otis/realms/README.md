# otis/realms/ — behavioral realms (lazy-loaded "modes of being")

A **realm** is a transient stance layer — a *mode of being*, not a *body of knowing* — layered into the prompt only while it's relevant, then dropped. Realms keep the always-on core (`../Otis.md`) small. The core must stand alone and stay in character with **zero** realms loaded; a realm only *enriches*, never *rescues* (so a missed or failed load degrades to plain-good Otis, never to broken Otis).

## Naming  [decided]

A realm `X` is one of:

- `X.realm.md`     — a single prose file (the default; realms are pure prose)
- `X/X.realm.md`   — a folder, when the realm carries companion files; the entry mirrors the folder name (no fixed sentinel file)

The identifier *is* the entry point; the `.realm.md` suffix marks the entry and sets it apart from any companions. This mirrors the sibling layers (`../intents/*.intent.md`, `../activities/*.activity.md`) and is deliberately our own convention — distinct from Anthropic's code-bearing "skills".

## Loading  [decided]

Realms load **one way — Otis pulls them.** There is no app-state trigger and no assembler realm slot (that was a phantom; its only real examples — the active intent, find-the-error running — are already the intent and activity layers). A **small always-on realm map** (what realms exist + when to reach for one) rides in the system context; Otis reads the moment (a turn toward something painful, a push for the answer, a session gone ripe) and calls `read_realm` to pull the realm's **body**. The round-trip folds into the thinking-time beat and stays **silent** — no "let me check my notes".

## Status

The first realms — `tender`, `scaffold_yield`, `enough` — are authored (continuous craft, refined by hand). The `read_realm` loading seam is M4's remaining build (see [../../planning/roadmap_and_milestones.md](../../planning/roadmap_and_milestones.md)).
