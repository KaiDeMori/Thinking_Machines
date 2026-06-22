# Collaboration conventions (parked)

Extracted from the `handover-protocol-setup` skill to keep that skill **single-purpose** — it
now only installs the HandOver Protocol. These conventions are a coherent, valuable set, but
they're a *separate concern* from hand-over.

**Likely future:** a second skill that installs these — and *that's* where the install wizard
belongs, because conventions are exactly the kind of thing you pick per project. One thing at a
time, though; this file just parks the content for now.

The exact text (positive framing) each convention would write into a project's `CLAUDE.md`:

## Knowledge and memory

All knowledge for this project lives in the workspace, as markdown in this repo — state,
decisions, plans, and session-to-session hand-offs. Treat agent memory as off by default: when
you learn something worth keeping, write it to the appropriate workspace file. If something
genuinely seems to belong in agent memory, ask first and get explicit approval before writing
it.

## Collaboration style

Brainstorm and design as one shared pile of ideas, sorted for quality regardless of who
proposed them. Engage on merit, build on each other's ideas, and push back freely — what
matters is the idea, not who proposed it or who turned out right.

## Naming

Descriptive, multi-word names: give each thing a name that says what it is — usually three or
more words, semantically strong enough to read on its own. (Strong preference, not a hard rule
— especially for code.)

## Plans

In any plan, refer to sections, functions, or concepts by name — names survive as code moves;
line numbers rot. Tag each claim with how firm it is: **[decided]** (build on it), **[leaning]**
(current preference, not locked), **[open]** (genuinely undecided).

## Git commits

The user does all git commits manually. Make and save your changes, then leave them in the
working tree — every `git commit` and `git push` is the user's to run.
