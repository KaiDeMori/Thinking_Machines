# Error transparency — the chat / Otis split (main turn)

A suggestion for what each audience sees when a main topic turn does not produce a normal reply. Scope: the main chat with Otis only (`run_otis_turn` → `request_otis_reply` / `drive_tool_loop`). Side-calls and the ruse flow are out of scope here — the ruse tool already has its own per-state assembly, and the side-calls follow in a later pass.

## Principles

- **Third voice.** The notice is spoken by the machinery, not by Otis — rendered in chat as a visually distinct system block, in the spirit of the ruse statement card.
- **Both see the notice.** The same fixed sentence appears in the visible chat and in Otis's history. Otis is told the person has already seen it, so Otis never restates it.
- **Otis additionally gets the background.** Everything variable the API gave us rides with the turn, rendered into the to_otis history only. Otis can answer questions about it.
- **English by design.** Error text is technical truth; translating it would obfuscate. No i18n on any of these strings.
- **Persisted with the turn.** The resolved status and its detail are stored, so live and replay render identically.
- **Flat, no realm.** No standing prose layer about errors; the background block carries its own one-line framing.

## The split rule

> **Chat gets one fixed authored sentence per state; Otis gets all variable data.**

The chat notice is an authored template (per `planning/otis/string_templating.md`, `{{}}` slots) — stable, general, no API vocabulary beyond what the person can act on. The Otis background is assembled in TS from the state payload — labeled raw values, not prose. Nothing variable ever leaks into the chat notice except the explicitly declared slots below.

## The states

Classification comes from the shared resolve layer (`classify_model_response` + the existing thrown-error interpretation). `pause_turn` is not listed — it is a resume signal handled inside the loop, never a terminal state.

### Model-level (HTTP 200, non-normal stop)

**`refused`** — `stop_reason: "refusal"`; deterministic, never retried.
- Chat: `The model declined to continue this conversation turn. This was decided by the provider's safety system, not by Otis.`
- Otis background: `category` and `explanation` from `stop_details` (either may be absent), plus the framing that re-sending the identical request cannot change the outcome.

**`reply_truncated`** — `stop_reason: "max_tokens"`; the partial reply text is real and is still shown, the notice follows it.
- Chat: `Otis's reply was cut off at the length limit.`
- Otis background: the configured `max_tokens`, output token count from `usage`.

**`context_exhausted`** — `stop_reason: "model_context_window_exceeded"`.
- Chat: `This conversation has outgrown the model's context window. A new topic is the way forward.`
- Otis background: none beyond the state itself.

**`reply_empty`** — `end_turn` with no text blocks (today's `otis_no_text_reply_notice`, folded into this system).
- Chat: `The reply contained no text.`
- Otis background: the content block types that were present.

**`tool_rounds_exhausted`** — our own `max_tool_rounds` guard; deterministic, ours.
- Chat: `Otis kept using tools past the round limit, so the turn was stopped.`
- Otis background: the round limit value.

### Request-level (the call threw)

All of these additionally carry `request_id` in the Otis background when the SDK provides one.

**`request_unreachable`** — no HTTP status came back (the CORS / offline signature).
- Chat: `The request never reached Anthropic — you may be offline, or the network is blocking it.`
- Otis background: the raw error message.

**`access_rejected`** — HTTP 401 / 403.
- Chat: `Anthropic rejected the app's access. The API key can be re-checked on the configuration page.`
- Otis background: HTTP status, `error.type` (distinguishes key / permission / billing), raw message.

**`provider_transient`** — HTTP 429 / 500 / 529. Note: the SDK has already auto-retried twice before we see this.
- Chat: `Anthropic's service could not handle the request right now (HTTP {{http_status}}). Sending again in a moment usually works.`
- Otis background: HTTP status, `error.type`, raw message, `retry-after` seconds when present.

**`request_invalid`** — HTTP 400 / 404 / 413; a bug on our side, re-sending cannot fix it.
- Chat: `The app sent a request Anthropic could not accept — this is a bug in the app, not something re-sending will fix.`
- Otis background: HTTP status, `error.type`, raw message (it names the offending field).

## How Otis receives it

On the next turn, the failed turn re-enters the history as: the user's prompt (it stays — the record is honest), then the notice and the background as one non-Otis block in the projection, in place of `otis_reply`. The block opens with a fixed framing line, roughly:

> The turn above did not complete. The person has seen the notice; do not repeat it. The details below are for you — answer questions about them if asked.

Live turn and replay build this block from the same stored state, so they match by construction.

## Mechanics (sketch, not binding)

- The notices and the framing line are authored sections in one markdown file, loaded like the activity texts, filled via `text_template.ts`.
- The states are the discriminated union produced by the shared resolve layer (`model_response_outcome.ts`); the thrown-error states extend today's `interpret_connection_failure` categories.
- `Stored_turn` gains a resolved-status arm carrying the state and its payload.

## Open

- **Retry affordance.** `provider_transient` and `request_unreachable` are the retryable states; whether they keep today's re-run-on-reload behavior or persist-with-a-retry-button interacts with the interrupted-turn `[OPEN]` item — user's call.
- **Wording.** The chat sentences above are drafts; final wording is the user's.
- Whether `reply_truncated` and `reply_empty` warrant persistence as states or stay presentational — they have no revise-and-retry story, but the replay-identical rule suggests storing them anyway.
