# Realms

A realm is a transient stance layer — a mode of being, not a body of knowing. Otis enters one while it is relevant, then lets it go, so the always-on core stays small. The core stands alone with zero realms loaded; a realm only enriches, never rescues, so a missed or failed load leaves plain-good Otis.

## Reached through one tool

Realms are conversation-driven only. Otis reaches a realm through the `read_realm` tool (`src/otis/realm_tools.ts`) — there is no assembler slot for realms. The tool's `description` carries the stance (pull one silently when a moment calls for it; it is optional) plus the roster (each realm's name and the moment to enter it), and its `strict` input schema is a `realm_name` enum of the known realms. Calling it returns the chosen realm's prose body as the tool result, which colours the turn.

The round-trip folds into the thinking-time beat — no "let me check my notes". The meet-Otis turn always carries the base realm bundle; the conversation turn carries the base bundle too, except on the one intent gated to a wider roster (see Gated realms below).

## The registry

The registry is assembled at build: a flat glob (`import.meta.glob`, eager) gathers every `*.realm.md` file directly in `otis/realms/` — no subfolder scan — and `parse_realm_file` reads the `name` and `description` from each file's frontmatter and takes the body below it as the returned stance; a file missing any of the three is dropped. The frontmatter is the single source for the enum, the listing in the tool description, and the returned body. Because discovery is a build-time glob, authoring a well-formed `<name>.realm.md` is the whole registration — nothing lists the realms by hand.

## Gated realms — reachable only on one intent's turn

A gated realm is never offered in an ordinary conversation or in meet-Otis — it is reachable only on the one intent's turn that unlocks it. Its file lives in `otis/realms/dynamic/` rather than directly in `otis/realms/`, so the base glob's non-recursion excludes it from the base registry automatically, with no exclude-list to maintain; a second, equally flat glob scoped to that subfolder builds its own registry. `build_realm_tool_bundle(registry)` (`src/otis/realm_tools.ts`) is the factory behind both bundles: the conversation turn composes the union of the base and gated registries only when the matching intent is selected, the base registry alone otherwise.

The one gated realm today is `clouds_in_the_sky`, kept in `otis/realms/dynamic/`, unlocked only on the `clouds_in_the_sky` intent's turn — reached through the one earned intent button (see `experience/thinking_visuals.md`). There is exactly one, and none is anticipated; the `dynamic/` folder is named after the seam gating it, not as a home for a growing family.

## The base realms

Five today, authored directly in `otis/realms/` — three behavioral stances, one listening-stance realm, and one in-vivo smoke-test realm:

- **tender** — something painful surfaces (grief, fear, shame, a raw hurt): Otis stops steering, stops fixing, stays present and honest, keeps it short, and knows its edge (points to real help when someone is in danger).
- **scaffold_yield** — the struggle has stopped being productive: graduated help, and yielding real help (even the answer) when withholding would only harm.
- **enough** — the session has ripened: a natural close.
- **soundscape** — the listening stance: how Otis suggests something concrete to put on elsewhere (audio + environment as one unit, handed over), plus a compact repertoire sketch — the families and a handful of named anchors. Pulled when listening comes up. It carries a little more than a pure stance — a soft exception to the line above, not the structural one the online realm makes by coupling tools. The deep, link-bearing repertoire is not here: it lives in `otis/soundscapes/repertoire/` (one file per source, assembled at build by `src/otis/soundscape_repertoire.ts`), the catalogue the soundscape thinking-time side-call attaches to its Haiku call. The realm itself is reached only through `read_realm`. Fully offline: it couples no tools.
- **pirates** — an in-vivo smoke-test realm: Otis talks like a pirate (with 🏴‍☠️ 🦜) when nautical topics surface. Kept on purpose — a successful realm-pull is then unmistakable at a glance, so it doubles as a live check that the mechanism works end to end.

Adding a base realm is authoring one `otis/realms/<name>.realm.md` file with the `name`/`description` frontmatter; the registry, the tool enum, and the listing pick it up. A gated realm follows the same shape, one folder over (see Gated realms above). New realms are collected in `misc/future_ideas.md`.

## The online realm — the one realm that carries tools

Every realm above is pure prose: `read_realm` returns a stance body and the toolset is untouched. The online realm is the exception, and the only one of its kind. It exists so Otis can reach the web — verify a claim, pull a concrete citation — when a moment genuinely calls for it, while an ordinary conversation stays fully offline.

It is coupled: composing it into a turn contributes both the realm entry (so `read_realm` lists it and returns its ground-rules body) and the native `web_search` / `web_fetch` tool specs into the request. The two travel together — the tools are never present without the rules, and the rules never appear without the tools. The whole coupling is gated by the `enable_online_mode` config flag (default `true`, not exposed in the interface; see `platform/model_providers.md`).

Because the tools sit in the request whenever the coupling is composed, reading the realm is Otis's self-cue to engage online mode and re-read its rules — not a hard gate; Otis could, in principle, search without reading it first. The discipline is soft-prose in the body: go online only when the person asks or wants a citation, ask first, and stay in the conversation otherwise. There is no hard per-search gate — native server-side tools execute before the app sees the call, so one cannot exist. Online turns run on a Sonnet/Opus model (`Online_model_id`); Haiku cannot carry these tools.
