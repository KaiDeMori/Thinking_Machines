These are the decisions I need from you before rewriting the planning docs. I have read all 22 current planning docs plus `Side-Quests.md`, and mapped the actual `src/` (68 files), `tests/` (27 files), and `otis/` prose. The idea is clear and the code broadly matches the docs; the docs' real problems are register, bulk, and back-and-forth linking, as you said.

Answer inline under each question (edit the bullets, cross out, or add your own). The doc rewrite itself is the very last step.

# Is this the target folder structure?

Proposed tree (22 files → ~15 + subfolders). Merges are the main lever for "fewer files, less text".

```
planning/
  AGENTS.md                    the ONLY index; links every doc below
  philosophy.md                the why (compressed)
  persona_reasoning.md         was what_is_Otis.md — reasoning behind the otis/ prose
  interaction_loop.md          session flow · four questions · find-the-error · escape hatches
  prompt_composition.md        layers · realms · tools · side-calls · assembler interface
  notebook.md                  notebook pages + person information
  data_and_storage.md          stores · localStorage/IndexedDB split · users · backup/restore
  model_providers.md           Anthropic seam · models · native tools · documents intake
  technology.md                stack · static-client · fonts · markdown · theming · testing · naming
  application_flow.md          journey + pages/navigation MERGED · owns the diagrams
  thinking_time.md             deferred reveal + thinking visuals
  internationalisation.md      i18n architecture (cut hard — currently the largest doc)
  roadmap_and_milestones.md    milestones (cut hard)
  onboarding/
    onboarding.md              language → appearance → name → visual → welcome → meet-otis
    meet_otis.md               the meeting + seeding the person read
  music/
    music_topic.md             the fifth button (write side)
    soundscapes.md             the thinking-time side-call (read side)
  misc/
    side_quests.md             moved from repo root
    deferred_polish.md         was M3_TBD.md
    future_ideas.md
    soundscape_ideas.md
  foundations/                 evidence base, kept as-is
```

Merges folded in: `application_pages_and_navigation.md` → `application_flow.md`; `documents.md` (1.3 KB) → `model_providers.md`; `testing_strategy.md` → `technology.md`.

I think we might better split them more closely to the code. `realm` and `activity` comes to mind.
We could ask the question: Which files should actually exist directly in the planning folder? and then categorize the rest. but good start!

# How should a doc signal what is built vs. not-yet-built?

You want more detail on unbuilt features (music side-call, find-the-error, backup/restore) and said the `[decided]/[leaning]/[open]` tags are now outdated and should be rebuilt from code only as the very last step.

I tend to no status markers anywhere; let `roadmap_and_milestones.md` be the single place that says what is built.
The real problem was that the semanic of the previous "triplet" didn't work anymore at this stage.
I suggest we only use [OPEN] from now on. everything else is done, so no need for an extra marker.
We also don't have to add it to obvious ideas and misc files.
I suggest we only use it in `roadmap_and_milestones.md` since the real source of truth is always the code itself.

# How hard do I compress philosophy.md and what_is_Otis.md?

These two carry the "why" and are the most essayistic ("Be bored", "self-similarity all the way down", the lore). The reasoning is genuinely valuable, but the voice is the "flowery prose" you flagged.

Thank you for asking. this is a very tricky and confusing part and multiple models have failed here. You are doing great! 🤗 Not just saying that. I am genuinely happy about how you "kept your cool".

Now for those two files. Let's make sure you are the last model getting confused by them, shall we? 😉

The essayistic register in `philosophy.md` and `what_is_Otis.md` `must` stay, but we move them to a dedicated folder and explain their function in the AGENTS.md index.  These are only used when actually working on prose for otis prompts or UI text. So in this special case the "flowery" register actually helps. The problem with these was that every agent read them, even when we were working on purely technical stuff.


# What happens to the foundations/ evidence base?

`planning/foundations/` holds the research brief, findings, Anthropic's "Claude's Character", and the Amanda Askell interview transcript. `persona_reasoning.md` leans on it heavily.

- Keep `foundations/` as-is; `persona_reasoning.md` links to it (this is the one place I'd allow a link out of AGENTS.md, since it's a reference dump, not a peer doc). (my recommendation)
- Move it under `misc/` — it's background, not active planning.
- Trim it too (summarise findings, drop the full transcripts).

# Where do the repo-root docs go?

Today at repo root: `Status.md`, `HandOver_protocol.md`, `Side-Quests.md`, `project_history.md`, plus the `otis/` prose.

- `Status.md` + `HandOver_protocol.md` stay at repo root (the hand-over baton); `Side-Quests.md` → `planning/misc/side_quests.md`; `project_history.md` → `planning/misc/` (or leave at root?). (my recommendation, pending your call on project_history)
- Move `project_history.md` into `planning/misc/` too.
- Leave `project_history.md` at repo root; only move `Side-Quests.md`.
- Delete `project_history.md` — it's archival and you handle the archive.

# Keep the mermaid diagrams?

`application_flow.md` has three (whole-journey flowchart, persist-early state machine, and one more). They are dense but information-rich.

- Keep the whole-journey flowchart and the persist-early state machine; drop any third/redundant one. (my recommendation)
- Keep all diagrams — they carry a lot per byte.
- Replace diagrams with terse prose/step-lists to cut length.

# How do you want to review the rewrite?

Once these are answered.

- Doc by doc: I write one (or a small batch), you review, then I continue — safest for register/tone. (my recommendation)
- I produce a full draft of all new docs at once, then we iterate.
- I start with AGENTS.md + the structure/moves, you approve the skeleton, then I fill in the bodies.

Neighbours