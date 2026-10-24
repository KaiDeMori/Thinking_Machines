# Thinking time — the deferred reveal and the thinking visuals

Thinking time is the time from Send until the person reveals the reply. It spans the waiting states `thinking`, while Otis works and the person can step into a thinking visual, and `ready`, while the reply waits for the person.

## The deferred reveal

Source folders: `src/pages/`, `src/storage/`.

A reply shows when the person asks for it. When a conversation turn ends in `reply_ready`, it is committed with `turn_status` `ready_to_reveal`, and the conversation page enters `ready`. The page composes the reply for display before Show me appears, so Show me shows it at once: it marks the turn `complete` (`mark_turn_revealed`) and shows the reply. The conversation page shows a reply through the markdown pipeline, its sanitising step included. The page selector pages through `complete` turns only.

A `ready_to_reveal` turn waits for Show me across navigation, reloads, and browser restarts: the conversation page opens in `ready` when the conversation holds one. A turn in flight runs on while the person moves elsewhere in the app, and the page finds it again on return (`registered_conversation_turn`). An unload guard (`begin_unload_guard`) spans the turn in flight: before a reload or a closed tab, the browser shows its own leave-site dialog. A reload or a closed tab ends a turn in flight, and nothing of it is stored.

## The waiting states

Source folder: `src/pages/`.

The conversation page follows the turn through `Waiting_state`: `idle`, `thinking`, `ready`, and `failed`. `thinking` lasts until the turn settles: a reply leads to `ready`, any other outcome to `failed`. Through `thinking` and `ready`, the conversation view is hidden and the visual representation looks into the distance; the reveal shows the reply and turns the representation to the person.

- `thinking` — the shelf of thinking visuals, and at the bottom centre the state line (`conversation.thinking_state_line`).
- `ready` — the state line changes (`conversation.ready_state_line`), and Show me appears beneath it.
- `failed` — the latest `complete` turn, the failure line (`conversation.turn_failed`) with the failure beneath it, and the prompt box with the person's text.
- `idle` — the latest `complete` turn and the prompt box.

The state line is one fixed sentence per state.

A `reply_failed` shows as its system notice (`chat_notice_for`), a `could_not_complete` as its detail in a monospace block. A turn that fails while the person is elsewhere shows its failure once, when they return to the conversation.

## The thinking visuals

Source folders: `src/thinking_visuals/`, `src/pages/`.

The shelf offers the thinking visuals while the turn is `thinking`, and a click on a shelf button starts that visual in the thinking visual overlay, where it fills the whole viewport. Every `thinking` state begins without a visual, so the person picks one anew for every turn, or none. `Escape` leaves the visual for the waiting screen, and the turn runs on.

While a visual runs, the overlay makes the page beneath it inert, locks the document's scrolling, and hides the page's fixed actions, the page's Show me among them. The overlay carries its own Show me.

The overlay drives each visual through its life cycle:

1. `start` — the overlay creates the visual, shows it, and calls `start`, which begins the visual's opening transition and returns at once. A visual that fetches content through its `Thinking_visual_context` issues that request here, and the result arrives later.
2. `finish` — when the turn enters `ready`, the overlay calls `finish`, which begins the visual's transition to its rest state, and the overlay's Show me appears. The reply shows on Show me.
3. `dispose` — Show me, `Escape`, and a failed turn each end the visual, and the overlay calls `dispose`. Until then the visual runs on, its animation frames and pending requests included.

## The ambient readiness cue

Source folders: `src/pages/`, `src/thinking_visuals/`.

When the turn enters `ready`, the change on the screen is the cue: a running visual begins its transition to its rest state, and Show me appears at the bottom centre of the viewport, the page's own beneath the state line while no visual runs, or the overlay's while one does.
