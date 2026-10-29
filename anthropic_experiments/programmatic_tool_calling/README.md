# programmatic_tool_calling

Open. Whether a client tool declared with `allowed_callers` naming the code execution caller can be called from a browser page: Claude writes Python in the code execution sandbox, the sandbox pauses on each call to the tool, the page answers with a `tool_result`-only message and the response's `container` id, and the code continues. The docs are silent on the browser case (`scratchpad/api_research/programmatic_tool_calling_cheat_sheet.md`).

The closed `container_threading` spike beside this one staged every other shape and never this one: its client tool had no `allowed_callers`, so its caller was always `direct`.

## The spike

`http://localhost:5173/anthropic_experiments/programmatic_tool_calling/index.html`

A manual loop shaped like `drive_tool_loop`, with one addition: the last response's `container` id goes on the next request while the toggle is on. One stub client tool, `calm_grep`, takes one string and answers a fixed count per pattern. The prompt asks for five patterns, so a programmatic run makes five calls from one script.

Three runs, picked with a radio button:

- code execution only: the tool may be called from code alone.
- both: the tool may be called directly or from code; the docs advise one caller per tool without saying why.
- direct only: no `allowed_callers`, the control run.

And the container toggle off as the negative control: the docs say a continuation of a programmatic call is rejected without it.

## What to watch for

- A client `tool_use` block whose `caller` names `code_execution_20260120`: the programmatic shape.
- The response's `container` id, and whether the next request carries it.
- The continuation: a 400 that names the container, or the code going on.
- How many client calls one script made, against the five patterns asked.
- In the both run, which caller Claude chose.

## Findings

Not run yet.
