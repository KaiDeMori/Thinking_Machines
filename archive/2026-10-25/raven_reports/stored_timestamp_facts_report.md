# Stored timestamp facts

Not opened: the root `otis/` folder, any `.realm.md` or `.intent.md`. I ran one `git status` by mistake; it printed nothing. `conversation_time_facts_report.md` quotes two prose passages; none is used.

## a) Path of the block

- Present in the stored messages. No function drops it.
- `run_conversation_turn` builds `new_user_message` once with `compose_new_user_message`: the context window block when a mark applies, `render_message_timestamp_block(sent_at)`, the prompt.
- That object is last in `request.messages` (`run_otis_turn`, `assemble_otis_prompt`) and enters `drive_tool_loop` inside `initial_messages`.
- `drive_tool_loop` copies the array, not the messages, and returns only `own_contribution`, what the loop appended itself. The new user message is not in it.
- `run_conversation_turn` stores `compose_turn_transcript(...)` as `Stored_turn.messages`: `[recall message if it travelled, new_user_message, ...outcome.messages]`. Same object that was sent.
- `commit_conversation_turn` is the only appender of a conversation turn.

## b) Replayed shape

- User message, blocks in order: `text` (`<message_timestamp>`), `text` (the prompt). On a marked turn, `text` (`<context_window>`) comes first.
- `replayed_prefix_from_turns` is `flatMap` of each turn's `messages`: replay is as stored.

## c) Validator and mappings

- Neither touches user blocks.
- `validate_stored_turn` checks `messages` with `expect_array` and casts it. It never visits an element, so a user message of two `text` blocks passes as is.
- The seam's `mutate_record` puts the changed object itself.
- The only upgrade handler, `native_fetch_pair_upgrade_handler`, carries every user message as it stands. `convert_turn` in `src/backup/otis_1_converter.ts` copies `messages` as given.
- Nothing in `src/` filters the tag.

## d) Dating

- Not found. `Status.md` and `Milestones/native_tool_seam.md` neither name the message timestamp nor hold 2026-10-14 or 2026-10-15. No document or code comment dates it.
- Its only date is the format example `2026-10-15T00:19+02:00` in `documentation/Terminology.md`, `documentation/otis/prompt_composition.md` and `src/otis/message_timestamp.ts`.
- `documentation/otis/prompt_composition.md`: "Each turn's stored transcript is the literal list of messages exchanged with the model, captured once when the turn commits."
- From the code: the transcript is stored literally (`compose_turn_transcript`) and replayed as stored, so a turn committed before the block was composed holds no block. No code adds it on read; no upgrade backfills it.
- File system, not a document: `src/otis/message_timestamp.ts` last written 2026-10-15 00:28 +0200.

## e) Verdict

As far as the code can tell, a conversation older than the feature, not a bug: nothing between `compose_new_user_message` and the stored turn drops the block, so a replayed message without it was stored without it; the code cannot date the conversation's turns.
