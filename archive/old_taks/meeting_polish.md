# Meeting polish

The open defects in the meet-Otis step (`src/pages/onboarding/meet_otis_step.ts`).

This is a general plan for how to improve the on-boarding meeting.

## Constraints

Decided before the grouping:

- **The meeting runs in one go.** There is no resume. Whenever the meeting is interrupted, for any reason, it starts from scratch at the opening.
- **The meeting gates Home.** A person does not reach Home until the meeting is completed.
- **A confirmed-invalid key is removed.** `clear_stored_api_key()` removes the stored entry. An empty string is not a removal — it reads back as `""` and routes into the meeting again (group A's third item). Only a confirmed invalidity clears the key — never a network hiccup, never an unreachable or failing Anthropic endpoint.
- Cost is not a concern. A repeated request is not a defect on its own.
- Anything reachable only with a second tab open is out of scope.
- **`store_meeting_reply` raises** — only reachable through a second tab. The atomic meeting turn replaced `store_meeting_reply` with `commit_meeting_turn`; a rejected commit is a failed turn and stores nothing (`documentation/platform/data_and_storage.md`, The atomic meeting turn).
- Battery death, crashes, power loss, and comparable events are out of scope.
- A `window.onbeforeunload` guard informs the person and advises against reloading. The intent is every page; for now it is scoped to the meeting. `begin_unload_guard` is called from `set_in_flight`, so the guarded span is a single turn. It becomes the whole meeting. Decided: the guard spans the unwrapped meeting; the dialog is the browser's generic one, because browsers ignore custom text, and `documentation/Otis_Manual.md` states the restart (`documentation/onboarding/meet_otis.md`, The meeting runs in one go).
- **Rather-not-say with a pending turn** — the handler re-runs the pending turn instead of wrapping, but `rather_not_say_button.hidden = turns.length > 0` and a pending turn implies at least one turn. Dead branch, not a case. The branch is removed together with `trailing_pending_turn` (the atomic meeting turn).
- **No API key** — `determine_initial_route` checks `read_stored_api_key()` first and routes an absent key to `technical_config`, ahead of the onboarding resume. A load can therefore never enter the meeting without a key, and removing the key mid-meeting needs a second tab. Settled, not merely parked.

## Resolved by the constraints

These stop being defects under the rules above.

- **A rejected key locks the person out.** The removal sends the next load to `technical_config`, where the key is corrected and a backup can be restored. It holds only because the entry is cleared, not emptied.
- **No route to Home while the meeting is open.** `continue_button.hidden = !wrapped` is the gate working as intended.
- **Unasked-for auto-run on load.** The pending branch of `initialize_meet_otis_step` is checked before the `wrapped` branch, so a pending turn always wins. Under the one-go rule there is no pending turn to find.
- **`end_meeting` is forgotten.** Otis calls it, the page-local flag is lost, and the reload reopens a finished meeting. The restart is now the designed answer.
- **An orphaned pending turn.** A second `submit_new_turn` leaves the first turn unresolved forever. The whole meeting record is discarded, so no orphan survives.
- **A complete transcript is discarded.** `reply_truncated`, `reply_empty`, `refused`, `context_exhausted`, and `tool_rounds_exhausted` all carry `messages` and a `message_id`, which meet-Otis throws away. Discarding them is what the one-go rule prescribes.

## Changed standing, not removed

- **Reload mid-flight** — the meeting-wide guard turns this from a reflex into a warned, deliberate act, and the warning now states something concrete: reloading restarts the meeting from the beginning. It narrows the window but removes nothing. Decided: the warning is the browser's generic leave-site dialog, which cannot state the consequence; `documentation/Otis_Manual.md`, Onboarding, states it (`documentation/onboarding/meet_otis.md`, The meeting runs in one go).
- **`meet_otis` stays in `resumable_onboarding_steps`** — the step is resumable, the meeting is not. A load lands on the step and the meeting begins again.

## A — Getting past the meeting

The gate is intended, so what opens it carries the whole weight.

- **Does the person's own no complete the meeting?** The rather-not-say turn carries `wraps: true` but still waits on a reply before wrapping, because `wrapped` becomes true only through `commit_meeting_turn`, which runs only after the reply. Otis's closing line is a courtesy; the decision to stop was already the person's. Decided: the no waits on Otis's reply, so Otis can write its first sense of the person; the page closes the meeting after `reply_ready` regardless of `end_meeting`, and the rather-not-say turn carries a meeting note that tells Otis its reply closes the meeting (`documentation/onboarding/meet_otis.md`, Composition and tools, and The close).
- **Which failure confirms invalidity.** `classify_http_status` (`src/anthropic/model_response_outcome.ts`) buckets 401 and 403 together into `access_rejected`, so the arm alone is too coarse for the rule. A 401 is a bad key; a 403 is a valid key denied access to a model, a region, or an organisation. The outcome carries `http_status`, so the discrimination is available — it has to be taken deliberately. `request_unreachable` (no `APIError`, or no status) and `provider_transient` (429, 500, 529) are already separate arms and must never clear the key. Decided: only HTTP 401 removes the API key, on every request that uses it, and the page that made the request then navigates to `technical_config` (step "A confirmed-invalid API key is removed"; `documentation/platform/model_providers.md`, API key and cost).
- **Only a removed entry reads back as `null`.** `determine_initial_route` tests `read_stored_api_key() === null`, and `read_string_entry` is a bare `getItem` with no normalisation. `write_stored_api_key("")` therefore reads back as `""` and routes straight into the meeting again; `clear_stored_api_key()` removes the entry, reads back as `null`, and routes correctly. The codebase tests emptiness two ways: `submit_new_turn` uses `if (!api_key)`, which catches the empty string, while the router does not.
- **A dead network still blocks, for as long as it lasts.** The rule deliberately excludes it from clearing the key, so an offline person waits. Combined with the restart rule, each attempt begins at the opening again.

## B — Silent damage to stored data

The one-go rule sharpens this group rather than relieving it: a restart repeats the writes an abandoned run already committed.

All three items are decided.

- **Tool writes survive the restart.** `otis_tool_bundles(user_id)` is always on, and its dispatch commits for real during the turn. The writes are keyed by `user_id`, not by meeting, so discarding the meeting record leaves them in place. Decided: `discard_unwrapped_meeting` removes them together with an unwrapped meeting. Within a run, a failed turn commits none of them, because the tools stage their writes and the writes commit with the turn (`documentation/platform/data_and_storage.md`, The atomic meeting turn).
- **The person information.** It is created empty as the meeting opens, and `person_information_write` is what Otis closes with. A restart after that write has landed has to decide whether to reset the record to empty or to keep what the abandoned run wrote. Decided: reset. The discard deletes the record, and the step creates it empty again after the discard (`documentation/onboarding/meet_otis.md`, The meeting runs in one go).
- **The notebook pages.** Same exposure, and harder: the notebook is not meeting-scoped, so a restart has no clean boundary to undo. Decided: the discard deletes the user's whole notebook. A person who has not wrapped the meeting has never reached Home, so everything in it came from the abandoned run (`documentation/onboarding/meet_otis.md`, The meeting runs in one go).

## C — What "start from scratch" has to define

Open decisions, not defects. All three are decided.

- **Where the discard happens** — on load, before anything renders, whenever the stored meeting exists and is not wrapped. Decided as written: `discard_unwrapped_meeting` (`documentation/onboarding/meet_otis.md`, The meeting runs in one go).
- **What exactly is discarded** — the meeting record certainly; the person information and the notebook writes are group B's question. Decided: the meeting record, the person information, and the notebook, in one transaction (group B).
- **What a failed turn does mid-meeting.** A blocked request or a dead network leaves the turn unresolved with no reload involved. Either that restarts the meeting immediately, or the person retries in place and only a reload restarts. Decided: the person retries in place. A failed turn stores nothing, a typed message returns to the textarea, and only a reload restarts (`documentation/platform/data_and_storage.md`, The atomic meeting turn).

## D — Minor

- **Empty Send means retry.** Deliberate, but invisible: nothing tells the person that an empty textarea re-runs the stuck turn. Under the one-go rule there is no stuck turn to retry, so the affordance most likely goes away rather than gets explained — settle it with C's last item. Decided: the retry is removed together with `trailing_pending_turn`, and the empty Send goes with it: Send is disabled while the textarea holds nothing but whitespace, in the meeting and in the prompt box (`documentation/onboarding/meet_otis.md`, The meeting).
