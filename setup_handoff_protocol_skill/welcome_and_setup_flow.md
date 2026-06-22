# `/setup-handoff-protocol` — welcome & setup flow (spec for review)

This is the **spec for what the skill does** when first invoked in a fresh project. Review and
mark it up; once it's right, I'll render the welcome + consent step as a live `AskUserQuestion`
so we can feel how it lands.

**Hard rule baked into the skill:** everything it writes stays inside the *current project*.
Anything outside it — global CLAUDE.md, settings, other projects — it asks about first.

**Design decision (settled):** the collaboration conventions are **not optional**. They're one
coherent framework — they interlock, and removing one to "see what happens" is exactly what we
want to avoid. So the skill installs the whole set every time. The interactive step is a
**welcome + consent** screen — understand what's being set up, confirm the two real values —
not a policy picker.

---

## Part A — What always gets created

These are scaffolded every time, because they *are* the protocol:

1. **`Status.md`** — the baton. Seeded with the three sections (`Where we are right now` /
   `Next step` / `Open threads`) and a one-line starter pointing at the planning cascade.
2. **`Hand-Off_protocol.md`** — the mechanism doc. Near-verbatim, project-agnostic (the stable
   layer that survives a mangled baton).
3. **`<planning-dir>/AGENTS.md`** — the cascade router skeleton: "how to read this folder", the
   status-marker legend, an empty map to fill in, and the "resuming work?" pointer back to
   `Status.md`.
4. **`CLAUDE.md`** — the hand-over wiring + the conventions below. Either created, or merged
   into an existing `CLAUDE.md`, leaving the rest of the file intact. Points session-start at
   `Status.md`, references the protocol and the cascade router.

---

## Part B — The conventions written in (the whole set, always)

Canonical text below — the exact wording the skill writes, already in positive framing. The
collaboration set lands in `CLAUDE.md`; the cascade conventions live in the planning-dir
`AGENTS.md`. (`{{project_name}}` is substituted at install.)

### Knowledge lives in the workspace → `CLAUDE.md`
> **All knowledge for this project lives in the workspace, as markdown in this repo** — state,
> decisions, plans, and session-to-session hand-offs. Treat agent memory as off by default:
> when you learn something worth keeping, write it to the appropriate workspace file. If
> something genuinely seems to belong in agent memory, ask first and get explicit approval
> before writing it.

### Collaboration style → `CLAUDE.md`
> Brainstorm and design as one shared pile of ideas, sorted for quality regardless of who
> proposed them. Engage on merit, build on each other's ideas, and push back freely — what
> matters is the idea, not who proposed it or who turned out right.

### Git commits are manual → `CLAUDE.md`
> The user does all git commits manually. Make and save your changes, then leave them in the
> working tree — every `git commit` and `git push` is the user's to run.

### Descriptive, multi-word names → `CLAUDE.md`
> **Descriptive, multi-word names:** give each thing a name that says what it is — usually
> three or more words, semantically strong enough to read on its own. (Strong preference, not
> a hard rule — especially for code.)

*The casing convention itself (`loose_snake_case` etc.) stays in your **global** CLAUDE.md,
which the skill never touches; this block is only the altitude preference.*

### Reference by name in plans → `CLAUDE.md`
> **In any plan, refer to sections, functions, or concepts by name.** Names survive as code
> moves; line numbers rot.

### Status markers → `<planning-dir>/AGENTS.md` legend
> Every claim carries a status: **[decided]** (build on it) · **[leaning]** (current
> preference, not locked) · **[open]** (genuinely undecided).

---

## Part C — The two real values (still need answers)

| # | Question | Default offered | Notes |
|---|----------|-----------------|-------|
| V1 | **Project name / title?** | detected from folder name or existing `CLAUDE.md` heading | used in doc headings + the `Status.md` title |
| V2 | **Planning directory?** | `planning/` | where the cascade lives; alt e.g. `docs/planning/` |

---

## Part D — The welcome + consent step (the live `AskUserQuestion`)

First the skill **prints a welcome screen** (plain output), then asks for confirmation.

**Welcome screen (draft):**

> 👋 **Setting up the hand-off protocol.** This gives the project a knowledge-continuity
> system so work survives cleanly across sessions and agents.
>
> **I'll create:** `Status.md` (the baton), `Hand-Off_protocol.md` (the mechanism),
> `<planning-dir>/AGENTS.md` (the cascade router), and wire it all into `CLAUDE.md`.
>
> **I'll write these working conventions in** (each one earns its place):
> - *Knowledge lives in the workspace* — so nothing important hides in volatile agent memory.
> - *Collaboration style* — ideas judged on merit, not authorship.
> - *Git commits are manual* — the user owns every commit and push.
> - *Descriptive, multi-word names* — names that read on their own.
> - *Reference by name in plans* — names outlive line numbers.
> - *Status markers in planning* — every claim shows how firm it is.
>
> **Project:** `{{detected_name}}`  ·  **Planning dir:** `planning/`

**Then `AskUserQuestion`:**

- **Q1 — Project name:** detected-default *(Recommended)* · Other (free text)
- **Q2 — Planning directory:** `planning/` *(Recommended)* · `docs/planning/` · Other
- **Q3 — Go ahead?** "Set it up — scaffold the files and write these conventions into the
  project" *(Recommended)* · "Walk me through the conventions first"

That's the whole interaction: two values + one consent/understanding gate.

---

## Open questions for you

1. **Welcome screen depth** — the one-liners-per-convention above, or a fuller paragraph on
   each so a newcomer truly understands before consenting?
The one liners will suffice.
2. **Consent gate** — is a single "Go ahead?" enough, or do you want it to require explicit
   acknowledgement of each convention?
We accept: "Go ahead" and "okgo"
3. **The "Walk me through first" branch** — should it explain and then re-ask, or just expand
   inline and proceed?
explain and re-asking never huts
