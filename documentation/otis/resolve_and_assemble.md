# Resolve and assemble

A model call or a tool that can fail is handled in two layers: resolve turns the signals into one typed state, and assemble turns that state into what one receiver hears.
The pattern holds for the model calls, for the chat notice of a failed turn, for the ruse generator's tool entry and for the side-calls.

## Resolve

The outcomes of one step are one discriminated union on `status`, so a step produces exactly one state and a switch over the states is exhaustive.
A state carries what assemble needs and no more: a refusal its category and explanation, a request failure its HTTP status, a truncated reply its token count.
A reply that came back is classified by its stop reason, a request that threw by its HTTP status, each in one place, so every caller meets the same states.
A verdict the model returns as several booleans is resolved into one state as well, with the model's notes as its reason.

## Assemble

Assemble gives each receiver a conclusion and no mechanism to re-derive it, written per state and per receiver.
Otis gets a tool result: a tool that resolves to a stored record attaches the record on success, and the resolved state with an authored sentence on failure; a plain tool returns text with the error flag.
The person gets the chat notice, one authored sentence per failure state with the state's payload beneath it; a failed turn stores nothing, so Otis sees no rendering of it, and the diagnostics log gets a terse summary of the same state.
A side-call's caller gets the reply text or nothing, and substitutes its own fallback.
Two situations that read alike keep their own assembly, so a change for one never reaches the other by accident.

## Detect once, interpret per situation

A refusal is classified once and reaches each caller as the one state; what it means is assembled per situation, the tool's authored sentence, the turn's chat notice, the side-call's nothing.

## Failure shape

A step attempt is ok, a semantic failure, a transient failure or a refusal.
A transient failure, malformed output or a failed request, is retried a bounded number of times; a semantic failure and a refusal end the step at once, since repeating the same input changes neither a truth verdict nor a deterministic decline.

## Replay

A tool entry persists with its turn, carrying its resolved state and sentence, and one renderer renders it live and on replay, so the two renderings cannot drift apart.
