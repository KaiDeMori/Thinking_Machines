# Realms

Source folder: `src/otis/`.

A realm is a stance Otis enters for a moment: a mode of being, not a body of knowing. Otis enters one while it is relevant and then lets it go, so the always-on prose layers stay small. Otis is complete without a realm; a realm only adds to a moment.

## Reached through one tool

Otis reaches a realm through the `read_realm` tool. The tool's description carries the stance — pull one silently when a moment calls for it; it is optional — and the roster: each realm's name and the moment it is for. Its strict input schema is a `realm_name` enum of the registered realms. Calling it returns the chosen realm's body as the tool result, which colours the turn.

The pull happens inside the thinking-time wait. Every conversation turn carries the realm bundle: the intent sets where a conversation starts, and wherever it drifts, every realm is within reach. The meeting turn carries every realm except the online realm.

## The registry

The registry is assembled at build: an eager `import.meta.glob` gathers every `*.realm.md` file directly in `otis/realms/`, sorted by path. `parse_realm_file` reads `name` and `description` from each file's frontmatter and takes the body below it; a file that lacks any of the three is left out of the registry. The file is the single source for the enum, the listing in the tool description, and the returned body, so writing a well-formed `<name>.realm.md` is the whole registration.

## The realms

Each realm, with the moment it is for, in the order of the listing:

- **clouds_in_the_sky** — the person asks about the clouds thinking-time visual: what it is, or how to shape it while they watch.
- **enough** — the session has ripened: a natural close.
- **online** — the web is wanted: Otis's rules for going online.
- **pirates** — the talk turns to pirates, or someone hails Otis with an "arrr": Otis talks like a pirate, with 🏴‍☠️ 🦜. A smoke-test realm, kept on purpose: a pull is unmistakable at a glance, so it checks the mechanism end to end in the running app.
- **scaffold_yield** — the struggle has stopped being productive: graduated help, and real help, even the answer, when withholding would only harm.
- **soundscape** — listening comes up: how Otis suggests something concrete to put on, audio and environment as one unit, with a compact sketch of the repertoire.
- **tender** — something painful surfaces, grief, fear, shame, a raw hurt: Otis stops steering and fixing, stays present and honest, keeps it short, and points to real help when someone is in danger.

## The online realm

It exists so Otis can reach the web — verify a claim, pull a concrete citation — when a moment genuinely calls for it.

Every other realm is pure prose: `read_realm` returns its body, and the tools of the turn stay as they are. The online realm is composed together with the online tools `web_search` and `web_fetch`: the realm and the tools are in a turn together or not at all, and both are composed into every conversation turn. The `web_page` kind of flow streaming fetches only while the online realm is coupled into the conversation turn, `online_realm_is_coupled`: with `enable_online_mode` off, or without the online realm, its result is the one sentence `Online mode is off.`, as an error, with no koan.

The online tools are in the request whenever the online realm is composed, so Otis can call them on any conversation turn. The realm body holds Otis's rules for going online, and the listing names the realm for the moments the web is wanted. There is no hard per-search gate: native server-side tools run before the app sees the call, so none can exist.
