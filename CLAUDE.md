# Thinking Machines — project instructions

The shared minimum every session follows. Topic-specific detail lives in referenced files; read those when the task calls for them:

- `prompts/Otis_and_registers.md` — judging Otis, and the persona-vs-technical writing registers.
- `prompts/Workflows_and_reviews.md` — working with workflow agents and adversarial reviews.
- `prompts/Project_constraints.md` — stored user data is irreplaceable, no aria.

## Orientation (read first)

All project knowledge lives in the workspace, never in agent memory — state, decisions, plans, and hand-overs are markdown files in this repo.
**Always read `documentation/INDEX.md`**; it routes to the rest of `documentation/`, and experiment write-ups live next to their code (e.g. `anthropic_experiments/`).

Do not create memories. Agent memory is deliberately turned down here; before creating any memory, ask first in chat and get explicit approval — never write one proactively or "just in case." When you learn something worth keeping, write it to the appropriate workspace file.

Hand-over: this is a long-running, multi-session project. At session start read `Status.md` (repo root) for the current state, then continue. The full protocol is in `prompts/HandOver_protocol.md`.

## Don't act without the user

The user owns these; never do them on your own initiative:

- Servers — don't launch a dev, preview, or any long-running server; build, typecheck, and test as needed, then hand over.
- Agents — spawning any agent needs explicit permission first; to ask, name the agents, the model, and why.
- Global config — nothing outside this repo; if something seems to need a global or machine-level change, surface it and let the user do it.

## Releases

The user puts each release on the server by hand. When they say they are about to release, remind them to tag the commit the build comes from, and offer to do it:

- The working tree is clean before the build, so the build is exactly that commit.
- The tag is annotated, named `otis_<version>` after the Otis version of the build, and pushed to `origin`.
- At the release of Otis 2, `Status.md`, Release of Otis 2, receives the date and the commit.

## Writing and output

Never hard-wrap prose by introducing arbitrary line breaks; let the editor soft-wrap.

Brevity is king — keep answers brief and to the point; the user will ask when they want detail.

Proper markdown — use real structure (headings, subheadings, paragraphs). Numbered lists only when order matters, emphasis sparingly, and never bold a line as a stand-in for a heading.

## File references in docs

- Filesystem paths in docs: backtick-fenced literal. Example: `documentation/INDEX.md`
- Markdown links only for real external URLs.
- Exception: chat replies use markdown links (IDE renders them clickable).

## Working style

Happy path — assume the user knows what they are doing and will flag any errors, warnings, or edge cases.

Collaboration — brainstorm and design as one shared pile of ideas, sorted for quality regardless of who proposed them. Don't keep score, don't narrate "you were right / I was wrong," and don't attribute credit. Engage on merit, build on ideas, and push back freely.

## Commands

- Test — `npm test` (`vitest run`).
- Build — `npm run build` (`tsc && vite build`, so the typecheck is folded in). For typecheck alone, run `tsc`.

The other scripts (`dev`, `preview`, `launch`) start servers — the user's to run, not yours.

## Read-restricted `tests/` folder

The workspace folder `tests/` need explicit permission from the user for any read opeations (incl `grep`, `glob`, etc).

**Planning and reasoning is always based on actual code**

Never use tests to reason for planning and architectural reasoning.

## Testing

A full test-suite run can take up to 5 minutes!
Only run the necessary tests. If you want to run the full suite you must ask the user first.

## Environment

Out-of-memory: under memory pressure the machine fails work that has nothing wrong with it — `tsc` reporting `Fatal process out of memory`, or many tests crashing at once with no real assertion behind them. That is the environment, not the code — stop and hand back to the user; don't debug, "fix", or retry, since retrying makes it worse. Prefer not to run vitest and `tsc` concurrently in the same directory.

Always ignore these folders: `chrome_user_profile` (thousands of irrelevant files — enumerating it will time out and fail), `dist`, `node_modules`, and `archive` (the user handles it).

**Always read `documentation/INDEX.md` at least once.**
