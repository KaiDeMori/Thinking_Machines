---
name: handoff-protocol-setup
description: >-
  Scaffold the HandOff Protocol (HOP) — a knowledge-continuity setup — into the current
  project: the Status.md baton, the HandOff_Protocol.md mechanism doc, and a CLAUDE.md wired
  with the core collaboration conventions. Use when bootstrapping a fresh project for
  long-running, multi-session work, or re-applying / updating the protocol in an existing one.
  Runs a welcome + consent step and writes only inside the current project.
---

# HandOff Protocol setup (HOP)

Bootstrap a project for long-running, multi-session work: a tiny set of interlocking files that
keep all knowledge in the workspace and hand work cleanly from one session to the next.

After this runs, the protocol is **self-sustaining** — session start is driven by `CLAUDE.md`
→ `Status.md`. This skill is not needed again in the project except to update the protocol.

## Hard rule

Everything this skill writes stays inside the **current project**. Never touch `~/.claude/`
(global CLAUDE.md, settings) or any other project. If a step would reach outside the project,
stop and ask first.

## Minimal surface — what gets created

Just three things (the third is merged, not clobbered):

1. `Status.md` — the baton.
2. `HandOff_Protocol.md` — the stable mechanism doc (also carries the `Status.md` template).
3. `CLAUDE.md` — minimal hand-over pointer + the working conventions.

No planning `AGENTS.md` is scaffolded — an empty router is pure surface. The status-marker
convention lives in `CLAUDE.md → Plans`; a real `AGENTS.md` is added by hand later, once there
are planning docs to route.

## Step 1 — Detect the situation

Look in the project root for `Status.md`, `HandOff_Protocol.md`, and `CLAUDE.md`.

- **None present → init mode** (fresh scaffold).
- **Some present → update mode:** re-apply only the stable pieces (`HandOff_Protocol.md`, the
  `CLAUDE.md` conventions). Never overwrite the live `Status.md` content — it holds real,
  current state. Show a diff and ask before replacing anything that already holds content.

Pick a default project name from the folder name, or from an existing `CLAUDE.md` H1.

## Step 2 — Print the welcome screen

Fill in the detected name, then print:

> 👋 **Setting up the HandOff Protocol (HOP).** This gives the project a knowledge-continuity
> system so work survives cleanly across sessions and agents.
>
> **I'll create:** `Status.md` (the baton) and `HandOff_Protocol.md` (the mechanism), and wire
> them into `CLAUDE.md`.
>
> **I'll write these working conventions in** (each one earns its place):
> - *Knowledge lives in the workspace* — so nothing important hides in volatile agent memory.
> - *Collaboration style* — ideas judged on merit, not authorship.
> - *Git commits are manual* — the user owns every commit and push.
> - *Descriptive, multi-word names* — names that read on their own.
> - *Plans reference by name & tag firmness* — names outlive line numbers; [decided]/[leaning]/[open].
>
> **Project:** `<detected-name>`

## Step 3 — Ask for the project name + consent

Use `AskUserQuestion`:

- **Q1 — Project name:** detected default *(Recommended)* · Other (free text)
- **Q2 — Go ahead?:** "Set it up — scaffold the files and write these conventions in"
  *(Recommended)* · "Walk me through the conventions first"

Consent: treat **"Go ahead"**, **"okgo"**, or selecting "Set it up" as approval to proceed.
If the user picks **"Walk me through the conventions first"**, explain each convention in a
sentence or two, then **re-ask Q2**. (Explaining and re-asking is always fine.)

## Step 4 — Scaffold (only after consent)

Read the templates from this skill's `templates/` folder and write them into the project,
substituting `{{project_name}}`:

- `templates/HandOff_Protocol.md` → `HandOff_Protocol.md`.
- `Status.md` ← the fenced `markdown` baton block inside `HandOff_Protocol.md` (extract it
  verbatim; that block is the canonical starter).
- `templates/CLAUDE_handoff_section.md` → `CLAUDE.md`:
  - No `CLAUDE.md` yet → create it from the template.
  - One exists → **merge** the sections in, leaving existing content intact. Skip any section
    already present; if a section conflicts, show it and ask rather than overwrite.

## Step 5 — Confirm and step back

List what was created or merged. Remind the user the protocol is now self-sustaining: from
here, session start flows `CLAUDE.md` → `Status.md`, and this skill isn't needed again unless
they want to update the protocol itself. Leave all changes in the working tree (the user does
their own commits).
