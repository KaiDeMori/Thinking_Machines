# documentation/experience/thinking_time.md

The behaviours below are the ones `documentation/experience/thinking_time.md` states, in its words.

## Shorthands

- The conversation page follows the turn through `Waiting_state`: `idle`, `thinking`, `ready`, and `failed`.
- The state line is one fixed sentence per state.

## The deferred reveal

- Through `thinking` and `ready`, the conversation view is hidden. A reply shows when the person asks for it, and Show me marks the turn `complete` (`mark_turn_revealed`).
- The conversation page composes the reply for display while the person waits.
- The page composes the reply for display before Show me appears, so a click on Show me cannot come before the reply is composed.
- Once the reply is composed, Show me shows it at once: it marks the turn `complete` (`mark_turn_revealed`) and shows the reply.
- The page composes the reply for display before Show me appears, and only Show me waits for it: the state line, the shelf of thinking visuals, the prompt box, the conversation view, the page selector, Sort conversation, and the visual representation follow the waiting state.
- Otis's replies render through one pipeline.
- The page selector pages through `complete` turns only.
- The conversation page opens in `ready` when the conversation holds a `ready_to_reveal` turn.
- A turn in flight runs on while the person moves elsewhere in the app.
- When the person returns, the conversation page finds the turn in flight again (`registered_conversation_turn`).
- An unload guard (`begin_unload_guard`) spans the turn in flight.
- A reload ends a turn in flight, and nothing of that turn is stored.

## The waiting states

- The conversation page follows the turn through `Waiting_state`: `idle`, `thinking`, `ready`, and `failed`.
- Through `thinking` and `ready`, the visual representation looks into the distance. The reveal turns the visual representation to the person.
- In `thinking`, the conversation page shows the state line (`conversation.thinking_state_line`) at the bottom centre. In `ready`, the state line changes (`conversation.ready_state_line`), and Show me appears beneath the state line.
- Show me shows exactly while the waiting area carries the `ready` mark, and it takes focus when it appears.
- While the conversation page opens, Show me is hidden in every waiting state.
- In `failed`, the conversation page shows the latest `complete` turn, the failure line (`conversation.turn_failed`) with the failure beneath it, and the prompt box with the person's text.
- In `idle`, the conversation page shows the latest `complete` turn.
- A `reply_failed` shows as its system notice (`chat_notice_for`).

## The thinking visuals

- The shelf offers the thinking visuals while the turn is `thinking`.
- A click on a shelf button starts that visual in the thinking visual overlay.
- While a visual runs, the overlay makes the page beneath it inert.
- While a visual runs, the overlay locks the document's scrolling.
- The result of that request arrives later.
- In the life cycle step `finish`, when the turn enters `ready`, the overlay calls `finish` and its Show me appears. Until the overlay calls `dispose`, the visual runs on. Show me ends the visual, the overlay calls `dispose`, and the reply shows.
- `Escape` ends the visual, and the overlay calls `dispose`.
- A failed turn ends the visual, and the overlay calls `dispose`.
- Until the overlay calls `dispose`, the visual's animation frames run on.
