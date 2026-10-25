# Crew findings c, the rest: tests

## a) Files changed

- `tests/platform/data_and_storage.test.ts`: 1 case added (roster), 2 extended (the read scan and the write scan, one canary line each).
- `tests/platform/data_and_storage.behaviours.md`: 1 line.
- `tests/experience/conversation_history.test.ts`: 1 case added (capped read).
- `tests/experience/conversation_history.behaviours.md`: 1 line.
- `tests/platform/internationalisation.test.ts`: 1 case added (locale). The helper `system_text_sent_in` now stands on a new `run_turn_in`.
- `tests/platform/internationalisation.behaviours.md`: 1 line.
- `tests/platform/model_providers.test.ts`: 5 cases added, 1 extended (the pairing test now runs beside a prose realm).
- `tests/platform/model_providers.behaviours.md`: 7 lines.
- Line endings kept: LF in the six files that had LF, CRLF in the two `model_providers` files.

## b) Rows and the case that closes each

- Side-call ledger: "Side-calls default to `side_call`", one record, purpose `side_call`.
- Sort proposal ledger: "The sort proposal passes `sort_proposal` with its `conversation_id`", real `call_model`, two conversations in the list so a wrong id shows.
- Round trip: "Replaying assistant content with a `web_search_tool_result` block round-trips cleanly", two real turns. Stored reply and resent reply equal the response, `encrypted_content`, `encrypted_index` and `page_age: null` included.
- Online tools with a governing realm: "The online tools travel with a governing realm". The conversation turn holds native `web_search`, custom `web_fetch` and a `read_realm` listing the prose realms and `online`. Reading `online` answers its body. Meet-Otis holds neither tool and no `online` entry.
- Also closed, the builder row "composed as one unit": the pairing test, extended, asserts the enum `["prose", "online"]`.
- Roster: "The records with a username are offered", roster Bea, one without a username, Ada. Offered: Bea, Ada.
- Capped read: "A cap shortens the result, never the stored conversation." All three read tools run capped in a real turn. The store is identical afterwards.
- Locale: "The app translates the interface, not the conversation", three locales, a prompt with digits, a date and non-ASCII letters.
- Person information: "A later write of the person information replaces the stored text whole", two turns, A then B, B alone stored.
- Canary: both seam scans assert that `src/storage/seam/local_storage_seam.ts` was scanned.

## c) Rows not closed

- None.
- Placement: `model_providers.md` names `person_information_write` only for its wording, and neither it nor `interaction_loop.md` states the replacement. `documentation/INDEX.md` gives the person information to `documentation/otis/notebook.md`, which has no test file in this cut. The case is in `model_providers.test.ts`, its line is in the tool terms, not a document sentence. The owner may move it.

## d) Findings

- No case fails against the code.
- I broke the code 26 ways in a throwaway copy of `src/` and `tests/` outside the repository, then deleted the copy. Every break was caught by the case it targets. Source in the repository was never written.
- The breaks: side call without usage context or with another purpose; sort proposal without id, with the first conversation id, or another purpose; four edits of the stored or resent search blocks; `read_realm` from prose realms alone, native `web_fetch`, online listed in the meeting, online listed first, online body not served; roster unfiltered, sorted, mispaired or leaking fields; read tool writing capped replies back, or not capping; person information appended, or first write kept; prompt or reply rewritten under a locale.
- Before the canary lines, both seam scans passed over an empty glob. With them they fail.
- Slip: one `git --version` ran by mistake. It touched nothing.

## e) Gate

- `npx tsc`: exit 0, no output.
- `tests/platform/data_and_storage.test.ts`: 92 passed.
- `tests/experience/conversation_history.test.ts`: 30 passed.
- `tests/platform/internationalisation.test.ts`: 16 passed.
- `tests/platform/model_providers.test.ts`: 76 passed.
- One after the other, no full suite.
