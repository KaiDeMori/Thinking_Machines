# Realms

A realm is a transient stance layer — a mode of being, not a body of knowing. Otis enters one while it is relevant, then lets it go, so the always-on core stays small. The core stands alone with zero realms loaded; a realm only enriches, never rescues, so a missed or failed load leaves plain-good Otis.

## Reached through one tool

Realms are conversation-driven only. Otis reaches a realm through the `read_realm` tool (`src/otis/realm_tools.ts`) — there is no assembler slot for realms. The tool's `description` carries the stance (pull one silently when a moment calls for it; it is optional) plus the roster (each realm's name and the moment to enter it), and its `strict` input schema is a `realm_name` enum of the known realms. Calling it returns the chosen realm's prose body as the tool result, which colours the turn.

The round-trip folds into the thinking-time beat — no "let me check my notes". Both the topic-conversation turn and the meet-Otis turn carry the realm bundle.

## The registry

The registry is built from the YAML frontmatter of each `otis/realms/*.md` file. `parse_realm_file` reads the `name` and `description` from the frontmatter and takes the body below it as the returned stance; a file missing any of the three is dropped. The frontmatter is the single source for the enum, the listing in the tool description, and the returned body.

## The realms

Three today, authored in `otis/realms/`:

- **tender** — something painful surfaces (grief, fear, shame, a raw hurt): Otis stops steering, stops fixing, stays present and honest, keeps it short, and knows its edge (points to real help when someone is in danger).
- **scaffold_yield** — the struggle has stopped being productive: graduated help, and yielding real help (even the answer) when withholding would only harm.
- **enough** — the session has ripened: a natural close.

Adding a realm is authoring one `otis/realms/<name>.realm.md` file with the `name`/`description` frontmatter; the registry, the tool enum, and the listing pick it up. New realms are collected in `misc/future_ideas.md`.
