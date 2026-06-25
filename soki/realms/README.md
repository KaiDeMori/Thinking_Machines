# soki/realms/ — behavioral realms (lazy-loaded "modes of being")

A **realm** is a transient stance layer — a *mode of being*, not a *body of knowing* —
layered into the prompt only while it's relevant, then dropped. Realms keep the
always-on core (`../Soki.md`) small. The core must stand alone and stay in character
with **zero** realms loaded; a realm only *enriches*, never *rescues* (so a missed or
failed load degrades to plain-good Soki, never to broken Soki).

## Naming  [decided]

A realm `X` is one of:

- `X.realm.md`     — a single prose file (the default; realms are pure prose)
- `X/X.realm.md`   — a folder, when the realm carries companion files; the entry
                     mirrors the folder name (no fixed sentinel file)

The identifier *is* the entry point; the `.realm.md` suffix marks the entry and sets it
apart from any companions. This mirrors the sibling layers (`../intents/*.intent.md`,
`../activities/*.activity.md`) and is deliberately our own convention — distinct from
Anthropic's code-bearing "skills".

## Loading  [leaning]

- App-state triggers (which intent is active, find-the-error running) → composed
  deterministically by the assembler.
- Conversation-only triggers (a turn toward something painful, a push for the answer)
  → Soki pulls the realm itself via a small `read_realm`-style tool. The round-trip
  folds into the thinking-time beat and stays **silent** — no "let me check my notes".

## Status

`[open]` — the first realms (`tender`, `scaffold_yield`) are authored in M2 alongside
the persona. Empty for now; the layout is real and committed.
