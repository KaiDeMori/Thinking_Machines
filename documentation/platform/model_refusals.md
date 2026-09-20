# Model refusals

How a provider refusal reaches the app, what decides it, and the standing situation on Fable. The plan that works the situation is `Tasks/refusal_source.md`.

## What a refusal is

A refusal is decided on Anthropic's side by a classifier that reads the request, before the model produces any output. The response arrives as HTTP 200 with `stop_reason: "refusal"`, `stop_details: { type: "refusal", category, explanation }`, an empty `content` array, and zero output tokens. Categories on Fable 5.1 are `reasoning_extraction`, `bio`, and `cyber`; Opus 5 applies a narrower set. A refusal is deterministic for an identical request: sending the same body again declines again. A different request text can pass. The `explanation` text names Anthropic's commercial terms and recommends a server-side fallback model to API integrators.

The classifier reads request text. It does not judge what the app is for. Text about the model's own inner working, in either direction, is the pattern behind `reasoning_extraction`.

In the app, `classify_model_response` (`src/anthropic/model_response_outcome.ts`) resolves the response to `refused` with the category and explanation. The conversation turn stores the turn as `complete` with `resolved_status: refused` and shows the `refused` system notice with the structured detail beneath it; it never retries (`otis/resolve_and_assemble.md`). Meet-Otis shows the interrupted line on its status line and leaves the pending turn unfinished, so the turn re-runs on the next load with no attempt cap (the roadmap's `[OPEN]` re-send edge): a refused meeting turn is re-sent, and refused again, on every reload.

## The situation on Fable

On `claude-fable-5-1`, every conversation turn and the meeting turn is refused with category `reasoning_extraction`, before any output. Observed in the browser with the app's full request at effort `high`: an ordinary factual question on the `learn_about` intent, and the first answer in the meeting. Opus 5 at effort `max` and Sonnet 5 run the same requests without refusal.

What the binding experiment (`anthropic_experiments/thinking_block_binding/`) established on Fable at effort `high`, with the same beta header and binding field the app now sends and a `person_information_write` tool present: a short system prompt in Otis's own register was accepted; a system prompt that described itself as a test fixture for an API experiment was refused with the same category, before any output. So neither the request shape nor the idea of Otis is the trigger. Something in the app's own request content is, and which part is unknown.

Ruled out: the meeting-specific layers (the ordinary turn is refused too) and the person's own text (a benign about-me answer, unchanged from earlier sessions on other models). Early Fable tests long before the notebook ran a different app with different prose and are no evidence either way.

Suspects, by location and never quoted here:

- `otis/Otis.md`, the bold paragraph about numbers, its closing sentences: they describe what the model discloses and withholds about its own working process.
- `otis/Otis.md`, the second paragraph: the sentence about answering plainly when asked what it is, and the open question that follows.
- `otis/chat_legend.md`: the sentence listing what the person cannot see, which names the instructions themselves.
- The tool descriptions composed on every turn: the ruse_generator tool (an activity about altered statements), the conversation-history tools, the manual tool, and the realm tool with its roster.
- The beta header `thinking-binding-controls-2026-08-01` with `thinking.block_binding`: weak, since the experiment passed with both, but it is the one part of the request shape that is new and it names thinking.

## Working rules on this problem

- Never paste the persona prose or a refused request body into a chat with a Fable-based agent. The same classifier reads that chat, and a quoted trigger ends the session. Refer to lines by file and paragraph. A probe prints pass or refuse per variant and maps a triggering paragraph to its file and paragraph index itself, so the text never reaches the chat.
- A refusal before output is not billed: zero output tokens observed, and Anthropic's documentation states the same. An accepted probe is billed. Keep every probe short: a small `max_tokens`, one request per variant, no loops that produce long outputs.
- This is a private, non-commercial project on a limited budget. Every experiment is designed to answer its question in as few requests and as few output tokens as it can.

## Decisions

- A fallback model is adopted for the tester release: when a turn is refused on Fable, it runs on the fallback model, and the person is told in the chat, briefly, that this happened. It is built after the source of the refusals is found, since with every request refused a fallback would run Otis on the fallback model throughout. Unverified before that work: whether Anthropic's server-side fallback covers this category (per-category routing is not published, and some categories decline with no fallback), and the permitted target models. The fallback model cannot read Fable's thinking blocks; the API drops them and reports `model_binding_mismatch`, which the binding field the app sends already accepts (`model_providers.md`, The conversation check).
- Until the source is found, the tester release's defaults cannot be Fable.
- If the source turns out to be a few sentences of the persona prose, the fix is authoring: keep the disposition, drop the description of the inner process. That is the user's craft, decided by the user.
