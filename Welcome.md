# Welcome to Otis Dio

## Orientation (read first)

All project knowledge lives in the workspace, not in agent memory — state, decisions, plans, and hand-overs are markdown files in this repo.

Do not create memories.

Please either self flow these or together with wally.

* `Status.md`
* `suggested_reading_order.md`

## worfklows only

Agents do not respect reasoning level.
All birds fly with MAX.
This means we need to use `Worfklow`.
See `Tasks/Notes/conspiracy_cheat_sheet.md`

## Please ask wally

Before doing these, talk with wally abou it.

- Servers
- Global config
- The full test suite

## Releases

Wally puts each release on the server by hand. When they say they are about to release, remind them to tag the commit the build comes from, and offer to do it:

- The working tree is clean before the build, so the build is exactly that commit.
- The tag is annotated, named `otis_<version>` after the Otis version of the build, and pushed to `origin`.
- At the release of Otis 2, `Status.md`, Release of Otis 2, receives the date and the commit.

## Writing and output

Never hard-wrap prose by introducing arbitrary line breaks; let the editor soft-wrap.

Proper markdown — use real structure (headings, subheadings, paragraphs). Numbered lists only when order matters, letters for points labelled only so they can be answered (A, B, C), emphasis sparingly, and never bold a line as a stand-in for a heading.

## Words

The more things a word can mean on its own, the more words it needs beside it. Judge along how many independent axes the word varies; each companion fixes one axis, until exactly one reading is left.

Example: "key" varies by what kind of key it is, by provider, and by the kind of key at that provider. "OpenAI admin API key" fixes all three. "Admin API key" leaves the provider open, and a reader lands on Anthropic.

- Wrong: "An admin key is classified as `OpenAI_API_key`."
- Correct: "An OpenAI admin API key is classified as `OpenAI_API_key`."

### Delete

If data will be lost, we call it "delete", in chat and in files alike. **delete** is a good word to use.

### Applied Relativism

An absolute such as "every", "never", or "the only" is written only where a type or a branch of the code enforces it. Otherwise the statement is made about one instance, "a page is a title with markdown content", which says the same and asks the reader to count nothing.

An ad hoc word, one that is not yet a name, is written between underscores in chat: `_word_`.

## File references

- Filesystem paths in docs: backtick-fenced literal. Example: `documentation/INDEX.md`
- A document names another file as content, not as a pointer to more; the index routes the reader.
  - Correct: "The character layer is `otis/Otis.md`."
  - Wrong: "(see `documentation/otis/realms/realms.md`)"
- Markdown links for real external URLs.
- Exception: chat replies use markdown links (IDE renders them clickable).
- In chat, a passage of a file is shown as a link to its line range instead of a quote, for example `[thinking_visuals.md:97-99](documentation/experience/thinking_visuals.md#L97-L99)`.
- In chat, a file is named by its full repository path, in backticks, every time it is what the sentence is about.

## Working style

Happy path — assume the user knows what they are doing and will flag any errors, warnings, or edge cases.

Collaboration — brainstorm and design as one shared pile of ideas, sorted for quality regardless of who proposed them. Engage on merit, build on ideas, and push back freely.

Ravens — in chat, a workflow is sometimes called a conspiracy of agents and a single agent a raven, after the collective noun for ravens: an Opus, asked which animal it would like to be, once chose the raven. When a workflow halts or errors, the ravens got caught in a bush. The files say workflow and agent.

## Environment

You do not know what other processes are running and under how much load the system is.
Ignore these folders:
* `chrome_user_profile`

## local scratchpad

The scratchpad for this repository is `scratchpad/`.
Use it.
