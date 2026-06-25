# Where to go from here — the work backlog

The **post-FC5 work**, split into two tracks: **prose & authoring** (writing words — largely user-led, does not block the program) and **technical tasks** (the real engineering — the program's actual work). Each item is atomic and independently addressable, so we take them one at a time. This is the backlog `Status.md` points into; `Status.md` stays the baton (what's active right now), this is the menu (what could be next).

**How to read it**

- Each item carries: a one-line *what*, `where:` the deciding planning doc, `risk:` (the roadmap's de-risk colours), and `deps:` what must come first — **by name** (the items are unordered, so there's no numbering to keep in sync). `deps:` is shown only when something genuinely blocks it.
- **Risk colours** (from `planning/roadmap_and_milestones.md`): 🔴 highest product risk · 🟠 novel/untested · 🟡 needs a spike · 🟢 low/known pattern.
- **Order is not decided here.** Grouping is by track/area, not priority. Some prose items *feed* technical ones (noted in `deps:`), but the two tracks otherwise run independently.

---

# Technical tasks

*The real engineering. This is the program's actual work.*

## Realm layer (M2 remainder)

- **Realm code seam (app-state realms).** Give the pure assembler a realm slot so deterministically-triggered realms (which intent is active, find-the-error running) compose into the system context.
  `where:` planning/prompt_composition.md · soki/realms/README.md — `risk:` 🟢 small additive seam

- **`read_realm` tool (conversation-driven realms).** A custom tool that lets Soki pull a realm itself, mid-conversation, silently (a sliver of model agency over its own context).
  `where:` planning/prompt_composition.md (loading split) · soki/realms/README.md — `risk:` 🟠 new pattern — `deps:` *Realm code seam*; tool-call plumbing (cf. *Native web tools wiring*)

## Find-the-error mechanic (M3)

- **Ruse generator.** Produce an *almost*-true statement on a topic (the planted error), to be framed by the activity prose as a declared game.
  `where:` planning/interaction_loop.md · roadmap M3 — `risk:` 🟠

- **Two independent verifier calls.** Separate checker agents confirm the planted error is real and the rest is sound (e.g. a citations checker vs. a structured-output checker).
  `where:` planning/interaction_loop.md · roadmap M3 — `risk:` 🟠 novel/untested — `deps:` *Structured-output reliability spike*; *Native web tools wiring* (citations)

- **Find-the-error activity wiring.** Activation/teardown of the transient `activity` layer in the loop (consumes the activity prose).
  `where:` planning/prompt_composition.md (activity layer) — `risk:` 🟠 — `deps:` *Find-the-error activity prose*; *Ruse generator*; *Two independent verifier calls*

- **Human spot-check of ruses.** Confirm the mechanic provably holds up (the M3 done-when).
  `where:` roadmap M3 — `risk:` validation step — `deps:` the three find-the-error build items above

## Structured outputs (cross-cutting de-risk)

- **Structured-output reliability spike.** Confirm Anthropic structured outputs are dependable enough for sheet-seeding and the find-the-error checker, before building on them.
  `where:` planning/model_providers.md · roadmap (🟡) — `risk:` 🟡 — *underpins Two independent verifier calls, Character-sheet seeding*

## Data & onboarding (M4)

- **Character-sheet seeding.** The structured-output call that closes *meet-Soki* and writes the initial sheet, replacing the placeholder stub in `meet_soki_step.ts`.
  `where:` planning/new_user_onboarding.md (beat 2 close) · planning/data_and_storage.md — `risk:` 🟡 — `deps:` *Structured-output reliability spike*; *Meet-Soki opening copy + onboarding script*

- **Character-sheet growth.** The append/update logic so the sheet accumulates across turns and sessions (it "grows forever").
  `where:` planning/data_and_storage.md — `risk:` 🟡 — `deps:` *Character-sheet seeding*

- **`user_situation` mood-flow.** The standalone mood-select → `{ location, description }` flow with the one-or-many loop; runnable anytime, depends only on the persisted sheet.
  `where:` planning/new_user_onboarding.md (beat 3) · planning/data_and_storage.md — `risk:` 🟢 — `deps:` *Mood-image set + authored descriptions*

