# Conversation time facts

No `.realm.md` or `.intent.md` file was met. The prose files were searched by word.

## a) In the window

- Request order: opening, replayed prior turns, recall message when it differs, new message.
- The opening carries no time: `render_conversation_opening` gives only `<topic_label>` with `(no topic label yet)`.
- Prior turns replay as stored (`replayed_prefix_from_turns`); each person message in them keeps the timestamp block it was stored with. The new message has one too (`compose_new_user_message`).
- Form: `<message_timestamp>2026-10-15T00:19+02:00</message_timestamp>`, a text block ahead of the person's text: browser local date and time, to the minute, with the UTC offset (`render_message_timestamp_block`).
- The app adds no time to Otis's replies or the recall message. No other clock is read when the request is composed.

## b) What Otis is told

`otis/chat_legend.md`:

> A message from the person opens with a `<message_timestamp>` block that only you see. The app writes it when the person sends the message. It holds that moment as the person's local time, to the minute, with the offset from UTC. The person's own words follow it.

> Twice in a long conversation, a message from the person carries a `<context_window>` block ahead of the timestamp.

- It says "a message from the person", not the newest one. No sentence found mentions a pause, a gap, or comparing timestamps.
- `otis/Otis.md`: no sentence about time, dates, or continuing a conversation found.

## c) In the store

`Stored_conversation` (`src/storage/conversation_store.ts`):

- `created_at`: ISO string, written once by `create_conversation`, at the first non-empty input in the prompt box or at send.
- `sorted_at`, optional: written when the conversation is sorted (`sort_conversation_step`), with `title`, `summary`, `category_id`. A new turn leaves it.
- Not found: `updated_at`, a last-turn time, a last-continued time.

`Stored_turn`:

- `created_at`: from `sent_at.toISOString()`, the one clock read at the start of `run_conversation_turn`, the moment of the message timestamp. Stored only when a reply commits. Nothing but validation and the Otis 1 converter reads it.
- No field for when the reply finished.

Elsewhere:

- The usage ledger `otis_dio_usage_records` has `recorded_at` per model response, with `conversation_id`. Only a dev console helper reads it.
- The shelf orders by `created_at`; nothing reorders by activity. Its row shows `shelf_date` of `created_at`: medium date, short time.

## d) History tools (`conversation_history_overview`, `_read`, `_search`)

- All three show one date per conversation: `format_history_date` of `created_at`, `YYYY-MM-DD`, the local day of creation.
- No time of day, no `sorted_at`, no turn time. The descriptions say only "date".
- All three leave out the active conversation. `conversation_history_read` on it answers "That id is this very conversation, which is not on the shelf yet."

## e) What nothing provides

- A time on Otis's own replies: absent.
- A stated gap since the last turn: absent. The timestamps it could come from are present: the last replayed person message's and the new one's.
- A created time in the window: absent. The first replayed person message's timestamp is present: the first send.
