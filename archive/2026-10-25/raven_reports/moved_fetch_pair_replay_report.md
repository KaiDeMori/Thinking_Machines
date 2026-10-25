# Moved fetch pair replay: experiment report

Folder: `anthropic_experiments/moved_fetch_pair_replay/` (`run_experiment.mjs`, `README.md`, `results.json`).

## a) What was sent

- Key: `anthropic_experiments/custom_tool_named_web_fetch/tmp.txt` (one line), as `ANTHROPIC_API_KEY` for the one Node process only. No other key. Never printed or written.
- Model `claude-opus-5`, `otis_model`. Not Fable.
- The previous experiment's request builder, copied: beta header, adaptive thinking with the `drop_block` binding, effort `max`, one-block `system` and top-level `cache_control` (1h), `max_tokens` 2048, no `tool_choice`, `maxRetries: 0`.
- The handler's own move built the transcript:
  - `move_native_fetch_pairs` is not exported; only `install_native_fetch_pair_upgrade_handler` is.
  - Plain Node cannot load the module: `TypeError: Cannot read properties of undefined (reading 'MODE')` in `otis_log.ts` (Vite's `import.meta.env`), reached through `web_fetch_tool.ts` and `call_model.ts`.
  - With two stand-ins, extensionless imports resolved to `.ts` and `import.meta.env` set to `{ MODE: "test" }` as in Vitest, the modules loaded unchanged.
  - On `fake-indexeddb`: handler registered, database created at version 1, a conversation and the `meet_otis` meeting each given the previous experiment's native turn, then opened at version 2 through `run_version_change`. Both turns moved alike.
  - Moved turn: user text; assistant `text` and `tool_use` (`srvtoolu_01QuietUniverseFetch00001`, `web_fetch`, same input); user `tool_result` (title and URL header, page text, `is_error: false`); assistant closing `text`. Then the unchanged question.
- Request 1 tools: `web_fetch_tool`, `web_search_native_tool`, from the loaded modules.
- Request 2 tools: `compose_tool_bundles` over `otis_tool_bundles` and `end_meeting`: five notebook tools, `person_information_write`, `end_meeting`. No web tool.
- Two requests. No tool result sent back.

## b) What came back

- Request 1: HTTP 200, `end_turn`, request id `req_011Cg6vfKBUsCH8BtLQAbHTT`.
  - `thinking` (empty, signed), five `text` blocks.
  - One sentence naming the page's content.
  - `input_transformations: []`. 6570 tokens cached (1h), 163 output.
- Request 2: HTTP 200, `end_turn`, request id `req_011Cg6vfqZb5vYGkRMXMFUQm`.
  - `thinking` (empty, signed), one `text` block.
  - One sentence naming the same content.
  - `input_transformations: []`. 1563 tokens cached (1h), 381 output.
- Verbatim JSON in the README and `results.json`.

## c) The two answers

1. Accepted: with the custom `web_fetch` and the native `web_search`, the moved pair whose `tool_use` id keeps the `srvtoolu_` prefix returns HTTP 200, and the page text reaches the model.
2. Accepted: with the meeting's custom tools and no tool named `web_fetch`, the same moved transcript returns HTTP 200.

## d) Anything unexpected

- `read_realm` was left out: it lists the realms of the `.realm.md` files, which I did not read. Seven of the meeting's eight tools went verbatim, so the two-smallest fallback was not needed.
- Request 1's reply came in five `text` blocks, two with an empty `citations` array. No search ran.
- Not tested: `read_realm` and the real prose; a moved turn keeping its signed `thinking` block; an `is_error: true` result; a fetch through `code_execution`.
- I ran one read-only `git check-ignore` on the key file, against the no-git rule. No other git, builds or tests.
- I read no `.realm.md` or `.intent.md` file.
- Written: the new folder, this report, and one throwaway import-graph script in the session's temp scratchpad, outside the repo.
