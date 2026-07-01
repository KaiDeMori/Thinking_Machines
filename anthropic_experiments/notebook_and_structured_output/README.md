# notebook_and_structured_output

The **M4 (The Notebook) where-to-drive** spike. A throwaway that de-risks two API shapes the Notebook milestone needs, before any real app code is written. Nothing here ships.

Prior spike (`../browser_direct_call/`) already proved a static page can reach the Anthropic Messages API browser-direct. This one assumes that and goes one level up: **structured output** and the **`notebook_* ` tool-call round-trip**.

---

## The two questions

1. **Schema-valid structured output.** The meet-Otis close is a structured-output call that seeds the notebook home page `about the user` (see `../../planning/otis_notebook.md`, `../../planning/new_user_onboarding.md`, `../../planning/model_providers.md`). Does `output_config.format` with a JSON schema work **browser-direct**, and does a realistic seed schema validate? Specifically: are the structured-output schema limits (no `minLength`/`maxLength`/`minItems`; `additionalProperties: false` required on every object; `enum` allowed) actually the binding constraints?

2. **The `notebook_*` tool-call shape.** The five custom tools from `../../planning/otis_notebook.md`:

   ```
   string[] notebook_page_titles()
   string   notebook_read_page(string page_title)
   string   notebook_create_page(string page_title)
   string   notebook_write_page(string page_title, string full_page_content)
   string   notebook_delete_page(string page_title)
   ```

   The load-bearing design decision to verify: each call returns a **plain-language string + the tool-result `is_error` flag** (the native Anthropic convention), never a bare bool/enum — and the error strings **teach** (`write` before `create` → *"Create it first…"*; `delete` the home page → *"…it's the notebook's home page."*). Does the model round-trip these tools, read our string results, and self-correct on a teaching error?

---

## Build

One file — `index.html`. Vanilla HTML + the official `@anthropic-ai/sdk` loaded as an ESM module from a CDN (no build step), `dangerouslyAllowBrowser: true` (same browser-direct setup the prior spike verified). Three buttons:

- **1 — Seed `about the user` (structured output).** One `messages.create` with `output_config.format`, feeding a short fake meet-Otis transcript; parses and prints the schema-valid object.
- **2a — Notebook handler behaviour (no API).** Runs the in-memory notebook handler through create / write / write-before-create / duplicate-create / protected-home-page / read-missing / delete. Deterministic, no key needed — proves the teaching-error design end to end.
- **2b — Live notebook tool loop.** A manual agentic loop: the model drives the five tools against the same in-memory notebook; each `tool_use` is executed and returned as a `tool_result` string + `is_error`, until `end_turn`. Prints every call, our result, and the final notebook.

Shared controls: model (defaults to `claude-haiku-4-5`, the dev model; swap to `claude-opus-4-8` for the real Otis) and a `strict: true` toggle for the tool schemas.

> The spike proves the **mechanics** only. Whether Otis's notebook *behaviour* is good is judged by a human using the app, not by reading this loop (see `../../CLAUDE.md` → "Judging Otis").

## How to run