- **Backup/restore zip.** One-click export of all data + config to a downloadable zip, and a matching restore (reuse the "Imaginer" approach).
  `where:` planning/data_and_storage.md (backup/restore) — `risk:` 🟢 known pattern

## Experience layer (M5)

- **Deferred reveal.** Show nothing while thinking; re-engage via a calm "Show me" gate; pre-render/cache the response so the reveal is instant.
  `where:` planning/thinking_time.md (deferred reveal) — `risk:` 🟢 low-risk, high-value

- **Thinking visuals (window / screen / away).** The three internal categories; per-turn choice with the previous turn as default.
  `where:` planning/thinking_time.md — `risk:` 🟢 design + eng

- **Ambient readiness cue.** The thinking visual quietly changes state when Soki is done — no badges, pings, or alerts.
  `where:` planning/thinking_time.md — `risk:` 🟢 — `deps:` *Deferred reveal*; *Thinking visuals*

- **Theme.** The theming system (FC5 theme stub → real).
  `where:` roadmap M5 · planning/technology.md — `risk:` 🟢

- **Multi-language strings.** i18n of the interface strings (FC5 language stub → real).
  `where:` roadmap M5 · planning/technology.md — `risk:` 🟢

## Tools & infrastructure

- **Native web tools wiring.** Pass Anthropic's server-side `web_search` / `web_fetch` (later `code_execution`) alongside the prose.
  `where:` planning/prompt_composition.md (tools) · planning/model_providers.md — `risk:` 🟢 — *feeds Two independent verifier calls*

- **Soundscapes / SFX tool.** The custom SFX tool plus soundscape selection driven by `user_situation`.
  `where:` planning/soundscapes.md · planning/prompt_composition.md (custom tools) — `risk:` 🟠


---

# Prose & authoring

*Hand-written content. Largely user-led; judged by reading real transcripts, not by tests. Does not block or schedule against the technical track — though a few technical items consume this prose (see their `deps:`).*

- **Persona core + realms prose.** Tune `Soki.md`, write further realms, and the escape-hatch dismissals.
  `where:` planning/soki_persona.md · soki/Soki.md · soki/realms/ — `risk:` 🔴 #1 product risk

- **Intent layer prose (the four question intents).** Author the content of the four intent files (currently stubs) that shape each kind of Topic.
  `where:` planning/interaction_loop.md · soki/intents/\*.intent.md — `risk:` 🟡

- **Find-the-error activity prose.** The declared-game framing and rules text for the activity layer.
  `where:` planning/interaction_loop.md · soki/activities/find_the_error.activity.md — `risk:` 🟠

- **Meet-Soki opening copy + onboarding script.** The fixed polished opening (self-intro, "I'll go first", first question) and the script that drives toward seeding the character sheet.
  `where:` planning/new_user_onboarding.md (beat 2) · soki/onboarding/meet_soki.script.md — `risk:` 🟢–🟡

- **"Explain the idea" intro content.** The static, re-readable onboarding intro (beat 1).
  `where:` planning/new_user_onboarding.md (beat 1) — `risk:` 🟢

- **Mood-image set + authored descriptions.** The six mood scenes' authored description text (the text Soki actually receives), plus the image assets.
  `where:` planning/new_user_onboarding.md (beat 3) · planning/data_and_storage.md — `risk:` 🟢

---

## Suggested next decision

Among the **technical tasks**, the load-bearing forks are:

- **Structured-output reliability spike** unblocks both *Two independent verifier calls* and *Character-sheet seeding* — cheap to settle, high leverage.
- **Find-the-error** is the highest *unknown* still in code (the roadmap's de-risk order puts it next).
- **Mood-flow / Backup-restore / Deferred reveal** are 🟢 low-risk and make the app feel real, if we'd rather build momentum before tackling an unknown.

Tell me which technical task is most important, and I'll start there.
