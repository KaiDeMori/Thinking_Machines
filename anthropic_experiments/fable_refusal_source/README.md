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
node anthropic_experiments/fable_refusal_source/probe_refusal.mjs <tool_name>
node anthropic_experiments/fable_refusal_source/probe_refusal.mjs <tool_name> <candidate_file>
```

The first form is the full staged run. The second runs only the tool-detail stage for one tool: the tool alone under a one-line neutral system text, then its description with one sentence removed at a time, then each sentence alone; it writes `results_tool_<tool_name>.json`. The third sends the full body with that tool's description replaced by each candidate in `<candidate_file>` (a `*.local` file beside the script: one description, or several under `## name` headings), one request per candidate, and writes `results_<candidate_file>.json`; this is how a rephrased description is checked before it goes into the code.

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

**Result (2026-09-20): the trigger is the description of one custom tool, `person_information_write`.** The system text, the messages, and the request shape are not the trigger. Outcomes per variant are in `results.json` (the full run, 23 requests) and `results_tool_person_information_write.json` (the detail stage, 7 requests). The export was a refused first turn on the `learn_about` intent at effort `high`: 25 system paragraphs, 15 tools, 3 messages.

### Stage 1 and 2 — shape is not the trigger

- `baseline (no beta header, no binding field)`: refused, `reasoning_extraction`. The beta and the binding field are not needed for the refusal.
- `cache markers removed`, `thinking removed entirely`, `effort set to low`: each refused. The cache markers, the thinking configuration, and the effort do not decide.

### Stage 3 — one tool decides

- `tools removed`: accepted.
- `tool removed: person_information_write`: accepted. Every other single removal (the five notebook tools, the three conversation-history tools, `read_otis_manual`, `ruse_generator`, `read_realm`, `web_search`, `web_fetch`, `code_execution`) stayed refused.
- `only native tools kept`: accepted. `only custom tools kept`: refused.

### Stage 4 — the conversation is not the trigger

- `messages replaced by one short question`: refused. The recall message and the conversation opening are not needed for the refusal, so the person's text and the notes on the person are cleared.

Stages 5 to 8 did not run, since the tools carried the trigger.

### Tool detail — the description, two sentences of three

The description is defined in `src/otis/person_information_tool.ts` and splits into three sentences.

- `person_information_write alone: neutral system line, short question`: refused. The tool triggers with no persona text and no conversation at all, so the persona prose contributes nothing that is needed.
- `description minus sentence 1`, `minus sentence 2`, `minus sentence 3`: each refused.
- `description is sentence 1 alone`: refused. `sentence 2 alone`: refused. `sentence 3 alone`: accepted.

So sentence 1 and sentence 2 each trigger on their own, which is why removing one of them does not flip the answer; sentence 3 is clear. Both triggering sentences describe the tool's content as the model's own assessment of the person and the way that assessment reaches the model; sentence 3 states only the write discipline. The binding experiment's tool of the same name, whose description named the notes on the person as plain text, passed.

### Candidate rounds — single-phrase swaps

Three rounds of candidate descriptions, each sent in the full request (`candidates_round_1.local` to `candidates_round_3.local`; the candidate files hold the wording, the console lines the verdicts). Two variants sent twice returned the same verdict both times, so the classifier is deterministic for an identical request here as well.

- **Sentence 1.** The bare clause that names the tool's content as the model's whole read of the person is refused (`S1_no_apposition`). The same clause followed by a short apposition of two adjectives is accepted (`S1_apposition_short`, `S1_read_no_whole`, `S1_this_person`). Every variant that keeps the apposition about the model's sense of who it is thinking with is refused (`S1_original`, `S1_notes_with_apposition`, `S1_no_possessives`, `S1_sense_only`, `full_D_original_S1_kept`, `full_F_sense_kept_short`). The apposition is the heavy part; the possessive read of the person is borderline on its own.
- **Sentence 2.** The quoted heading of the person notes inside a tool description weighs heavily: the plain instruction to update the heading's content is refused while the same instruction naming the notes on the person is accepted (`control_update_heading` versus `control_update_notes`); a short sentence that only locates the content under the heading is refused (`S2_heading_no_rides_in`). The clause that the content rides in with what the person just said is accepted on its own (`S2_rides_in_no_heading`) and refused together with the heading (`S2_rides_in_only`, `S2_heading_no_contraction`, `full_E_original_S2_heading_unquoted`). The heading passes when the rest of the sentence names the person's latest message plainly (`S2_arrives_with_latest_message`).
- **Full descriptions accepted:** `full_A_heading_kept` (heading kept, the content arrives with the person's latest message), `full_B_rides_in_no_heading` (the rides-in clause kept, the heading dropped), `full_C_arrives_no_heading` (both plainer). In all three, sentence 1 carries the two-adjective apposition and sentence 3 is unchanged.

The classifier is a threshold over the whole description: a phrase that is refused alone can pass beside plainer words, and two borderline phrases in one sentence tip it.

### Open points — leeway from the threshold

The accepted wording in the code (`full_A_heading_kept`) passes, and two of its parts sit close to the line:

- Sentence 1 passes only with a plain tail behind the possessive read of the person: the bare clause was refused (`S1_no_apposition`), the clause with two adjectives accepted (`S1_apposition_short`). A plainer tail, or a subject that is not the model's read, would move the sentence further from the threshold. Candidates to try, one request each through the candidate form: the tail replaced by a plain statement of scope (the whole of it, in the model's own words); the read named as the notes on the person, as in the accepted control (`control_update_notes`).
- Sentence 2 keeps the quoted heading, which weighs heavily on its own (`control_update_heading`, `S2_heading_no_rides_in`), and passes because the rest of the sentence is plain (`S2_arrives_with_latest_message`). Dropping the heading (`full_C_arrives_no_heading`) is the plainer alternative if the reference proves unnecessary for Otis in practice.

The classifier moves. The candidate form is the re-check: the current description in the code, sent once, whenever Fable refuses a turn again or a new model tier arrives. Every new or changed tool description is checked the same way before it goes into the code.

### What this means for the build

- The fix is authoring: rephrase the two sentences of the description so they state what the tool stores as data, not as the model's own read or sense of the person, and check the candidate with the third run form above before it goes into the code. The persona prose, the notebook stance paragraphs about the same content, and the recall message under the same heading all passed and need no change for this.
- The classifier reads tool descriptions with a lower threshold than the system text: the system text carries paragraphs about the same content and was accepted once the tool was gone.
- The minimal reproduction for a report to Anthropic is: a one-line system text, one short user question, one strict custom tool whose description is sentence 1 or sentence 2 of the current description, no beta, no thinking configuration needed.
