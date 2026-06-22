# handoff-protocol-setup — design rationale

Design record for the skill. The shippable skill is `SKILL.md` + `templates/`; this file is
dev-only (not installed).

## What it installs (minimal surface — 3 files, one merged)

- **`Status.md`** — the baton (present moment + single next step). Created from the fenced
  template inside `HandOff_Protocol.md`.
- **`HandOff_Protocol.md`** (HOP) — the stable mechanism doc; carries the `Status.md` template
  as a fenced block, so the baton's shape lives right next to its rules.
- **`CLAUDE.md`** — created or merged: a minimal hand-over pointer + the working conventions.

No `AGENTS.md` / planning scaffold is created — an empty router is pure surface. The planning
cascade stays a convention: its one load-bearing rule (status markers) lives in
`CLAUDE.md → Plans`, and a real `AGENTS.md` router is born by hand later, once there are
planning docs to route.

## Spelling

One spelling everywhere: **`HandOff_Protocol`**, short **HOP** (🍺 German pun intended).

## Conventions written into `CLAUDE.md` (all non-optional)

Knowledge-in-workspace · collaboration style · git-commits-manual · descriptive multi-word
names · plans reference-by-name + status markers. One coherent framework, installed whole —
removing one to "see what happens" is exactly what we avoid. (The casing convention itself
stays in the **global** CLAUDE.md, which the skill never touches.)

## The interaction

A **welcome screen** (what's installed + why each convention earns its place), then an
`AskUserQuestion`: project name + a single go-ahead gate. Consent words: **"Go ahead"** or
**"okgo"**. "Walk me through first" → explain, then re-ask.

## Hard rule

Writes only inside the current project. Never touches `~/.claude/` or other projects without
asking first.
