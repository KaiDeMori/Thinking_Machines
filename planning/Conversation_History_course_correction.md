# Conversation history — course correction

> **Temporary.** Steps 3, 8 and 9 of `planning/Conversation_History_and_Caching_implementation_plan.md` were re-specified after Steps 1–8 had been built. This document records where the as-built code diverges from the corrected plan and the ordered changes that restore the match. When its steps are green and verified, delete this file, remove the paragraph naming it from the plan's "The steps" intro, and continue at plan Step 9.

Read the plan first — its Target, Terminology, Message sequencing and Steps 3/8/9 define every term used here (standing note, topic opening, slot, stable-prefix marker). `planning/message_decisions_overview.md` holds the tag format.

## Ground rules for the implementing session

- The Otis-facing authored prose (everything under `otis/`, including tool descriptions and prose layers) is user-authored and register-sensitive: do not read it and do not write it. Treat prose-layer imports as opaque strings. Wording marked **authored** below comes from the user — ask, don't improvise.
- Each step ends green: `npm test` and `tsc` both pass. Prefer not to run them concurrently.

## As built vs the plan

- **The per-turn user context.** `compose_new_user_message` in `src/otis/topic_turn.ts` prepends a context block — person information, notebook page titles, language hint, rendered by the file-private `render_user_context_section` — to every outgoing user message, and that block is stored in the turn's transcript. The plan wants the prompt alone in the user message, the person/notebook state in the standing note, and the language hint in the system prompt.
- **No topic opening.** Conversations begin with the first prompt; `Stored_topic` in `src/storage/topic_store.ts` has no opening field.
- **One cache marker.** `assemble_otis_prompt` in `src/otis/otis_prompt_assembler.ts` sets only the top-level travelling marker, and `system` is a plain string — there is no stable-prefix marker to recover at.
- **Stored transcripts carry the old shape.** Any completed turn's stored user message may hold the context block.
- **meet-Otis is nearly clean.** `src/pages/onboarding/meet_otis_step.ts` composes its user messages bare — no context block — so it has nothing to remove; it is touched only where signatures change. Its storage overhaul stays plan Step 12.

## The steps

### C1 — The standing note renderer

New `src/otis/standing_note.ts` exporting `render_standing_note(user_context: Otis_user_context): Message_param | null`.

- Returns an assistant message whose content is one text string: a `<my_notes_on_this_person>` section, then a `<my_notebook_pages>` section, formatted per the overview's tag format — blank lines inside and around, markdown kept as authored.
- The person section keeps the current framing: `# ${person_information_heading}` and, for an empty body, the existing "(empty — nothing written here yet)" placeholder. The pages section keeps the current list shape (`- title` lines) and gains a matching empty-state line (interim wording; an **authored** replacement may come later).
- Escaping as today: the person body and the page titles pass through `escape_shown_in_chat_markers`; app-authored framing does not.
- Returns null exactly when `person_information` is null and there are no page titles — the no-record case. Once a person record exists (meet-Otis creates it), the note always renders.
- `Otis_user_context` stays the gathering type; the note consumes `person_information` and `notebook_page_titles` and ignores `language_hint` — C2 takes it.

### C2 — The language hint moves to the system prompt

- `assemble_otis_system_prompt` gains a `language_hint: string | null` parameter and appends, after the prose layers, a `<language_hint>` section carrying the existing framing line ("Preferred reply language (a soft hint, mixed-mode welcome): …"). Null or blank appends nothing.
- `Otis_prompt_input` and `Run_otis_turn_options` gain `language_hint`. `execute_pending_turn` passes the value from `build_user_context_for_current_user`; meet-Otis passes the same value. The hint is stable for the life of a conversation, so `system` stays byte-stable; a language change is a rare, self-reporting `system_changed` miss.

### C3 — The user message becomes the prompt alone

- `compose_new_user_message` loses its context parameter and returns the escaped prompt only. `render_user_context_section` is deleted.
- `execute_pending_turn` renders the standing note (C1) instead and hands it to `run_otis_turn` (C5).

