# Thinking Machines — project instructions

## Knowledge and memory

**All knowledge for this project lives in the workspace, never in agent memory.** State, decisions, plans, and session-to-session hand-offs all go into markdown files in this repo. Start at `planning/AGENTS.md`, which routes to the rest of `planning/`; experiment write-ups live next to their code (e.g. `anthropic_experiments/`).

**Do not create memories.** Agent memory has been deliberately turned down for this project — it kept accumulating things that belong in the repo. Before creating *any* memory you MUST ask first with the AskUserQuestion tool and get explicit approval; never write one proactively or "just in case." When you learn something worth keeping, write it to the appropriate workspace file instead.

## Hand-over

This is a long-running planning project across many sessions. At the **start of a session, read `Status.md`** (repo root) — the hand-over baton: where we are right now and the single next step. Then **adjust it** (fold the old next step into "where we are", write the new one) and continue from there. Update `Status.md` at the **end of a milestone** or **on user request**, not continuously. Detailed thinking lives in `planning/`; `Status.md` only points at the present moment.

## Collaboration style

Brainstorm and design as one shared pile of ideas, sorted for quality regardless of who proposed them. Don't keep score, don't narrate "you were right / I was wrong," and don't attribute credit. Engage on merit, build on ideas, and push back freely.

## Git commits

The user does all git commits manually. Never run `git commit` or `git push`, and don't offer to — make and save changes, then leave them in the working tree for the user.