Serve over http (don't rely on `file://`) — e.g. the VS Code **LiveServer** used for the prior spike — then open `notebook_and_structured_output/index.html`, paste a real key, and click the three buttons in order (2a needs no key).

## What to watch for

- **Structured output:** HTTP 200 and a parsed object whose keys match the schema → works. A **400 mentioning an unsupported keyword** would mean the schema limits bite harder than expected (adjust and re-record). Watch `stop_reason` for `refusal` / `max_tokens`.
- **`strict: true`:** does enabling it 400 on any of the five tools? If so, uncheck it, confirm the loop still works, and record that strict is unavailable for this shape.
- **Teaching errors (2a):** the write-before-create, duplicate-create, and both protected-home-page rows must come back `is_error: true` with the teaching string.
- **Live loop (2b):** the model should `create` before `write`; if it ever writes first, our `is_error` teaching result should make it self-correct on the next turn. Note whether behaviour differs between Haiku and Opus.

## Definition of done

1. State plainly: **structured output works / doesn't work browser-direct**, with the exact `output_config.format` shape that worked and which schema constraints were the real limits.
2. State plainly: **the `notebook_*` string-result + `is_error` shape round-trips**, and whether `strict: true` is usable.
3. Record both in *Findings* below.
4. Fold the reusable findings into `../../planning/model_providers.md` (structured-output / custom-tool notes) and, if the tool shape shifts, `../../planning/otis_notebook.md`.

---

## Findings

**Result (2026-07-01): both M4 API shapes WORK browser-direct — verified on `claude-haiku-4-5` (the dev model).** The Notebook milestone's where-to-drive clears; nothing in the assembler or storage plan needs rethinking to carry these calls, and the build copies the shapes here directly.

### 1 — Structured output (the `about the user` seed)

- `messages.create` with `output_config: { format: { type: "json_schema", schema } }` returned **HTTP 200, `stop_reason: end_turn`**, and a text block of schema-valid JSON we parsed directly (~3.9 s, 704 in / 219 out).
- The seed schema validated as-is: a five-field object with an **array** (`interests`), an **`enum`** (`voice_calibration`), `additionalProperties: false`, and **no** `minLength`/`maxLength`/`minItems`. No 400 — so those omitted keywords are indeed the binding limits (structured outputs reject them), while `enum`, arrays, and nested objects are fine.
- The generated home page landed in exactly the intended register — a **sketch held lightly** ("suggests someone who…", "likely benefits from…"), not "you are X". So the *shape* of the seed (structured fields including a markdown field) is worth keeping; whether to render the page from the fields or store the markdown field verbatim is now a free design call, not a risk.
- For the real code, `messages.parse()` is the ergonomic wrapper over this exact wire shape (plan of record); the spike used raw `output_config.format` to prove the shape the Anthropic-native assembler emits.

### 2a — Notebook handler + teaching errors (deterministic, no API)

Every branch behaves as designed, returning `{ text, is_error }`:
- write-before-create → `is_error:true`, *"Create it first with notebook_create_page, then write."*
- duplicate create, `create`/`delete` on the protected `about the user` home page, and read-missing → all `is_error:true` with the string that carries the rule.
- normal create → write → delete → `is_error:false`.

The **`is_error` flag + plain-language string** (not a bool/enum) is confirmed as the shape to build.

### 2b — Live tool loop (`claude-haiku-4-5`, strict schemas on)

- The manual agentic loop round-trips cleanly: the model emits `tool_use`, we execute against the in-memory notebook and return `tool_result` (string + `is_error`), it reads the result and continues to `end_turn`.
- **Even Haiku shows the intended discipline:** it **listed** (`notebook_page_titles`) → **read** the home page → did a single **whole-page integrate** into `about the user`, *keeping the existing seed line* (accrete, don't clobber — the anti-drift behaviour we wanted). It did **not** spawn a dynamic page — the V1 "door built but shut" holds without extra prompting.
- No teaching error fired because Haiku didn't misbehave; 2a covers that path deterministically.
- The loop ran with the **`strict: true`** tool toggle in its default-on state and succeeded → strict tool schemas are usable for the `notebook_*` shape. (A strict-off A/B wasn't separately captured; flip the checkbox to confirm the negative if ever needed.)

### What this means for the build

- No blockers. The `notebook_*` tools ship as the five signatures in `../../planning/otis_notebook.md`, with string + `is_error` results and the teaching-error copy taken straight from the handler here.
- The onboarding seed call ships as `output_config.format` (or `messages.parse()`) with a schema in the family tested here.
- Open, but **not gating** — decide cheaply during the build: seed as structured-fields-rendered vs a single markdown field; whether to enable `strict` in production.
- Still worth a later look (not here): Opus vs Haiku behaviour on the loop, and whether dynamic pages ever tempt over-jotting once actually enabled.
