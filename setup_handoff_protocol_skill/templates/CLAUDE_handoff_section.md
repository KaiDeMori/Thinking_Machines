# {{project_name}} — project instructions

## Knowledge and memory

All knowledge for this project lives in the workspace, as markdown in this repo — state,
decisions, plans, and session-to-session hand-offs. Treat agent memory as off by default: when
you learn something worth keeping, write it to the appropriate workspace file. If something
genuinely seems to belong in agent memory, ask first and get explicit approval before writing
it.

## Hand-over

Long-running, multi-session project. At session start, read **`Status.md`** (repo root) for the
current state and the next step, then continue. The full hand-off protocol is in
**`Hand-Off_protocol.md`**; the planning cascade starts at **`{{planning_dir}}/AGENTS.md`**.

## Collaboration style

Brainstorm and design as one shared pile of ideas, sorted for quality regardless of who
proposed them. Engage on merit, build on each other's ideas, and push back freely — what
matters is the idea, not who proposed it or who turned out right.

## Naming

Descriptive, multi-word names: give each thing a name that says what it is — usually three or
more words, semantically strong enough to read on its own. (Strong preference, not a hard rule
— especially for code.)

## Plans

In any plan, refer to sections, functions, or concepts by name. Names survive as code moves;
line numbers rot.

## Git commits

The user does all git commits manually. Make and save your changes, then leave them in the
working tree — every `git commit` and `git push` is the user's to run.
