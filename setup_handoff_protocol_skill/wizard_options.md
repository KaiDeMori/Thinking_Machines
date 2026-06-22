# `/setup-handoff-protocol` — installation wizard (option list for review)

This is the **spec for the wizard** the skill will run when first invoked in a fresh
project. Review and mark it up; once it's right, I'll render it as a live
`AskUserQuestion` "dry run" so we can feel how it lands.

**Hard rule baked into the skill:** everything it writes stays inside the *current project*.
Anything outside it — global CLAUDE.md, settings, other projects — it asks about first.

---

## Part A — Always created (no questions; the core + cascade)

These are scaffolded every time, because they *are* the protocol:

1. **`Status.md`** — the baton. Seeded with the three sections (`Where we are right now`
   / `Next step` / `Open threads`) and a one-line starter pointing at the planning cascade.
2. **`Hand-Off_protocol.md`** — the mechanism doc. Near-verbatim, project-agnostic
   (the stable layer that survives a mangled baton).
3. **`<planning-dir>/AGENTS.md`** — the cascade router skeleton: "how to read this folder",
   the status-marker legend, an empty map to fill in, and the "resuming work?" pointer back
   to `Status.md`.
4. **`CLAUDE.md`** — the hand-over wiring. Either created, or the hand-over section is
   *merged* into an existing `CLAUDE.md`, leaving the rest of the file intact. Points session-start at
   `Status.md`, references the protocol and the cascade router.

**Always written into `CLAUDE.md` (not optional):**

> **Descriptive, multi-word names:** give each thing a name that says what it is — usually
> three or more words, semantically strong enough to read on its own. (Strong preference, not
> a hard rule — especially for code.)

*Flagged as a core, hard-won insight — always on, no toggle. The casing convention itself
(`loose_snake_case` etc.) stays in your **global** CLAUDE.md, which the skill never touches;
this block is only the altitude preference.*

---

## Part B — Setup values (the wizard asks for these)

| # | Question | Default offered | Notes |
|---|----------|-----------------|-------|
| V1 | **Project name / title?** | detected from folder name or existing `CLAUDE.md` heading | used in doc headings + the `Status.md` title |
| V2 | **Planning directory?** | `planning/` | where the cascade lives; alt e.g. `docs/planning/` |

---

## Part C — Opt-in policies (the "spread the good ones" list)

Each is a self-contained block the wizard can inject into `CLAUDE.md`. For review, the
**exact text** that would be written is quoted, lightly generalized from our current files
(`{{project_name}}` is substituted at install).

### O1 — Knowledge lives in the workspace  · *recommended ON*
> **All knowledge for this project lives in the workspace, as markdown in this repo** — state,
> decisions, plans, and session-to-session hand-offs. Treat agent memory as off by default:
> when you learn something worth keeping, write it to the appropriate workspace file. If
> something genuinely seems to belong in agent memory, ask first and get explicit approval
> before writing it.

*Rationale: this is the philosophical core of the hand-off idea — knowledge persists in files
the whole team can see, rather than a private agent store. Recommended on, but still opt-in
per your call.*

### O2 — Collaboration style  · *default ON*
> Brainstorm and design as one shared pile of ideas, sorted for quality regardless of who
> proposed them. Engage on merit, build on each other's ideas, and push back freely — what
> matters is the idea, not who proposed it or who turned out right.

### O3 — Git commits are manual  · *default ON*
> The user does all git commits manually. Make and save your changes, then leave them in the
> working tree — every `git commit` and `git push` is the user's to run.

### O4 — Reference by name in plans  · *default ON*
> **In any plan, refer to sections, functions, or concepts by name.** Names survive as code
> moves; line numbers rot.

### O6 — Status markers in planning docs  · *default ON (rides with the cascade)*
> Every claim carries a status: **[decided]** (build on it) · **[leaning]** (current
> preference, not locked) · **[open]** (genuinely undecided). 

*Lives in the `AGENTS.md` legend; offered as a toggle in case a project doesn't want it.*

---

## Part D — How this maps onto the live `AskUserQuestion`

`AskUserQuestion` allows ≤4 questions, each with 2–4 options. Proposed rendering:

- **Q1 — Project name:** detected-default *(Recommended)* · Other (free text)
- **Q2 — Planning directory:** `planning/` *(Recommended)* · `docs/planning/` · Other
- **Q3 — Continuity policies** *(multi-select):* O1 Knowledge-in-workspace *(Recommended)* ·
  O2 Collaboration style · O3 Git-commits-manual
- **Q4 — Convention policies** *(multi-select):* O4 Reference-by-name · O6 Status-markers

That's 4 questions total, each ≤4 options. (O-numbers regrouped only to fit the limit.)
O5 is gone from the wizard — it's now always-on (see Part A).

---

## Open questions for you

1. Anything missing from the opt-in list? (Other "chaotic" policies floating around your
   projects worth folding in here?)
2. Defaults above feel right? (Especially O1 recommended-on.)
3. Keep O6 (status markers) as a toggle, or always-on as part of the cascade?
