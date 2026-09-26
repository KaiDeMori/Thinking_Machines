# Fallback model — the plan

When a turn on the selected Otis model is refused by the provider, the app runs the same turn once on a fallback model and tells the person in the chat, briefly, that this happened. The plan starts with a decision, since the one refusal source the app has met is fixed and verified (`anthropic_experiments/fable_refusal_source/`, Findings): whether a fallback is still wanted for the tester release is open, and the build below runs only if the answer is yes.

Register: plain, precise engineering English. No line numbers anywhere in this plan; refer to files, functions, sections, and concepts by name.

Evidence and background: `documentation/platform/model_refusals.md` (what a refusal is, how the app resolves it today, the standing decisions), `anthropic_experiments/fable_refusal_source/README.md` (the refusal source and the candidate rounds), `anthropic_experiments/thinking_block_binding/README.md` (the binding of thinking blocks to their model and prefix). Read all three first.

## Why

A refusal is decided by a classifier on Anthropic's side, before any output, over the request text. It is deterministic for an identical request and the classifier moves over time. The app has met one source, a tool description, and removed it; a future persona edit, a new tool description, a new realm body, or a change on Anthropic's side can produce another, and the first place it shows is a tester's session. Today a refused conversation turn resolves as `refused` and is never retried, and a refused meeting turn is re-sent on every reload without a cap (the roadmap's re-send edge). A fallback turns a refused turn into a reply from another model, once, with the person told.

Against it: a fallback hides a refusal from the developer unless the diagnostics make it loud; it runs Otis on a model the person did not select; and with a diffuse trigger it would run every turn on the fallback, which is worse than a visible refusal. That is why the decision comes first.

## Decide first

The user decides, not the implementer:

1. Whether a fallback is wanted at all for the tester release, now that Fable runs. The alternative is the status quo: the `refused` notice with the structured detail, no retry, and the probe's candidate form as the check for every new tool description before it goes into the code.
2. If yes, the fallback model: the next selectable model down from the selected one, or one fixed model. `selectable_otis_model_ids` (`src/anthropic/anthropic_models.ts`) is the roster; the fallback must be a member of `Online_model_id`, since the conversation turn carries online tools.
3. If yes, whether the meeting falls back too, or only the conversation turn. A refused meeting is the worse case today, since it re-sends on every reload.

## Decisions already made

Settled with the user in `documentation/platform/model_refusals.md`, Decisions:

- The fallback runs the refused turn once on the fallback model and the person is told in the chat, briefly, that this happened. The fallback is never retried on a second refusal; a refusal on the fallback model resolves as `refused` the way it does today.
- The fallback model cannot read the selected model's thinking blocks. The API drops them and reports `model_binding_mismatch` in `input_transformations`, which the binding field the app already sends accepts (`otis_conversation_thinking_config`). The reverse holds on the next turn: the fallback model's blocks are dropped when the selected model replays them. Both are degradations, not failures, and both land in the diagnostics log.
- The trigger is a request text like any other. The fallback does not replace the check of new tool descriptions with the probe; it covers what the check did not foresee.

## Open questions for the implementer

To answer from the code and Anthropic's documentation, and to record in the plan before building:

- Whether the API offers a server-side fallback for refusals (the refusal `explanation` recommends one to integrators), which categories it covers, and which target models it permits. If it exists and covers `reasoning_extraction`, the app-side fallback below may reduce to a request field plus the chat notice.
- Where the refused response is detected on the turn path: `drive_tool_loop` (`src/anthropic/anthropic_client_seam.ts`) classifies every response through `classify_model_response`; the conversation turn (`src/otis/conversation_turn.ts`) maps `refused` to its resolved status. The fallback belongs where the whole turn can be re-issued with another model and the tool entries dispatched so far are not lost: a refusal arrives before any output, so on the first round there are none; a refusal on a later round of the tool loop, after tool results, is the case to decide.
- How the turn records which model answered. `record_model_usage` stores the model per response by construction; the stored turn should also carry the model that produced the reply, so the conversation history and the diagnostics can show it.

## Precise plan

Runs only after Decide first says yes.

### The fallback on the turn path

- `run_otis_turn` (`src/otis/run_otis_turn.ts`) reads the selected model at the start of the turn. It gains the fallback model beside it, resolved by the decision above, and hands both to the seam.
- The seam re-issues the request once with the fallback model when the first response of a turn is classified `refused`. The request body is otherwise identical: the same system text, tools, and transcript; the beta and binding field stay, so the selected model's replayed thinking blocks are dropped and reported rather than rejected.
- The outcome carries which model answered and whether the fallback ran. The existing `Otis_reply_outcome` gains that information without a new outcome kind: a fallback reply is a ready reply with a flag.

### The chat notice

- A new system notice states that this reply came from a fallback model because the selected model declined the turn, in one or two sentences, in the register of the other notices (`otis/system_notices.md`, `src/otis/system_notices.ts`). It shows ahead of the reply, the way the `refused` notice shows today.
- The wording exists in English, German, and Spanish (`src/localisation/`), a first draft awaiting the user's review like the other recent labels.

### The meeting

- If the meeting falls back too, meet-Otis runs the same path through `run_otis_turn` by construction. Its status line states the fallback the way it states an interruption today.
- If the meeting does not fall back, the re-send edge stays as it is and is noted in the roadmap.

### Diagnostics

- A fallback lands in the diagnostics log as its own entry, with the category and explanation of the refusal that caused it, so a new refusal source is visible to the developer on the first tester log export.
- The console prints one line per fallback.

## Constraints for every agent

- Reason from the code and from `documentation/` (start at `documentation/INDEX.md`).
- Naming: `loose_snake_case` for files and identifiers; standard abbreviations keep their casing; full English words. Existing names are never changed.
- Comments explain why and how, never what; no history, no dates, no values.
- No git, ever. No servers. No memories, no writes outside this repository, no writes into any temp folder.
- Never quote the persona prose or a refused request body in a chat with a Fable-based agent. Refer to text by file and paragraph.
- Migration is irrelevant; the state is cleared with `tabula rasa` before testing.

## Verification

- Unit: a refused first response followed by an accepted response on the fallback model resolves as a ready reply with the fallback flag; a refusal on the fallback resolves as `refused`; the usage record and the stored turn carry the fallback model.
- Browser, by the user: a turn refused on purpose (a tool description with one of the refused candidates from `anthropic_experiments/fable_refusal_source/candidates_round_1.local`, on a throwaway build) shows the notice and a reply from the fallback model; the next turn on the selected model runs, with the dropped blocks reported in the console.
- Gates: `tsc` clean; the touched test files green; full suite green before the tester release.
