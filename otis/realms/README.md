# otis/realms/ — behavioral realms (lazy-loaded "modes of being")

A **realm** is a transient stance layer — a *mode of being*, not a *body of knowing* — layered into the prompt only while it's relevant, then dropped. Realms keep the always-on core (`../Otis.md`) small. The core must stand alone and stay in character with **zero** realms loaded; a realm only *enriches*, never *rescues* (so a missed or failed load degrades to plain-good Otis, never to broken Otis).

## Naming  [decided]

A realm `X` is one of:

- `X.realm.md`     — a single prose file (the default; realms are pure prose)
- `X/X.realm.md`   — a folder, when the realm carries companion files; the entry mirrors the folder name (no fixed sentinel file)

The identifier *is* the entry point; the `.realm.md` suffix marks the entry and sets it apart from any companions. This mirrors the sibling layers (`../intents/*.intent.md`, `../activities/*.activity.md`) and is deliberately our own convention — distinct from Anthropic's code-bearing "skills".

## Frontmatter  [decided]

Each realm file opens with **YAML frontmatter** (the shape skill/agent files use) — `name` and `description` — followed by the prose body:

```
---
name: tender
description: something painful surfaces — grief, fear, shame, a hurt that's raw
---
# Realm — tender
…prose…
```

This is the **single source**: the registry parsed from it drives the `read_realm` argument enum, the when-to-reach listing woven into the tool description, and the body `read_realm` returns. Add a realm file and it appears in all three at once — no second authoring step. A file with missing frontmatter simply drops out of the registry (enrich, never rescue).

## Loading  [decided]

Realms load **one way — Otis pulls them.** There is no app-state trigger and no assembler realm slot (that was a phantom; its only real examples — the active intent, find-the-error running — are already the intent and activity layers). Otis reads the moment (a turn toward something painful, a push for the answer, a session gone ripe) and calls `read_realm` to pull the realm's **body**. The round-trip folds into the thinking-time beat and stays **silent** — no "let me check my notes".

The realm listing and the reach-for-a-realm stance live **inside the `read_realm` tool**, not in the system prompt and not in the assembler — realms are a pure tools concern, so nothing about them touches prompt composition.

## Status

The first realms — `tender`, `scaffold_yield`, `enough` — are authored (continuous craft, refined by hand). The `read_realm` loading seam is **built** (`src/otis/realm_tools.ts` + the `compose_tool_bundles` seam); it rides both the topic-conversation turn and meet-Otis. See [../../planning/roadmap_and_milestones.md](../../planning/roadmap_and_milestones.md).
