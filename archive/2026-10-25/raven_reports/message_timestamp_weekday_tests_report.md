# Message timestamp weekday — tests report

## a) Files changed

- `tests/otis/prompt_composition.test.ts`, CRLF kept. A new `describe("The conversation")` sits ahead of "Tools per turn", in the document's order. It holds seven cases, one per behaviour, each named by its behaviour:
  - The block's shape: the documented example and the moment of the change in Europe/Berlin, to the character. A Date in the run's own zone is checked by pattern, with no other key.
  - The seven local noons, 2026-10-12 to 2026-10-18, in English. The interface language is set to english, deutsch and espanol in turn, the way the Appearance page sets it.
  - The positive day boundary and the negative one.
  - `compose_new_user_message` without a mark, with noon and with dusk.
  - `compose_rather_not_say_user_message` with the catalog's rather-not-say label.
  - `replayed_prefix_from_turns`, plus a real turn over two stored turns whose blocks have no weekday.
  - New helpers: `render_in_time_zone`, `UTC_weekday_of`, `local_date_time_and_weekday`, `select_interface_language`, `message_timestamp_texts_of`. No existing case or helper changed; nothing new is mocked.
- `tests/otis/prompt_composition.behaviours.md`, CRLF kept: a new section, "The conversation", with the seven behaviours in the report's words.
- Two items on the list are notes, not behaviours: the fixed zone (section c) and the existing tests (section b).

## b) Repaired cases

- None. No existing case expected the block without the weekday.
- `tests/platform/model_providers.test.ts` and `tests/experience/interaction_loop.test.ts` match the block with `/^<message_timestamp>.+<\/message_timestamp>$/`, and that pattern still matches with the weekday. I left them unchanged and did not run them, because the gate covers changed files only.

## c) The time zone in the boundary cases

- I measured first. The config's pool is `threads`, and inside a Vitest worker thread neither `process.env.TZ = …` nor `vi.stubEnv("TZ", …)` changes Date: the offset stayed at the machine's -120. The worker's environment is a copy, and Node reads the zone again only when the process's own environment changes.
- So `render_in_time_zone` starts a separate Node process with `TZ` in its environment, set before any Date exists there. That process imports `src/otis/message_timestamp.ts` with `--experimental-strip-types`, renders fixed instants and reports the zone it ran in.
- Each boundary case asserts three things: that zone (Europe/Berlin or America/Los_Angeles), the exact block, and the UTC weekday taken from Intl (Friday or Saturday). The local weekday is therefore asserted against the UTC one.
- The other cases build the Date from local parts, so the date, time and weekday hold in any zone. The offset is checked by shape only.
- A scratch copy of the renderer that reads `getUTCDay`, kept outside the repo, gave Friday and Saturday in the two zones. Both boundary cases would fail against it.
- Cost: this needs Node 22.6 or later, and each spawn takes about 0.3 s.

## d) Findings

- No case fails against the code.

## e) Results

- `npx tsc`: exit 0, no output.
- `npx vitest run tests/otis/prompt_composition.test.ts`: 1 file, 51 tests passed, the seven new ones among them.
- The temporary probe file under `tests/` used for the zone measurement is deleted.
