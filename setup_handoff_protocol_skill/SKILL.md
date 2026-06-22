---
name: setup-handoff-protocol
description: >-
  Scaffold the hand-off / knowledge-continuity protocol into the current project — the
  Status.md baton, the Hand-Off_protocol.md mechanism doc, a planning-cascade router
  (AGENTS.md), and a CLAUDE.md wired with the core collaboration conventions. Use when
  bootstrapping a fresh project for long-running multi-session work, or re-applying / updating
  the protocol in an existing one. Runs a welcome + consent step and writes only inside the
  current project.
---

# Setup hand-off protocol

Bootstrap a project for long-running, multi-session work: a small set of interlocking files
that keep all knowledge in the workspace and hand work cleanly from one session to the next.

After this runs, the protocol is **self-sustaining** — session start is driven by `CLAUDE.md`
→ `Status.md`. This skill is not needed again in the project except to update the protocol.

## Hard rule

Everything this skill writes stays inside the **current project**. Never touch `~/.claude/`
(global CLAUDE.md, settings) or any other project. If a step would reach outside the project,
stop and ask first.

## Step 1 — Detect the situation

Look in the project root for `Status.md`, `Hand-Off_protocol.md`, `CLAUDE.md`, and a planning
directory (`planning/` or similar).

- **None present → init mode** (fresh scaffold).
- **Some present → update mode:** re-apply only the stable pieces (`Hand-Off_protocol.md`, the
  `CLAUDE.md` conventions, the `AGENTS.md` skeleton). Never overwrite the live `Status.md`
  content or existing planning docs — they hold real, current state. Show a diff and ask
  before replacing anything that already holds content.

Pick a default project name from the folder name, or from an existing `CLAUDE.md` H1.

## Step 2 — Print the welcome screen

Fill in the detected name and planning dir, then print:

> 👋 **Setting up the hand-off protocol.** This gives the project a knowledge-continuity
> system so work survives cleanly across sessions and agents.
>
> **I'll create:** `Status.md` (the baton), `Hand-Off_protocol.md` (the mechanism),
> `<planning-dir>/AGENTS.md` (the cascade router), and wire it all into `CLAUDE.md`.
>
> **I'll write these working conventions in** (each one earns its place):
> - *Knowledge lives in the workspace* — so nothing important hides in volatile agent memory.
> - *Collaboration style* — ideas judged on merit, not authorship.
> - *Git commits are manual* — the user owns every commit and push.
> - *Descriptive, multi-word names* — names that read on their own.
> - *Reference by name in plans* — names outlive line numbers.
> - *Status markers in planning* — every claim shows how firm it is.
>
> **Project:** `<detected-name>`  ·  **Planning dir:** `planning/`

## Step 3 — Ask for the two values + consent

Use `AskUserQuestion`:

- **Q1 — Project name:** detected default *(Recommended)* · Other (free text)
- **Q2 — Planning directory:** `planning/` *(Recommended)* · `docs/planning/` · Other
- **Q3 — Go ahead?:** "Set it up — scaffold the files and write these conventions in"
  *(Recommended)* · "Walk me through the conventions first"

Consent: treat **"Go ahead"**, **"okgo"**, or selecting "Set it up" as approval to proceed.
If the user picks **"Walk me through the conventions first"**, explain each convention in a
sentence or two, then **re-ask Q3**. (Explaining and re-asking is always fine.)

## Step 4 — Scaffold (only after consent)

Read the templates from this skill's `templates/` folder and write them into the project,
substituting `{{project_name}}` and `{{planning_dir}}`:

- `templates/Status.md` → `Status.md`
- `templates/Hand-Off_protocol.md` → `Hand-Off_protocol.md`
- `templates/AGENTS.md` → `<planning_dir>/AGENTS.md` (create the dir if needed)
- `templates/CLAUDE_handoff_section.md` → `CLAUDE.md`:
  - No `CLAUDE.md` yet → create it from the template.
  - One exists → **merge** the sections in, leaving existing content intact. Skip any section
    already present; if a section conflicts, show it and ask rather than overwrite.

## Step 5 — Confirm and step back

List what was created or merged. Remind the user the protocol is now self-sustaining: from
here, session start flows `CLAUDE.md` → `Status.md`, and this skill isn't needed again unless
they want to update the protocol itself. Leave all changes in the working tree (the user does
their own commits).
