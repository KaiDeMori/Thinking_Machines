# Model refusals

How a provider refusal reaches the app, what decides it, and the standing situation on Fable. The plan that works the situation is `Tasks/refusal_source.md`.

## What a refusal is

A refusal is decided on Anthropic's side by a classifier that reads the request, before the model produces any output. The response arrives as HTTP 200 with `stop_reason: "refusal"`, `stop_details: { type: "refusal", category, explanation }`, an empty `content` array, and zero output tokens. Categories on Fable 5.1 are `reasoning_extraction`, `bio`, and `cyber`; Opus 5 applies a narrower set. A refusal is deterministic for an identical request: sending the same body again declines again. A different request text can pass. The `explanation` text names Anthropic's commercial terms and recommends a server-side fallback model to API integrators.

The classifier reads request text. It does not judge what the app is for. Text about the model's own inner working, in either direction, is the pattern behind `reasoning_extraction`.

In the app, `classify_model_response` (`src/anthropic/model_response_outcome.ts`) resolves the response to `refused` with the category and explanation. The conversation turn stores nothing, shows the `refused` system notice with the structured detail beneath it in the waiting area, and leaves the prompt in the prompt box; it never retries on its own (`otis/resolve_and_assemble.md`). Meet-Otis shows the interrupted line with the failure on its status line and stores nothing: a failed typed turn returns the typed message to the textarea, from where the person sends it again, and a failed rather-not-say turn leaves the button in place; a reload discards the unwrapped meeting and restarts it at the opening (`onboarding/meet_otis.md`).

## The situation on Fable

On `claude-fable-5-1`, every conversation turn and the meeting turn is refused with category `reasoning_extraction`, before any output. Observed in the browser with the app's full request at effort `high`: an ordinary factual question on the `learn_about` intent, and the first answer in the meeting. Opus 5 at effort `max` and Sonnet 5 run the same requests without refusal.

The source is found (`anthropic_experiments/fable_refusal_source/`, Findings): the description of the `person_information_write` tool (`src/otis/person_information_tool.ts`). Removing that one tool from the refused request flips it to accepted; removing any other tool does not; the tool alone, under a one-line neutral system text and one short question, is refused. Of its three sentences, the first two each trigger on their own; the third does not. Both triggering sentences describe the tool's content as the model's own assessment of the person and how that assessment reaches the model. A description of the same tool that named the content as plain notes on the person passed in the binding experiment.

Cleared by the same run: the request shape (the binding beta and field, the cache markers, the thinking configuration, the effort), the whole system text (the persona prose, the chat legend, the intent, the notebook stance, the language hint), the conversation (the opening, the recall message with the notes on the person, the person's own text), and every other tool description. The system text and the recall message carry paragraphs about the same content under the same heading and were accepted once the tool was gone, so the classifier reads tool descriptions with a lower threshold than the system text.

## Working rules on this problem

- Never paste the persona prose or a refused request body into a chat with a Fable-based agent. The same classifier reads that chat, and a quoted trigger ends the session. Refer to lines by file and paragraph. A probe prints pass or refuse per variant and maps a triggering paragraph to its file and paragraph index itself, so the text never reaches the chat.
- The user creates every `*.local` input file, never an agent: the harness reports later changes to a file an agent created into that agent's context, whole, which is how the refused request body reached the chat once despite the rule above.
- A tool description is a request text like any other, and the classifier weighs it more heavily than the system text. New or changed tool descriptions on Fable are checked with the probe's candidate form before they go into the code.
- A refusal before output is not billed: zero output tokens observed, and Anthropic's documentation states the same. An accepted probe is billed. Keep every probe short: a small `max_tokens`, one request per variant, no loops that produce long outputs.
- This is a private, non-commercial project on a limited budget. Every experiment is designed to answer its question in as few requests and as few output tokens as it can.

## Decisions

- A fallback model is adopted for the tester release: when a turn is refused on Fable, it runs on the fallback model, and the person is told in the chat, briefly, that this happened. It is built after the source of the refusals is found, since with every request refused a fallback would run Otis on the fallback model throughout. Unverified before that work: whether Anthropic's server-side fallback covers this category (per-category routing is not published, and some categories decline with no fallback), and the permitted target models. The fallback model cannot read Fable's thinking blocks; the API drops them and reports `model_binding_mismatch`, which the binding field the app sends already accepts (`model_providers.md`, The conversation check).
- The app is verified on Fable in the browser after the fix, at effort `max`: the meeting, a conversation turn, and the notebook write. The tester release's defaults may be Fable again; the decision is open.
- The fix was authoring, decided by the user: the `person_information_write` description keeps its structure and its third sentence; the first sentence drops the apposition about the model's sense of the person for two plain adjectives, and the second names the person's latest message instead of what they just said, keeping the quoted heading. The wording was accepted by the probe in the full request before it went into the code (`anthropic_experiments/fable_refusal_source/README.md`, Candidate rounds, `full_A_heading_kept`). The two adjectives in the first sentence are load-bearing: the bare clause was refused on its own, so the sentence stays above the threshold only with a plain tail behind it.
- Leeway from the threshold is open: the accepted wording passes, and a plainer tail for the first sentence would move it further from the line. The candidate form of the probe answers that with one request per variant.
