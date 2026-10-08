# HandOver Protocol

How work is handed from one session to the next in this long-running, multi-session project. This file is **stable** — it explains the mechanism. The moving part it describes, `Status.md`, is **dynamic** and lives separately, so that if it ever gets mangled the protocol itself is never lost.

## The status file: `Status.md`

`Status.md` (repo root) is the **status file**. It is deliberately *neither* a "what's done" log *nor* a "what's next" plan: it names where we are *right now* — the current milestone file and the current step in it. Keep it short. The milestone file holds the steps with their states and the milestone's `[OPEN]` items (`Milestones/milestone.blueprint.md`); the documentation (`documentation/`) holds what is built.

## What a fresh session does

1. **Read** `Status.md` (after `CLAUDE.md` and `documentation/INDEX.md`), then the current milestone file it names.
2. **Continue** the current step from there.

## When to update `Status.md`

At the **close of a step**, when the user names the next step or the next milestone, or **on user request** — not continuously (it is a status file, not a diary). The user alone decides which step or milestone is current.

## Keep it lean

`Status.md` carries only the present moment. Anything explanatory, structural, or long-lived belongs elsewhere: the current milestone file, the documentation (`documentation/`), or this file. That separation is the point — the dynamic file stays small and disposable; the protocol stays safe here.
