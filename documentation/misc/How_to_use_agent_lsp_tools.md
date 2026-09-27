# agent-lsp tools

1. Ask the user before starting the server.
2. Load the schemas via `ToolSearch`: `select:mcp__agent-lsp__start_lsp,mcp__agent-lsp__open_document,mcp__agent-lsp__find_symbol`.
3. `start_lsp` with `root_dir` = repo root, `language_id` = `typescript`. Calling it again is harmless, so there is no need to check first.
4. `open_document` on any file under `src/`. Without it: `No Project.`
5. If the first `find_symbol` returns empty, call it again.

`find_symbol` is case-insensitive. Its positions are 0-based. Omit `detail_level`: the output is compact, and hover text comes back empty.

`get_diagnostics` is unsupported; typecheck with `tsc`.
