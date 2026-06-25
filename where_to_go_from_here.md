# Where to go from here — the work backlog

A flat list of the **post-FC5 work**, each item **atomic and independently addressable**, so we can prioritise and take them one at a time instead of swinging milestone-sized lumps. This is the backlog `Status.md` points into; `Status.md` stays the baton (what's active right now), this is the menu (what could be next).

**How to read it**

- Items have stable IDs (`W1…`) so we can say "do `W8` next" without ambiguity.
- Each carries: a one-line *what*, `where:` the deciding planning doc, `risk:` (reusing the roadmap's de-risk colours), and `deps:` what must come first.
- **Risk colours** (from `planning/roadmap_and_milestones.md`): 🔴 highest product risk · 🟠 novel/untested · 🟡 needs a spike · 🟢 low/known pattern.
- **Order is not decided here.** The grouping is by area, not priority. Picking the order is the next thing we do together; risk + deps below are the inputs.
- **Persona *prose* is a parallel, user-led track** — it does not block the program and is not scheduled against these.

---

## A — Persona & realm layer (M2 remainder)

- **W1 — Persona prose authoring/tuning.** Hand-write and tune `Soki.md`, further realms, and the escape-hatch dismissals; judged by reading real transcripts. *(Parallel, user-led — listed for completeness, not as program work.)*
  `where:` planning/soki_persona.md · soki/Soki.md · soki/realms/ — `risk:` 🔴 #1 product risk — `deps:` none

- **W2 — Realm code seam (app-state realms).** Give the pure assembler a realm slot so deterministically-triggered realms (which intent is active, find-the-error running) compose into the system context.
  `where:` planning/prompt_composition.md · soki/realms/README.md — `risk:` 🟢 small additive seam — `deps:` none

- **W3 — `read_realm` tool (conversation-driven realms).** A custom tool that lets Soki pull a realm itself, mid-conversation, silently (a sliver of model agency over its own context).
  `where:` planning/prompt_composition.md (loading split) · soki/realms/README.md — `risk:` 🟠 new pattern — `deps:` W2, tool-call plumbing (W20-style)

## B — Find-the-error mechanic (M3)

- **W4 — Ruse generator.** Produce an *almost*-true statement on a topic, framed as a declared game with rules (so it isn't fake-naïve).
  `where:` planning/interaction_loop.md · roadmap M3 — `risk:` 🟠 — `deps:` none

- **W5 — Two independent verifier calls.** Separate checker agents confirm the planted error is real and the rest is sound (e.g. a citations checker vs. a structured-output checker).
  `where:` planning/interaction_loop.md · roadmap M3 — `risk:` 🟠 novel/untested — `deps:` W8, W20 (citations)

- **W6 — Find-the-error activity wiring.** The transient `activity` prose layer plus its activation/teardown in the loop.
  `where:` planning/prompt_composition.md (activity layer) · soki/activities/find_the_error.activity.md — `risk:` 🟠 — `deps:` W4, W5

- **W7 — Human spot-check of ruses.** Confirm the mechanic provably holds up (the M3 done-when).
  `where:` roadmap M3 — `risk:` validation step — `deps:` W4, W5, W6

## C — Structured outputs (cross-cutting de-risk)

- **W8 — Structured-output reliability spike.** Confirm Anthropic structured outputs are dependable enough for sheet-seeding and the find-the-error checker, before building on them.
  `where:` planning/model_providers.md · roadmap (🟡) — `risk:` 🟡 — `deps:` none — *underpins W5, W9*

## D — Data & onboarding thickening (M4)

- **W9 — Character-sheet seeding.** The structured-output call that closes *meet-Soki* and writes the initial sheet, replacing the placeholder stub in `meet_soki_step.ts`.
  `where:` planning/new_user_onboarding.md (beat 2 close) · planning/data_and_storage.md — `risk:` 🟡 — `deps:` W8, W14

- **W10 — Character-sheet growth.** The append/update logic so the sheet accumulates across turns and sessions (it "grows forever").
  `where:` planning/data_and_storage.md — `risk:` 🟡 — `deps:` W9

- **W11 — `user_situation` mood-flow.** Six mood images + authored descriptions; the standalone mood-select → `{ location, description }` flow with the one-or-many loop; runnable anytime, depends only on the persisted sheet.
  `where:` planning/new_user_onboarding.md (beat 3) · planning/data_and_storage.md — `risk:` 🟢 — `deps:` none (FC5 seam exists)

- **W12 — Backup/restore zip.** One-click export of all data + config to a downloadable zip, and a matching restore (reuse the "Imaginer" approach).
  `where:` planning/data_and_storage.md (backup/restore) — `risk:` 🟢 known pattern — `deps:` none

- **W13 — "Explain the idea" intro content.** The static, re-readable onboarding intro (beat 1).
  `where:` planning/new_user_onboarding.md (beat 1) — `risk:` 🟢 content — `deps:` none

- **W14 — Meet-Soki scripted opening + script.** The fixed polished opening copy (self-intro, "I'll go first", first question) and the onboarding script that drives toward seeding.
  `where:` planning/new_user_onboarding.md (beat 2) · soki/onboarding/meet_soki.script.md — `risk:` 🟢–🟡 — `deps:` none — *feeds W9*

## E — Experience layer (M5)

- **W15 — Deferred reveal.** Show nothing while thinking; re-engage via a calm "Show me" gate; pre-render/cache the response so the reveal is instant.
  `where:` planning/thinking_time.md (deferred reveal) — `risk:` 🟢 low-risk, high-value — `deps:` none

- **W16 — Thinking visuals (window / screen / away).** The three internal categories; per-turn choice with the previous turn as default.
  `where:` planning/thinking_time.md — `risk:` 🟢 design + eng — `deps:` none

- **W17 — Ambient readiness cue.** The thinking visual quietly changes state when Soki is done — no badges, pings, or alerts.
  `where:` planning/thinking_time.md — `risk:` 🟢 — `deps:` W15, W16

- **W18 — Theme.** The theming system (FC5 theme stub → real).
  `where:` roadmap M5 · planning/technology.md — `risk:` 🟢 — `deps:` none

- **W19 — Multi-language strings.** i18n of the interface strings (FC5 language stub → real).
  `where:` roadmap M5 · planning/technology.md — `risk:` 🟢 — `deps:` none

## F — Tools & infrastructure

- **W20 — Native web tools wiring.** Pass Anthropic's server-side `web_search` / `web_fetch` (later `code_execution`) alongside the prose.
  `where:` planning/prompt_composition.md (tools) · planning/model_providers.md — `risk:` 🟢 — `deps:` none — *feeds W5 citations*

- **W21 — Soundscapes / SFX tool.** The custom SFX tool plus soundscape selection driven by `user_situation`.
  `where:` planning/soundscapes.md · planning/prompt_composition.md (custom tools) — `risk:` 🟠 — `deps:` none

---

## Suggested next decision

Pick the **first item** to implement. Reading the inputs above, the load-bearing forks are:

- **W8 (structured-output spike)** unblocks both W5 and W9 — cheap to settle, high leverage.
- **W4–W7 (find-the-error)** is the highest *unknown* still in code (roadmap's de-risk order puts it next).
- **W11/W12/W15 (mood-flow / backup / deferred reveal)** are 🟢 low-risk and make the app feel real, if we'd rather build momentum before tackling an unknown.

Tell me which item (or which area) is most important, and I'll start there.
