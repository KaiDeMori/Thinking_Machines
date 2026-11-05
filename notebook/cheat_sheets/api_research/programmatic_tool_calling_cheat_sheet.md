# Programmatic tool calling (Claude API)

Claude writes Python that calls your tools as functions inside the code execution container.
Your tool results return to the running code, not into Claude's context.
Only the script's final output reaches Claude.
Use it for many tool calls or large intermediate results.

## Relation to the code execution tool

- Not a separate tool. It is a mode of the code execution tool and needs `code_execution_20260120` or later.
- Code execution alone is server-side: bash and file operations in a sandbox, run by the API within the same request. You send nothing back.
- With programmatic tool calling the sandbox pauses on each call to one of your tools and hands it to you. You answer, the code continues.
- Versions, none needs a beta header: `_20250825` bash and files. `_20260120` adds REPL state persistence and programmatic tool calling. `_20260521` is the same runtime, its tool description also mentions the per-cell time limit.

## Enable

```typescript
tools: [
  { type: "code_execution_20260120", name: "code_execution" },
  {
    name: "query_database",
    description: "Execute a SQL query. Returns rows as JSON objects.",
    input_schema: {
      type: "object",
      properties: { sql: { type: "string" } },
      required: ["sql"],
    },
    allowed_callers: ["code_execution_20260120"],
  },
]
```

- `allowed_callers`: `["direct"]` is the default, `["code_execution_20260120"]` means code only. Both is allowed, the docs advise one per tool.
- `_20260521` works in `allowed_callers` too. Responses always say `code_execution_20260120`.
- `allowed_callers` guides Claude, it does not block: handle a direct `tool_use` for any tool you define. Not a security boundary.

## Flow

1. Request: code execution tool plus tools with `allowed_callers`.
2. Claude writes Python. Your tools are `async` functions taking one dict and returning a string, e.g. `rows = json.loads(await query_database({"sql": "..."}))`. Parallel calls via `asyncio.gather`.
3. At a call the sandbox pauses. The response has `stop_reason: "tool_use"`, a `server_tool_use` block (`name: "code_execution"`, `input.code`), your `tool_use` block with `caller: {type: "code_execution_20260120", tool_id: <id of the server_tool_use>}`, and top-level `container: {id, expires_at}`.
4. You run the tool and send a new request:
   - full history, assistant content as returned
   - a user message with only `tool_result` blocks: no text, content as string or text blocks (no images or documents)
   - top-level `container` set to that id, the API rejects the continuation without it
   - the same `tools` array
5. Repeat from 3 until the code finishes. The response then holds the code execution result (`stdout`, `stderr`, `return_code`) and Claude's answer.

## Limits

- Pending call: answer within about 4 minutes, else `TimeoutError` is raised inside the code (270 s in the docs' text). Claude typically retries.
- Python cell: 90 s wall clock. Over it: a normal result with non-zero `return_code` and a `detection_timeout` status.
- Whole tool call over the maximum execution time (not stated): error code `execution_time_exceeded`.
- Container: new per request unless you pass `container`. Hard limit 30 days from creation. `expires_at` is a shorter rolling value. Expired: error, resend without `container`.
- Sandbox: Python 3.11, Linux x86_64, 5 GiB RAM, 5 GiB disk, 1 CPU, no internet, preinstalled libraries only (pandas, numpy, scipy, matplotlib and more).

## Constraints

- `strict: true` tools and `disable_parallel_tool_use: true`: not supported.
- `tool_choice` cannot force a programmatic call. Naming a tool whose `allowed_callers` lacks `"direct"` returns 400 `invalid_request_error`.
- Recursive `$ref` in `input_schema` plus a code execution caller returns 400 `Circular $ref detected`. Keep that tool direct-only or unroll the recursion.
- Not callable from code: MCP connector tools, `computer_toolset_20260801`, `browser_toolset_20260801`.
- Platforms: Claude API, Claude Platform on AWS, Foundry (Hosted on Anthropic deployments only, Azure-hosted returns 400). Not Bedrock, not Vertex.
- Models: Opus 4.5+, Sonnet 4.5+, Haiku 5.5 (claude-api skill), not Haiku 4.5. Models API: `capabilities.code_execution` means code can call your tools. `capabilities.server_tools.code_execution.supported` is plain code execution only.

## Cost and fit

- Billed like code execution: container time, minimum 5 minutes, 1,550 free hours per organization and month, then $0.05 per hour per container. Programmatic results do not count as tokens, only the final code result and Claude's response.
- Strong fit: fan-out over many items, large results to filter or aggregate, iterative search and retrieval.
- Weak fit: strictly sequential steps where Claude must reason over each result, a few small calls (container and script overhead can exceed the savings), tools needing user feedback between calls.
- Anthropic's internal evals: about 38 percent fewer billed input tokens on a 75-tool benchmark at equal accuracy. About 8 percent more cost with only one or two sequential calls per turn. Typically 20 to 40 percent savings with 10 to 49 tool definitions.
- Measure billed input tokens with and without `allowed_callers` on your own traffic.

## Tool design

- Describe the output format in the tool description (JSON shape, field types). Claude parses the string in code.
- Return concise, structured data. Results are strings that may end up interpreted as code, so validate external data.

## Where things run

- The Python script runs in Anthropic's sandbox, never in the page or on your machine. Your tools run in your client, in a web app that is the page.
- Each pause is a real round trip: response with `tool_use`, then your request with `tool_result`. What disappears is model re-sampling and context growth between the calls.
- Not discussed in the docs, open for a pure web page: calling the API directly from a page (key exposure, SDK opt-in) and what your tools can reach (files, processes, cross-origin requests).
- Without the managed feature (Bedrock, Vertex, or you want to own it) the docs name two do-it-yourself variants: your own code tool run client-side (untrusted code outside a sandbox), or a self-managed sandbox (no egress, your own protocol for calls out, complex).
- Inference, not in the docs: in a page, a Web Worker or sandboxed iframe could be that sandbox.

## Fit for verb-style tools

Inference from the docs, not documented advice.

- Matches the shape: a tool is a function with one dict in and one string out. Bounded one-line answers suit it. Images and documents are rejected in results.
- A zoom ladder (count, where, what) can run as one script. Only the final printout enters Claude's context.
- A machine-readable output variant would let the script use `json.loads`.
- Weak spot: ladders where Claude must decide after every step.

## Unverified or undocumented

- Final result block type: the programmatic page shows `code_execution_tool_result`, the code execution page and the claude-api skill name `bash_code_execution_tool_result`. Handle both.
- Idle container: checkpointed and restorable (code execution page) or reclaimed (programmatic page).
- Full model list (use the Models API). Streaming, Batch API, prompt caching and `eager_input_streaming` combined with programmatic calling.
- Tool runner and SDK helper support for `allowed_callers`: not in the TypeScript and Python skill docs.
- Whether parallel calls arrive in one response.
- ZDR eligibility: the pages defer to the data retention doc. Container data is kept up to 30 days.

## Sources

"Undocumented" means these pages are silent.

- https://platform.claude.com/docs/en/agents-and-tools/tool-use/programmatic-tool-calling
- https://platform.claude.com/docs/en/agents-and-tools/tool-use/code-execution-tool
- claude-api skill: platform table, model notes.
