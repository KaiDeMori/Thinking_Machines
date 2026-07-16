# otis/realms/ — behavioral realms (lazy-loaded "modes of being")

A **realm** is a transient stance layer — a *mode of being*, not a *body of knowing* — layered into the prompt only while it's relevant, then dropped. Realms keep the always-on core (`../Otis.md`) small. The core must stand alone and stay in character with **zero** realms loaded; a realm only *enriches*, never *rescues* (so a missed or failed load degrades to plain-good Otis, never to broken Otis).

The stance/knowledge line is blurry, so this is a soft rule: a realm may lean toward carrying more knowledge and hints rather than a pure mode of being — the `soundscape` realm, a listening stance carrying a compact repertoire sketch, is one such — and that is only a *slight* exception, not a break from it.

## Naming

A realm `X` is a single prose file `X.realm.md` living directly in this folder — realms are pure prose. Discovery is flat: the loader gathers every top-level `*.realm.md` and does not scan subfolders, so a realm is one file, not a folder of companions. The `.realm.md` suffix marks the entry and mirrors the sibling layers (`../intents/*.intent.md`, `../activities/*.activity.md`) — deliberately our own convention, distinct from Anthropic's code-bearing "skills".

One exception: a realm gated behind a single dynamic topic — reachable only on that topic's intent turn, never through the base bundle and never in meet-Otis — lives in `dynamic/` instead. The base loader's non-recursion excludes it automatically; a second, equally flat glob scoped to that subfolder builds its own registry. See `../../planning/otis/realms/realms.md` (Gated realms) for the mechanism.

## Frontmatter

Each realm file opens with **YAML frontmatter** (the shape skill/agent files use) — `name` and `description` — followed by the prose body:

```
---
name: tender
description: something painful surfaces — grief, fear, shame, a hurt that's raw
---
# Realm — tender
…prose…
```

This is the **single source**: the registry parsed from it drives the `read_realm` argument enum, the when-to-reach listing woven into the tool description, and the body `read_realm` returns. The registry is assembled at build by a flat glob of this folder (`import.meta.glob`, eager), so dropping a well-formed `<name>.realm.md` here is the whole registration — it appears in all three at once, with no second authoring step and no list to maintain by hand. A file with missing frontmatter simply drops out of the registry (enrich, never rescue).

## Loading

Realms load **one way — Otis pulls them.** Otis reads the moment (a turn toward something painful, a push for the answer, a session gone ripe) and calls `read_realm` to pull the realm's **body**. The round-trip folds into the thinking-time beat and stays **silent** — no "let me check my notes". A realm is only ever conversation-driven (there is no deterministic, app-state realm — the only candidates for one, the active intent and a running activity, are already their own layers).

The realm listing and the reach-for-a-realm stance live **inside the `read_realm` tool** — realms are a pure tools concern, reached through the tool alone. Prompt composition stays clear of them.

## Status

The behavioral realms — `tender`, `scaffold_yield`, `enough` — are authored (continuous craft, refined by hand), alongside `pirates`, an in-vivo smoke-test realm kept in the roster to make a successful realm-pull unmistakable. The one gated realm, `clouds_in_the_sky`, kept in `dynamic/`, is authored too. `soundscape`, the listening stance (its deep repertoire split out to the `otis/soundscapes/` catalogue), is registered but stubbed — its build lands with M5, both the stance and the catalogue authored after. The `read_realm` loading seam is **built** (`src/otis/realm_tools.ts` builds the base registry from a flat build-time glob of this folder, a second gated registry from a flat glob of `dynamic/`, and a `build_realm_tool_bundle` factory over either, composed via `compose_tool_bundles`); the base bundle rides both the topic-conversation turn and meet-Otis, the gated bundle only its own intent's turn. See [../../planning/roadmap_and_milestones.md](../../planning/roadmap_and_milestones.md).
