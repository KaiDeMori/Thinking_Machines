# documentation/experience/thinking_time.md

The behaviours below are the ones `documentation/experience/thinking_time.md` states, in its words.

## Shorthands

- Thinking time is the time from Send until the person reveals the reply.
- The conversation page follows the turn through `Waiting_state`: `idle`, `thinking`, `ready`, and `failed`.
- The state line is one fixed sentence per state.

## Thinking time — the deferred reveal and the thinking visuals

- Thinking time spans the waiting states `thinking` and `ready`.
- In the waiting state `thinking`, the person can step into a thinking visual.
- In the waiting state `ready`, the reply waits for the person.

## The deferred reveal

- A reply shows when the person asks for it.
- When a conversation turn ends in `reply_ready`, it is committed with `turn_status` `ready_to_reveal`.
- When a conversation turn ends in `reply_ready`, the conversation page enters `ready`.
- The conversation page composes the reply for display while the person waits.
- Show me shows the reply at once.
- Show me marks the turn `complete` (`mark_turn_revealed`).
- The flip controls page through `complete` turns only.
- A `ready_to_reveal` turn waits for Show me across navigation.
- A `ready_to_reveal` turn waits for Show me across reloads.
- A `ready_to_reveal` turn waits for Show me across browser restarts.
- The conversation page opens in `ready` when the conversation holds a `ready_to_reveal` turn.
- A turn in flight runs on while the person moves elsewhere in the app.
- When the person returns, the conversation page finds the turn in flight again (`registered_conversation_turn`).
- An unload guard (`begin_unload_guard`) spans the turn in flight.
- While a turn is in flight, the browser shows its own leave-site dialog before a reload.
- While a turn is in flight, the browser shows its own leave-site dialog before a closed tab.
- A reload ends a turn in flight.
- A closed tab ends a turn in flight.
- When a reload ends a turn in flight, nothing of that turn is stored.
- When a closed tab ends a turn in flight, nothing of that turn is stored.

## The waiting states

- The conversation page follows the turn through `Waiting_state`: `idle`, `thinking`, `ready`, and `failed`.
- The waiting state `thinking` lasts until the turn settles.
- When the turn settles with a reply, the waiting state changes from `thinking` to `ready`.
- When the turn settles with any other outcome, the waiting state changes from `thinking` to `failed`.
- Through `thinking` and `ready`, the conversation view is hidden.
- Through `thinking` and `ready`, the visual representation looks into the distance.
- The reveal shows the reply.
- The reveal turns the visual representation to the person.
- In `thinking`, the conversation page shows the shelf of thinking visuals.
- In `thinking`, the conversation page shows the state line (`conversation.thinking_state_line`) at the bottom centre.
- In `ready`, the state line changes (`conversation.ready_state_line`).
- In `ready`, Show me appears beneath the state line.
- In `failed`, the conversation page shows the latest `complete` turn.
- In `failed`, the conversation page shows the failure line (`conversation.turn_failed`) with the failure beneath it.
- In `failed`, the conversation page shows the prompt box with the person's text.
- In `idle`, the conversation page shows the latest `complete` turn.
- In `idle`, the conversation page shows the prompt box.
- The state line is one fixed sentence per state.
- A `reply_failed` shows as its system notice (`chat_notice_for`).
- A `could_not_complete` shows as its detail in a monospace block.
- A turn that fails while the person is elsewhere shows its failure once, when they return to the conversation.

## The thinking visuals

- The shelf offers the thinking visuals while the turn is `thinking`.
- A click on a shelf button starts that visual in the thinking visual overlay.
- In the thinking visual overlay, the visual fills the whole viewport.
- Every `thinking` state begins without a visual.
- The person picks a visual anew for every turn, or none.
- `Escape` leaves the visual for the waiting screen.
- When `Escape` leaves the visual, the turn runs on.
- While a visual runs, the overlay makes the page beneath it inert.
- While a visual runs, the overlay locks the document's scrolling.
- While a visual runs, the overlay hides the page's fixed actions.
- While a visual runs, the overlay hides the page's Show me.
- The overlay carries its own Show me.
- In the life cycle step `start`, the overlay creates the visual.
- In the life cycle step `start`, the overlay shows the visual.
- In the life cycle step `start`, the overlay calls `start`.
- `start` begins the visual's opening transition.
- `start` returns at once.
- A visual that fetches content through its `Thinking_visual_context` issues that request in the life cycle step `start`.
- The result of that request arrives later.
- In the life cycle step `finish`, when the turn enters `ready`, the overlay calls `finish`.
- `finish` begins the visual's transition to its rest state.
- When the turn enters `ready`, the overlay's Show me appears.
- The reply shows on Show me.
- Show me ends the visual, and the overlay calls `dispose`.
- `Escape` ends the visual, and the overlay calls `dispose`.
- A failed turn ends the visual, and the overlay calls `dispose`.
- Until the overlay calls `dispose`, the visual runs on.
- Until the overlay calls `dispose`, the visual's animation frames run on.
- Until the overlay calls `dispose`, the visual's pending requests run on.

## The ambient readiness cue

- When the turn enters `ready`, a running visual begins its transition to its rest state.
- When the turn enters `ready` while no visual runs, the page's own Show me appears at the bottom centre of the viewport, beneath the state line.
- When the turn enters `ready` while a visual runs, the overlay's Show me appears at the bottom centre of the viewport.
