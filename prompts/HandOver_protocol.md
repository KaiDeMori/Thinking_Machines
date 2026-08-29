# HandOver Protocol

How work is handed from one session to the next in this long-running, multi-session project. This file is **stable** — it explains the mechanism. The moving part it describes, `Status.md`, is **dynamic** and lives separately, so that if it ever gets mangled the protocol itself is never lost.

## The baton: `Status.md`

`Status.md` (repo root) is the **hand-over baton**. It is deliberately *neither* a "what's done" log *nor* a "what's next" plan — it sits **exactly in between**: where we are *right now*, and the single next step from here. Keep it short; the detailed thinking lives in `documentation/`.

## What a fresh session does

1. **Read** `Status.md` (after `CLAUDE.md` and `documentation/INDEX.md`).
2. **Adjust** it — fold the old "Next step" into "Where we are", then write the new next step — so the baton always reflects the present moment.
3. **Continue** the work from there.

## When to update `Status.md`

At the **end of a milestone** or **on user request** — not continuously (it is a baton, not a diary).

## Keep it lean

`Status.md` carries only the present moment. Anything explanatory, structural, or long-lived belongs elsewhere: the documentation (`documentation/`), or this file. That separation is the point — the dynamic file stays small and disposable; the protocol stays safe here.
