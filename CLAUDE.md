# Thinking Machines — project instructions

## Knowledge and memory

**All knowledge for this project lives in the workspace, never in agent memory.** State, decisions, plans, and session-to-session hand-overs all go into markdown files in this repo. Start at `planning/AGENTS.md`, which routes to the rest of `planning/`; experiment write-ups live next to their code (e.g. `anthropic_experiments/`).

**Do not create memories.** Agent memory has been deliberately turned down for this project — it kept accumulating things that belong in the repo. Before creating *any* memory you MUST ask first with the AskUserQuestion tool and get explicit approval; never write one proactively or "just in case." When you learn something worth keeping, write it to the appropriate workspace file instead.

## Markdown line wrapping

**Prose in markdown is one physical line per paragraph — never hard-wrap a paragraph across several lines.** Let it soft-wrap in the editor; a paragraph (including an italic note or a `**bold-led**` disposition) stays a single unbroken line. This matches `soki/Soki.md` and the whole `planning/` cascade, and keeps diffs and reading sane. Headings, list items, table rows, and fenced code keep their own lines as usual — only running prose stays unbroken. When authoring or editing any `.md`, match this, not the nearest file that happens to drift.

## Hand-over

Long-running, multi-session project. At session start, read **`Status.md`** (repo root) for the current state and the next step, then continue. The full HandOver Protocol is in **`HandOver_protocol.md`**.

## Human tests

At the **end of a milestone** or **on user request**, follow **`Human_tests_driver.md`**.

## Judging Soki: humans, not transcripts

Whether Soki's persona, realms, and intents "work" is **not** testable, eval-able, or judgeable by reading chat transcripts — that idea is abandoned as an illusion. We author the prose as well as we can and accept that some people will like Soki and some won't; the only real test is a curious human actually using the app. So the build priority is a **complete, polished, enjoyable** app: a tester who dislikes Soki must do so because of how it genuinely behaves, never because of bugs or a half-baked interface.

Read `Soki.md` **only** when it is necessary for the task at hand!

## Collaboration style

Brainstorm and design as one shared pile of ideas, sorted for quality regardless of who proposed them. Don't keep score, don't narrate "you were right / I was wrong," and don't attribute credit. Engage on merit, build on ideas, and push back freely.

## happy path
Always assume that the user will let you know if there were any errors, warnings or edge-cases.
Assume happy path and that the user knows what they are doing.

## Git commits

The user does all git commits manually. Never run `git commit` or `git push`, and don't offer to — make and save changes, then leave them in the working tree for the user.

## No servers

The user starts all servers manually. Never launch a dev, preview, or any long-running server yourself (e.g. `npm run dev`, `npm run launch`, `vite`, `vite preview`), and don't offer to. When a task needs a running server, build/typecheck/test as needed, then hand it to the user to start.

## No global config changes

Keep every change inside this project's workspace. Never modify global or machine-level configuration (e.g. `~/.claude/CLAUDE.md`, global `settings.json`, anything outside this repo). If something seems to call for a global change, surface it and let the user make it.
