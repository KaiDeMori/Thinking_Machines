# fable_refusal_source

The **refusal-source probe**: which part of the app's conversation request makes `claude-fable-5-1` refuse every turn with category `reasoning_extraction`? Nothing here ships.

Background: every conversation turn and meeting turn on Fable is refused before any output, while Opus 5 and Sonnet 5 accept the same body. The binding experiment (`../thinking_block_binding/`) showed Fable accepting a short Otis-phrased system prompt with a custom tool, so the trigger is in the app's own request content. The situation, the evidence, the working rules, and the decisions are in `../../documentation/platform/model_refusals.md`; the plan is `../../Tasks/refusal_source.md`.

## The question

Which paragraphs of the system text, which tool descriptions, or which messages of one refused request flip the answer from refused to accepted when removed, and what is the shortest request that is still refused?

## Build

One script — `probe_refusal.mjs`, run with Node from the repo root against the installed `@anthropic-ai/sdk`. It replays one refused request body with one thing removed at a time, in stages:

1. **Baseline** — the export with the binding beta header and the `thinking.block_binding` field dropped, so the shape under test is the plainest one. Expected refused; an accepted baseline stops the run.
2. **Request shape** — the cache markers removed; the replayed thinking blocks removed, when the export has any; `thinking` removed entirely; effort set to `low`. A removal that stays refused is folded into the base, so every later accepted variant carries as little as possible.
3. **Tools** — all tools removed; if that flips, one variant per tool, then native-only and custom-only.
4. **Messages** — the conversation replaced by one short question the script authors; if that flips, the recall message and the conversation opening removed on their own.
5. **Prefix search** — only when stages 3 and 4 leave the system text as the sole suspect. The base becomes the short question without tools when that is still refused. Binary search over the length of the paragraph prefix names the first triggering paragraph, then the same search over the suffix after it, up to four paragraphs.
6. **Confirmation** — the full text minus each found paragraph; if no single removal flips, leave-one-out over every paragraph.
7. **Sentence level** — for each paragraph whose removal flips, the full text with one sentence of that paragraph removed at a time.
8. **Minimal reproduction** — the found paragraphs alone, the short question, no tools.

The system text is split into paragraphs on blank lines, the way `assemble_otis_system_prompt` joins the layers, and every paragraph is matched against the prose files (`otis/Otis.md`, `otis/chat_legend.md`, `otis/notebook_stance.md`, `otis/intents/`, `otis/onboarding/`). A paragraph is named `file:index`, or `system:index` when no file holds it (the language hint section). Tools are named by their `name`. Nothing from the request or a response is printed, logged, or written.

Every request is sent once; refusals are deterministic and a refusal before output is not billed. `max_tokens` is tiny on every variant. A request budget caps the whole run.

## Input files

Both live beside the script and are gitignored by the `*.local` rule. No agent reads either with a file tool.

- `api_key.local` — the temporary key, one line. `ANTHROPIC_API_KEY` in the environment takes precedence.
- `refused_request.local` — the exact body of the refused POST to the messages endpoint, copied from the browser's network tab, as JSON. The script refuses to run without `system`, `messages`, and `model`.

## How to run

```
node anthropic_experiments/fable_refusal_source/probe_refusal.mjs
```

The console shows one line per variant — `label: accepted | refused (<category>) | error <status>` — and a summary line per stage. `results.json` beside the script holds `{ label, outcome, category?, stop_reason?, http_status?, output_tokens? }` per variant and nothing else.

## What to watch for

- **Baseline accepted**: the beta header and binding field are the trigger, or the export is not the refused request. Nothing else runs.
- **Stage 2 flips**: the shape, not the content, decides — a finding on its own.
- **Stage 3 or 4 flips**: the tools or the conversation carry the trigger; the per-item lines name which. The system text search does not run.
- **Stage 5 finds nothing**: no prefix of the system text is refused on its own; the trigger is diffuse, and stage 6's leave-one-out is the only handle.
- **An `error 400`** on a variant means the cut produced an invalid body (a tool result without its tool, an empty system); it is not a verdict on the content.

## Definition of done

1. Per stage, what flipped and what did not, each claim naming the variant label it comes from.
2. The triggering fragments as `file:paragraph_index`, and at sentence level the sentence's ordinal within the paragraph.
3. The minimal reproduction described by structure, never by text.
4. Recorded in *Findings* below, with the date, since the classifier moves.

## Findings

Not run yet.
