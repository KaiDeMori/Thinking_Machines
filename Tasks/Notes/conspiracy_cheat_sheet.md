# Conspiracy cheat sheet

What the workflow-authoring skill answered, one question at a time. An entry is a question and its answer, written down only once it was understood. When an answer stops being true, delete the entry.

The skill itself is about 4,500 tokens. Load it when a script needs something this sheet does not cover.

## A. What is the smallest valid script?

A meta block that is a pure literal, no variables, calls or interpolation. `name` and `description` are required; `phases` is optional, one entry per phase.

```js
export const meta = {
  name: 'one_raven',
  description: 'One agent answers one question',
  phases: [{ title: 'Ask', detail: 'one agent' }],
}

const reply = await agent('The prompt.', {
  label: 'ask:something',
  phase: 'Ask',
  model: 'opus',
  effort: 'max',
})

return { reply }
```

- `effort` is one of `'low'`, `'medium'`, `'high'`, `'xhigh'`, `'max'`.
- `model` is a string. The skill gives no example value. Two aliases are verified from this seat, read from the run's transcripts: `'opus'` resolves to `claude-opus-5-5`, `'sonnet'` to `claude-sonnet-5-5`.
- The skill does not say a return is required. Its own example ends with a return, and the return is what the tool hands back.

## B. What can a raven do?

- The skill does not list a raven's tools. The raven that answered had Read, Write, Edit, Glob, Grep, Bash, PowerShell, Skill and ToolSearch, and no Agent or Workflow tool.
- Reading and writing files is implied, not stated. `isolation: 'worktree'` exists for agents that change files in parallel.
- The only lever for narrowing tools is `agentType`, resolved from the same registry as the Agent tool. Whether it narrows tools is not stated.

## C. How does a result come back?

- Without a schema, `agent()` resolves to the final text as a string.
- With a schema, it resolves to the validated object; on a mismatch, the model retries. The schema root is `{type: 'object', properties: {...}}`.
- A raven that the person skipped, or that died on an API error after retries, resolves to `null`. Filter nulls before using a list of results.
- The script's return value is the tool's result; it arrives with the completion notice.
- On disk: the script is saved under the session directory, and `journal.jsonl` in the transcript directory holds each raven's full return value.

## D. parallel() or pipeline()?

- `pipeline()` is the default for multi-stage work. Each item flows through its stages as soon as the previous stage for that item is done.
- `parallel()` is a barrier. It is right only when a stage needs all of the previous stage: a merge, an early exit on a count, a prompt that cites the other results.
- A failed raven does not end the run. In `parallel()` it becomes `null` in the result array; in `pipeline()` the item drops to `null` and skips its remaining stages.
- Resume with `Workflow({scriptPath, resumeFromRunId})`: the longest unchanged prefix of `agent()` calls replays from cache, everything after the first changed call runs live. A cached result can be empty.

## E. What breaks a script?

1. TypeScript syntax: annotations, interfaces, generics fail to parse.
2. A meta block that is not a pure literal.
3. `Date.now()`, `Math.random()`, `new Date()` without arguments: they throw, because they would break resume. Pass timestamps in through `args`.
4. `args` passed as a JSON string instead of a real array or object.
5. Nulls from skipped or failed ravens left unfiltered.

Also: more than 4096 items in one call, and a budget loop without the `budget.total &&` guard.

## F. How do phases work?

- Declared in meta, one entry per phase, titles matched exactly. A `phase()` call with no matching meta entry gets its own group.
- `phase('Title')` groups the following `agent()` calls. Inside `pipeline()` or `parallel()` stages, pass `phase: 'Title'` on the agent call instead, to avoid races on the global phase state.
- In /workflows the person sees one group per phase, the labels, and `log()` lines above the tree. The person can skip a raven while the run is live.

## G. Where does a raven's report go?

Found in the hall, not in the skill.

- The raven writes its report to `scratchpad/raven_reports/<topic>_report.md` in the workspace and returns only the path. The prompt says so in one line: "Write your report to `scratchpad/raven_reports/<topic>_report.md`. Return only the path."
- The sitter answers in two lines with an md link to the file. The report is not repeated in chat: the task notification already carries the return value, and a repeat puts it in the window twice.

## H. How does a raven get an API key?

Found in the hall, not in the skill.

- The prompt names the key's path, and nothing else: a plain text file with a boring file name, one line, gitignored. The raven uses that key and no other: not from the environment, not from another folder.
- No key at the path, or an empty file: the raven stops and reports, and makes no request.
- The key is never printed, logged, or written into any file, including the report.
- The prompt also names the most requests the raven may make.

## I. Which model, which effort?

Found in the hall, not in the skill.

- Ravens are `model: 'opus'` at `effort: 'max'`. Max is the hall's default; `high` by a cost reflex is not. Held still, the effort makes the token count of a flight a gauge of how hard the task was.
- We never start a Fable as an agent.
- A raven that makes a live API request on our behalf gets the model id, the reasoning level and thinking on named in its prompt, and sends all three with every request. Nothing that could think goes out with its thinking switched off by us.

## J. One head for source and tests, or two?

Found in the hall, not in the skill; harvested from `archive/Workflows_and_reviews.md`.

- One head that owns the source and the tests can make an old assertion pass by bending the code. Where old tests exist for what changes, the source raven and the test raven are two flights, and a test that fails against the code is a finding, not a thing the test raven resolves in the source.
- Where no old tests exist, one head writing both is fine, and the unkindness reads the tests for assertions that would pass on wrong code.

## K. How does a raven verify?

Found in the hall, not in the skill; harvested from `archive/Workflows_and_reviews.md`.

- `npx tsc`, then vitest on the named test files, one after the other, never concurrently. Vitest does not typecheck, and a test file can fail `tsc` while every case passes.
- Both steps are written into the prompt by name. A raven told "tests plus typecheck" has skipped the typecheck.
- The full suite is not run by a raven: `Welcome.md` asks for Wally first. The prompt names the test files.

## The price of asking

The raven that answered these six questions cost about 85,000 tokens and fifteen minutes. Loading the skill costs about 4,500. The sheet saves surface and mistakes, not tokens.