### C4 — The topic opening

- `Stored_topic` gains a required `topic_opening: Message_param` — a user message rendered once when the topic is created, static thereafter. A later `update_topic_intent` does not touch it: the opening records the original selection as an event.
- Settled with the user: the message is one `<topic_label>` section, nothing around it, carrying the body `(no topic label yet)`. English regardless of the person's UI language — it is app-to-Otis text, not person-facing. Tagged rather than bare because a topic label is written in the same casual, direct voice the person uses, so an untagged one would read as their own words. The body is a placeholder because nothing is derived from the selection: the intent already reaches Otis as the system prompt's intent layer, and the person's own first prompt says what the topic is. The label substitutes through `fill_template`, so a real label later is a value change rather than a re-shape.
- Replay prepends it: `execute_pending_turn` passes `[active_topic.topic_opening]` as the conversation opening, empty when there is no active topic (the current null-tolerance already allows this).

### C5 — The slot composition

- `Run_otis_turn_options.replayed_prefix` splits into three: `conversation_opening: Message_param[]`, `standing_note: Message_param | null`, `replayed_turns: Message_param[]`. `run_otis_turn` composes the request conversation as opening, note when present, replayed turns, new user message — the slot is structural, with no index arithmetic. Plan Step 11 later re-points the slot after the newest compaction block; the three-part shape is what makes that a local change.
- The note is rendered once per `execute_pending_turn` call and the request array is built once, so the note is frozen for the turn's whole tool loop by construction — `drive_tool_loop` only appends.
- topic_turn passes `[topic_opening]`, the rendered note, and the prior turns' transcripts. meet-Otis passes `[]`, `null`, and its existing `conversation_turns_to_messages` output — byte-for-byte the request it sends today, plus C2's hint; its own opening and standing note arrive with plan Step 12.
- The stored transcript is unchanged in shape: `compose_turn_transcript` still stores `[new_user_message, ...outcome.messages]`, and the note never appears in it.

### C6 — The stable-prefix marker

- In `assemble_otis_prompt`, `system` becomes a one-element `Text_block_param` array whose block carries `cache_control: { type: "ephemeral", ttl: "1h" }`. The top-level travelling marker stays exactly as it is.

### C7 — The storage reset

No code change, and no version bump. State is cleared with `tabula rasa` before testing (`prompts/Project_constraints.md`), which is what drops every old-shape transcript — context blocks in user messages, no `topic_opening` — and what lets C4 type `topic_opening` required.

### C8 — Tests

Adjusted or rewritten: `tests/otis/topic_turn.test.ts` (the compose_new_user_message context cases die; standing-note cases arrive), `tests/otis/otis_prompt_assembler.test.ts` (system block array + marker + language-hint section), `tests/otis/run_otis_turn.test.ts` (three-part options, slot order), `tests/storage/topic_store.test.ts` (`topic_opening`).

New: `tests/otis/topic_opening.test.ts` — currently missing entirely (C4 landed with no test coverage for `render_topic_opening`).

New coverage: the standing note byte-identical across a page-content write, and swapped by a person-information edit and by page creation; the null note in the no-record case; the request conversation ordered opening → note → turns → prompt; the stored transcript free of the note; the system block carrying the marker; the topic opening's `<topic_label>` shape and `(no topic label yet)` placeholder; `create_topic` persisting the required `topic_opening` field and `update_topic_intent` leaving it untouched.

## Verified by

Tests and typecheck green, then one live topic conversation inspected through `src/dev/conversation_dump_console_helper.ts` or the file log: the request shows `system` as a marked block array and the conversation opening `[topic opening][standing note]` with prompt-only user messages; the stored transcript holds no note and no context block; a second turn after Otis writes into an existing notebook page renders a byte-identical note.

## Hand-back

When C1–C8 are green and verified: delete this file, remove the paragraph naming it from the plan's "The steps" intro, and continue at plan Step 9 — whose remaining scope, after this correction, is the `standing_note_changed` flag and its verified-by run.
