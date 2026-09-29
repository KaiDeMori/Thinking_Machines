# Otis — project instructions

The shared minimum every session follows. `documentation/INDEX.md` routes the documentation; the files under `prompts/` are routed here, each read when its task comes:

- `prompts/Otis_and_registers.md` — every task that writes: the two registers, and what reaches Otis.
- `prompts/Project_constraints.md` — a task that touches stored data or the storage names in the code.
- `prompts/Interface_rules.md` — a task that touches what the person sees.
- `prompts/Workflows_and_reviews.md` — before any agent or workflow: the standard sequence, the roles, and the prompt blocks.
- `prompts/HandOver_protocol.md` — how `Status.md` hands the work from one session to the next.
- `prompts/Code_to_documentation_workflow.blueprint.md` — a task that rewrites a file under `documentation/`.

## Orientation (read first)

All project knowledge lives in the workspace, never in agent memory — state, decisions, plans, and hand-overs are markdown files in this repo.

Do not create memories. Agent memory is deliberately turned down here; before creating any memory, ask first in chat and get explicit approval — never write one proactively or "just in case." When you learn something worth keeping, write it to the appropriate workspace file.

Hand-over: this is a long-running, multi-session project. At session start read `Status.md` (repo root) for the current state.

## Don't act without the user

The user owns these; never do them on your own initiative:

- Servers — don't launch a dev, preview, or any long-running server; build, typecheck, and test as needed, then hand over.
- Global config — nothing outside this repo; if something seems to need a global or machine-level change, surface it and let the user do it.
- The full test suite — run only the tests the task needs; the full suite takes up to five minutes and runs only after the user's go.
- Agents — spawn an agent or run a workflow only after the user's go; name the agents, their models, and the reason first.

## Releases

The user puts each release on the server by hand. When they say they are about to release, remind them to tag the commit the build comes from, and offer to do it:

- The working tree is clean before the build, so the build is exactly that commit.
- The tag is annotated, named `otis_<version>` after the Otis version of the build, and pushed to `origin`.
- At the release of Otis 2, `Status.md`, Release of Otis 2, receives the date and the commit.

## Writing and output

Never hard-wrap prose by introducing arbitrary line breaks; let the editor soft-wrap.

Brevity is king — keep answers brief and to the point; the user will ask when they want detail.

Proper markdown — use real structure (headings, subheadings, paragraphs). Numbered lists only when order matters, letters for points labelled only so they can be answered (A, B, C), emphasis sparingly, and never bold a line as a stand-in for a heading.

## Words

The more things a word can mean on its own, the more words it needs beside it. Judge along how many independent axes the word varies; each companion fixes one axis, until exactly one reading is left.

Example: "key" varies by what kind of key it is, by provider, and by the kind of key at that provider. "OpenAI admin API key" fixes all three. "Admin API key" leaves the provider open, and a reader lands on Anthropic.

- Wrong: "An admin key is sorted into `OpenAI_API_key`."
- Correct: "An OpenAI admin API key is sorted into `OpenAI_API_key`."

A deliberate removal is written "delete", in chat and in files alike.

A number word that only counts items is left out: "the intents", not "the six intents"; it goes stale the day the list changes.

A name promises the effect, not the mechanism: a type is named after what it guarantees.

A relative name, such as "legacy" or "next release", stays out of the files; a fixed name takes its place, such as "Otis 2".

A phrase nobody has defined, such as "first principles", stays out of the files.

A word the project has left behind, "user" among them, is corrected where a task passes it and is never written anew. In the files for developers, "the user" names the owner of this project and stays.

## File references

- Filesystem paths in docs: backtick-fenced literal. Example: `documentation/INDEX.md`
- A doc names another file only as content, never as a pointer to more; the index routes the reader.
  - Correct: "The character layer is `otis/Otis.md`."
  - Wrong: "(see `documentation/otis/realms/realms.md`)"
- Markdown links only for real external URLs.
- Exception: chat replies use markdown links (IDE renders them clickable).
- In chat, a passage of a file is shown as a link to its line range instead of a quote, for example `[thinking_visuals.md:97-99](documentation/experience/thinking_visuals.md#L97-L99)`.

## Working style

Happy path — assume the user knows what they are doing and will flag any errors, warnings, or edge cases.

Collaboration — brainstorm and design as one shared pile of ideas, sorted for quality regardless of who proposed them. Engage on merit, build on ideas, and push back freely.

Ravens — in chat, a workflow is sometimes called a conspiracy of agents and a single agent a raven, after the collective noun for ravens: an Opus, asked which animal it would like to be, once chose the raven. When a workflow halts or errors, the ravens got caught in a bush. The files say workflow and agent.

## Environment

You do not know what other processes are running and under how much load the system is.
The user will tell you.
Sometimes that means waiting for a "go", sometimes it means "do everything".
Always ignore these folders: `chrome_user_profile` (thousands of irrelevant files — enumerating it will time out and fail), `dist`, `node_modules`, and `archive` (the user handles it).

**Always read `documentation/INDEX.md` at least once.**
