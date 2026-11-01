# Realms

A realm is a stance Otis enters for a moment, a mode of being rather than a body of knowing: the decisions that span several files.
Otis is complete without a realm; one adds to a moment and is let go after it, so the always-on prose layers stay small.

## One tool

Otis reaches a realm through the `read_realm` tool, whose description carries the stance, pull one silently when a moment calls for it, and the roster, each realm with the moment it is for.
The tool returns the realm's body as its result, which colours the turn, so a realm costs nothing on the turns that do not need it.
Each conversation turn carries the tool: the intent sets where a conversation starts, and wherever it drifts, each realm is within reach.

## The registry

A realm is one file in `otis/realms/`, with its name and description in the frontmatter and its body below, gathered at build.
The file is the single source of the tool's enum, its listing and the returned body, so writing a well-formed `<name>.realm.md` is the whole registration, and a file that lacks name, description or body is left out.

## The realms

In the order of the listing:

- `enough`: the session has ripened, a natural close
- `online`: the web is wanted, Otis's rules for going online
- `pirates`: the talk turns to pirates; a smoke-test realm kept on purpose, since a pull is unmistakable at a glance and checks the mechanism end to end in the running app
- `scaffold_yield`: the struggle has stopped being productive, so graduated help, and the answer itself when withholding would only harm
- `soundscape`: listening comes up, something concrete to put on, audio and environment as one unit
- `tender`: something painful surfaces, so Otis stops steering and fixing, stays present, keeps it short, and points to real help when someone is in danger

## The online realm

The online realm exists so Otis can reach the web when a moment calls for it, to verify a claim or pull a citation.
It is the one realm coupled with tools: the native web search and the custom web fetch are in a turn together with it or not at all, while online mode is on.
The meeting turn carries each realm except the online one, so a meeting makes no request to the web.
A native tool runs on the provider's servers before the app sees the call, so there is no per-search gate in the app; the rules for going online live in the realm's body alone.
