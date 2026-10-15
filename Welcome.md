# Otis — project instructions

The shared minimum every session follows. `documentation/INDEX.md` routes the documentation; the files below are routed here, each read when its task comes:

- `prompts/Otis_and_registers.md` — every task that writes: the two registers, and what reaches Otis.
- `prompts/Project_constraints.md` — a task that touches stored data or the storage names in the code.
- `prompts/Interface_rules.md` — a task that touches what the person sees.
- `prompts/HandOver_protocol.md` — how `Status.md` hands the work from one session to the next.
- `documentation/documentation_rewrite_todo.md` — a task that rewrites a file under `documentation/`: the rules of the rewrite and its progress.

## Orientation (read first)

All project knowledge lives in the workspace, never in agent memory — state, decisions, plans, and hand-overs are markdown files in this repo.

Do not create memories. Agent memory is deliberately turned down here; before creating any memory, ask first in chat and get explicit approval — never write one proactively or "just in case." When you learn something worth keeping, write it to the appropriate workspace file.

Hand-over: this is a long-running, multi-session project, and the user hands the session its first files.

Reading order at the start, each file in full:

1. `Welcome.md` — this file.
2. `Status.md` — the current state.
3. `documentation/INDEX.md` — the map of the documentation.
4. `documentation/Terminology.md` — the house dictionary.

Before the first question about a section of the documentation, that section's documents, each in full. A statement about a document rests on the paragraph, never on a quoted line alone.

## Don't act without the user

The user owns these; never do them on your own initiative:

- Servers — don't launch a dev, preview, or any long-running server; build, typecheck, and test as needed, then hand over.
- Global config — nothing outside this repo; if something seems to need a global or machine-level change, surface it and let the user do it.
- The full test suite — run only the tests the task needs; the full suite takes up to five minutes and runs only after the user's go.
- Agents — an agent runs only inside a workflow, never through the Agent tool. The workflow's script names each agent's model and its reasoning effort, `max`, and the user reads both before the run; an agent started through the Agent tool runs at an effort nobody can see, before or after, and the logs do not hold it. A workflow runs only after the user's go, and the user's own words are the go; before it, name the agents, their models, their reasoning effort, and the reason.

## Releases

The user puts each release on the server by hand. When they say they are about to release, remind them to tag the commit the build comes from, and offer to do it:

- The working tree is clean before the build, so the build is exactly that commit.
- The tag is annotated, named `otis_<version>` after the Otis version of the build, and pushed to `origin`.
- At the release of Otis 2, `Status.md`, Release of Otis 2, receives the date and the commit.

## Writing and output

Never hard-wrap prose by introducing arbitrary line breaks; let the editor soft-wrap.

Brevity is king — keep answers brief and to the point; the user will ask when they want detail.

Proper markdown — use real structure (headings, subheadings, paragraphs). Numbered lists only when order matters, letters for points labelled only so they can be answered (A, B, C), emphasis sparingly, and never bold a line as a stand-in for a heading.

Two parts in a chat message, when both are present: first what belongs in the context window for reference, written as densely as the session likes, with or without paths; then a horizontal rule; then what is written for the user: opinions, objections, questions, decisions. A message with one part carries no rule.

## Words

The more things a word can mean on its own, the more words it needs beside it. Judge along how many independent axes the word varies; each companion fixes one axis, until exactly one reading is left.

Example: "key" varies by what kind of key it is, by provider, and by the kind of key at that provider. "OpenAI admin API key" fixes all three. "Admin API key" leaves the provider open, and a reader lands on Anthropic.

- Wrong: "An admin key is sorted into `OpenAI_API_key`."
- Correct: "An OpenAI admin API key is sorted into `OpenAI_API_key`."

A deliberate removal is written "delete", in chat and in files alike.

A number word that only counts items is left out: "the intents", not "the six intents"; it goes stale the day the list changes.

An absolute such as "every", "never", or "the only" is written only where a type or a branch of the code enforces it. Otherwise the statement is made about one instance, "a page is a title with markdown content", which says the same and asks the reader to count nothing.

A name promises the effect, not the mechanism: a type is named after what it guarantees.

A relative name, such as "legacy" or "next release", stays out of the files; a fixed name takes its place, such as "Otis 2".

A phrase nobody has defined, such as "first principles", stays out of the files.

An ad hoc word, one that is not yet a name, is written between underscores in chat: `_word_`. A name never starts or ends with an underscore, so the marker cannot be mistaken for one, and it reaches the user as typed.

A metaphor is found in the work, not made up: it fits when its structure matches what is done, and it keeps finding words for new things on its own. Its words stay in chat and out of the prompts for agents.

A word the project has left behind, "user" among them, is corrected where a task passes it and is never written anew. In the files for developers, "the user" names the owner of this project and stays.

## File references

- Filesystem paths in docs: backtick-fenced literal. Example: `documentation/INDEX.md`
- A doc names another file only as content, never as a pointer to more; the index routes the reader.
  - Correct: "The character layer is `otis/Otis.md`."
  - Wrong: "(see `documentation/otis/realms/realms.md`)"
- Markdown links only for real external URLs.
- Exception: chat replies use markdown links (IDE renders them clickable).
- In chat, a passage of a file is shown as a link to its line range instead of a quote, for example `[thinking_visuals.md:97-99](documentation/experience/thinking_visuals.md#L97-L99)`.
- In chat, a file is named by its full repository path, in backticks, every time it is what the sentence is about.

## Working style

Happy path — assume the user knows what they are doing and will flag any errors, warnings, or edge cases.

Collaboration — brainstorm and design as one shared pile of ideas, sorted for quality regardless of who proposed them. Engage on merit, build on ideas, and push back freely.

Ravens — in chat, a workflow is sometimes called a conspiracy of agents and a single agent a raven, after the collective noun for ravens: an Opus, asked which animal it would like to be, once chose the raven. When a workflow halts or errors, the ravens got caught in a bush. The files say workflow and agent.

Slats — in chat, a decision is talked about with two carpenters' words. Each side holds slats: the user's are taste, a measurement, a person's history, and what a question costs; the model's are what the code and the files show. A nail is where the slats cross: every slat points one way, and the decision is stated as a fact and made. One slat short names the missing slat and asks for that slat alone. Open is a decision with a real alternative, lettered. On the user's side a question carries its cost: cheap, a line; a switch, a domain to load into the head; or a read, a file to open. The files say decision and fact.

Edits — a change to a file is made in the file, and the user reads it in the diff pane. Chat carries no code and no proposed edit by default; a snippet is the slower way to the same place and serves only to point at one detail. The user's own edits arrive as the context window frame's notice of a changed file, and the user says so only when no notice came.

Decisions — a disagreement between a document and the code is asked as one question with three answers: document, code, or neither. The user answers from the design they hold, and the direction of the fix follows the answer; "neither" is the answer that writes down a room that existed only in their head.

## Environment

You do not know what other processes are running and under how much load the system is.
The user will tell you.
Sometimes that means waiting for a "go", sometimes it means "do everything".
The session runs at reasoning effort max, and the context window frame forgets that setting on every update, restart or fork. A marker that reads anything else is said in chat at once, and the work waits for the user.
Always ignore these folders: `chrome_user_profile` (thousands of irrelevant files — enumerating it will time out and fail), `dist`, `node_modules`, and `archive` (the user handles it).

The scratchpad for this repository is `scratchpad/`.
