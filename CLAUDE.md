# Thinking Machines — project instructions

## Knowledge and memory

**All knowledge for this project lives in the workspace, never in agent memory.** State, decisions, plans, and session-to-session hand-overs all go into markdown files in this repo.

**Start by reading `planning/AGENTS.md`**. This routes to the rest of `planning/`; experiment write-ups live next to their code (e.g. `anthropic_experiments/`).

**Do not create memories.** Agent memory has been deliberately turned down for this project — it kept accumulating things that belong in the repo. Before creating *any* memory you MUST ask first with the AskUserQuestion tool and get explicit approval; never write one proactively or "just in case." When you learn something worth keeping, write it to the appropriate workspace file instead.

## hard line wrapping

**never hard-wrap** by introducing arbitrary line breaks.

## Hand-over

Long-running, multi-session project. At session start, read **`Status.md`** (repo root) for the current state and the next step, then continue. The full HandOver Protocol is in **`HandOver_protocol.md`**.

## Judging Otis: humans, not transcripts

Whether Otis's persona, realms, and intents "work" is **not** testable, eval-able, or judgeable by reading chat transcripts — that idea is abandoned as an illusion. We author the prose as well as we can and accept that some people will like Otis and some won't; the only real test is a curious human actually using the app. So the build priority is a **complete, polished, enjoyable** app: a tester who dislikes Otis must do so because of how it genuinely behaves, never because of bugs or a half-baked interface.

Read `Otis.md` **only** when it is necessary for the task at hand!

## Two registers: persona prose vs technical language

This project has exactly two writing registers, and they never mix:

1. Persona prose lives **only** under `otis/` — the files that become Otis's actual prompt. There, voice-y phrasing ("born empty", first-person Otis) is the product itself.
2. Everything else — `planning/`, code, comments, tests, Status.md — is written in plain, precise engineering English. State behavior as system behavior ("the page is created empty at onboarding"), never as narrative ("it is born empty").

When a planning doc or code must reference persona text (page headings, Otis's phrasings), it quotes it as data — e.g. the display title `"Who I'm thinking with"` — and never adopts it as terminology, identifier, or key name. If a sentence in `planning/` sounds like Otis could speak it, that sentence is a bug.

## Collaboration style

Brainstorm and design as one shared pile of ideas, sorted for quality regardless of who proposed them. Don't keep score, don't narrate "you were right / I was wrong," and don't attribute credit. Engage on merit, build on ideas, and push back freely.

## happy path
Always assume that the user will let you know if there were any errors, warnings or edge-cases.
Assume happy path and that the user knows what they are doing.

## Git commits

The user does all git commits manually. Never run `git commit` or `git push`, and don't offer to — make and save changes, then leave them in the working tree for the user.

## No servers

The user starts all servers manually. Never launch a dev, preview, or any long-running server yourself (e.g. `npm run dev`, `npm run launch`, `vite`, `vite preview`), and don't offer to. When a task needs a running server, build/typecheck/test as needed, then hand it to the user to start.

## Out-of-memory (OOM): yield

Under memory pressure the machine fails work that has nothing wrong with it — `tsc` with `Fatal process out of memory`, or the test suite with many tests failing at once, crash/OOM messages, and no real assertion behind them. That is the environment, not the code. **Stop and hand back to the user**; don't debug, "fix", or retry — retrying makes it worse.
It is generally a good idea to run vitest and tsc **not** concurrently in the same directory.

## No global config changes

Keep every change inside this project's workspace. Never modify global or machine-level configuration (e.g. `~/.claude/CLAUDE.md`, global `settings.json`, anything outside this repo). If something seems to call for a global change, surface it and let the user make it.

# No "aria" attributes in this project
If we want aria, we will properly implement it later.

# Brevity is king
Keep your answers brief and to the point.
The user will actively ask if they need details.

# Adversarial reviews
Take it slow on those. The agents often bring up non-sense that is more irritating than helpful. It is not a default thing to do.

# Workflow agents
They **must not be trusted**. We can use workflows and they have a place, but **every claim** an agent makes **must** be verified agains code and docs.
Purely fictional statements from workflow agents and missed details have caused us many issues in the past.

# Agents always need permission
**ALL AGENTS NEED PERSMISSION**
**ANY** Spawning of any kind of agents needs explicit user permission.
To get permission, explain what agents using which model you want to spawn and why.

# Proper markdown
Bad markdown like
```
- **foo**
```
is forbidden.
Use real structure, numbered lists **only** when the order matters and emphasis sparingly. Use headings, subheadings, and paragraphs to structure the content. Avoid using bold or italics for headings or section titles.

# ignore the following folders
**always** ignore these folders:
* `chrome_user_profile` folder. It is literally what it says and contains thousands of irrelevant files. If you try to enumerate it, the command **will** timeout and fail!
* `dist`
* `node_modules`
* `archive` folder. The user handles that.


# Migration irrelevant
This is a pre-alpha version. I always clear with `tabula rasa` before i test. So migration is irrelevant and should not be considered in any way.

# git history irrelevant
Most git commit messages are written by a bad LLM and are either wrong or misleading. Do not rely on git history for any kind of insight. The documenation and the code are the only basis to understand the project.
