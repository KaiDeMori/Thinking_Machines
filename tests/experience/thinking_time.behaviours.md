# documentation/experience/thinking_time.md

The behaviours below are the ones `documentation/experience/thinking_time.md` states, in its words.

## Shorthands

- The conversation page follows the turn through `Waiting_state`: `idle`, `thinking`, `ready`, and `failed`.

## The deferred reveal

- Otis's replies render through one pipeline.
- A turn in flight runs on while the person moves elsewhere in the app.
- An unload guard (`begin_unload_guard`) spans the turn in flight.
- A reload ends a turn in flight, and nothing of that turn is stored.

## The waiting states

- In `failed`, the conversation page shows the latest `complete` turn, the failure line (`conversation.turn_failed`) with the failure beneath it, and the prompt box with the person's text.
