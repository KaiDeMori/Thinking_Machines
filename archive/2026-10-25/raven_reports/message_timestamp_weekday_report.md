# Message timestamp weekday — report

## a) What changed

- `src/otis/message_timestamp.ts`: a fixed list, `english_weekday_names`, Sunday to Saturday. `render_message_timestamp_block` appends one space and the local weekday after the ISO part, which is unchanged. Its comment says so. LF kept.
- `documentation/Terminology.md`, Message timestamp: the example and the definition gain the weekday ("with the UTC offset, followed by the local weekday in English"). Same shape. CRLF kept.
- `documentation/otis/prompt_composition.md`, The conversation, item 4: the example sentence gains the weekday the same way. Nothing else. CRLF kept.
- No other file. `compose_new_user_message` and the rather-not-say turn's `compose_rather_not_say_user_message` (in `src/otis/meeting_note.ts`) both call `render_message_timestamp_block`, so both carry the weekday without changing.

The new block for the task's moment, verbatim:

`<message_timestamp>2026-10-17T10:00+02:00 Saturday</message_timestamp>`

The task's example says Friday. 2026-10-17 is a Saturday, and the code says Saturday. The document example reads `<message_timestamp>2026-10-15T00:19+02:00 Thursday</message_timestamp>`.

## b) How the weekday is computed

- The weekday is `english_weekday_names[sent_at.getDay()]`: the local `getDay` of the same Date whose local getters build the date, the time and the offset, with no `getUTCDay`, no locale and no `Intl`.
- Guarantee: the weekday is always the weekday of the local date the block shows.

## c) Behaviours to test

- `render_message_timestamp_block(sent_at)` returns `{ type: "text", text }`, where text is `<message_timestamp>YYYY-MM-DDTHH:MM±HH:MM Weekday</message_timestamp>`: the ISO part as before, one space, the weekday, nothing else.
- Local noon on 2026-10-12 through 2026-10-18 gives Monday, Tuesday, Wednesday, Thursday, Friday, Saturday, Sunday, in English whatever the selected language.
- Day boundary, positive offset: 2026-10-16T23:30Z at +02:00 gives `2026-10-17T01:30+02:00 Saturday`, though it is Friday in UTC.
- Day boundary, negative offset: 2026-10-17T03:00Z at -07:00 gives `2026-10-16T20:00-07:00 Friday`, though it is Saturday in UTC.
- The two day-boundary cases need a fixed, known time zone in the test run; otherwise the machine's zone decides the offset.
- `compose_new_user_message` carries the block with the weekday, behind the context window mark when one is passed.
- `compose_rather_not_say_user_message(label, sent_at)`: the first block is the same block with the weekday, then the label, then the meeting note.
- `replayed_prefix_from_turns` replays stored turns verbatim: a stored block without a weekday stays without one; only the new user message carries the weekday.
- Any existing test that expects the block without the weekday fails until it gains it. I did not open `tests/`.

## d) npx tsc

- Exit 0, no output.
- Besides: a scratch Node run of the renderer, outside the repo, in Europe/Berlin, America/Los_Angeles and Asia/Kolkata, gave the expected local weekdays, both day-boundary cases included.

## e) The legend sentence

The documents do not quote it. The legend's timestamp sentence is the place.

## f) Not done, and why

- `otis/` untouched: the legend's sentence is Wally's to extend.
- `src/otis/meeting_note.ts` and `src/pages/onboarding/meet_otis_step.ts` unchanged: they call the one renderer.
- vitest not run; `tests/` not opened.
- One deviation: I ran a read-only `git diff` once to view the code change, before I held to the no-git rule. No other git command; git staged and wrote nothing.
