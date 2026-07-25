# De-Commentification — the plan

One pass over every comment in the source: delete what does not earn its place, rewrite the few that hold the right knowledge in the wrong form, leave the rest alone. Comments only — the compiled output must not change.

The rules being applied live outside the repo, in `markdown_voodoo/instructions/Default/better_comments.instructions.md`. This document is the plan for applying them, not a restatement of them.

## The field, measured

455 comment blocks spanning roughly 1,040 lines, across 207 source files (`src`, `tests`, `scripts` — `*.ts`, `*.css`, `*.mjs`). 115 of those files carry no comment at all and need only a glance to confirm it.

The block is the unit of work, not the line: 455 verdicts to reach. Density is extremely uneven — the thinking visuals hold well over half of everything, while the pages, stores and localisation are already almost bare.

The prevailing comment line runs to about 90 characters, 99 at the ninetieth percentile. Seventeen lines exceed 140, one of them 423.

## The verdict

Every block gets exactly one of three verdicts. Telling which is which is the actual work; the deleting is the easy part.

**Delete** — the block fails a rule and carries nothing worth saving.

**Keep** — the block explains something the code cannot say about itself, in a form that will still be true a year from now.

**Rewrite** — the knowledge is worth keeping but the block is the wrong vehicle for it.

There is a fourth outcome that is not a verdict on the comment but on the code: a block that exists only because an identifier is badly named. The rule prefers the longer name over the comment, but a rename touches call sites and is a code change, not a comment change. These are collected into a proposal list per area and applied only on the user's word — never silently folded into a comment pass.

### The delete classes

*Restatement* — the block says what the name already says. `/** Whether the button starts hidden. */` over `hidden?: boolean` in `src/thinking_visuals/panels/world_panels.ts`; `/** The starting name, pre-filled in edit mode. */` over `initial_name?: string` in `src/thinking_visuals/custom_style_dialog.ts`.

*History* — any reference to what the code used to do, to a previous attempt, or to an idea that was dropped. `src/anthropic/anthropic_client_seam.ts` carries the clearest case: a note explaining where a throw is caught *now* and that this leaves no outer catch *to keep here* — a diff annotation that outlived its diff.

*Decoration* — banner rules and section dividers that chunk a file without saying anything. `src/thinking_visuals/thumbnail/thumbnail_params.ts` has two full-width `=====` rules.

*Boilerplate duplication* — the same sentence copy-pasted across files. The stylesheet re-export line ("exported for the worlds to carry into their shadow roots") appears verbatim in at least four files; a pattern repeated that often is a convention, and conventions are documented once or not at all.

*Echoed values* — a block reciting the literal that sits on the next line.

*Commented-out code* — none found in the current tree. Kept in the list so the pass confirms rather than assumes.

### Keep

A block earns its place when it explains a decision the code cannot express: why this and not the obvious alternative, and what breaks otherwise. Three shapes recur here and all three are legitimate.

The cross-module invariant that no single signature can hold — `src/styles/world_panels.css` states that its `--thumb-width` must equal the constant in `world_panels.ts` because the resize maths and the CSS depend on the same number. That is exactly the comment that stops a future bug.

The intent behind a tuning constant — the visuals are full of numbers that look magic and are not. `src/thinking_visuals/visuals/meadow.ts` explains that two standard deviations of the scatter land on the footprint ellipse's rim, which is why blades cluster at a tuft's centre. Delete that and the number becomes unmaintainable.

The contract at a seam — what a caller may assume, and what the ordering guarantees. `src/anthropic/anthropic_client_seam.ts` notes that tools in a round are dispatched one at a time because they may write the same store; the sequentiality looks like an oversight without it.

### Rewrite

The knowledge survives, the block does not, when: it is right but has outgrown its form (the seventeen over-length lines, concentrated in `src/anthropic/anthropic_client_seam.ts` and `src/anthropic/call_model.ts`); it mixes a keep-worthy clause into a restating one (`/** Height of a crest at a given horizontal position, both in the SVG's 0..100 space. */` over `crest_height_at` — the name covers the first half, the unit space is the part worth keeping); or it anchors on something that will move.

That last one needs a decision. About twenty blocks name another source file — `topic_turn.ts` pointing at `anthropic_client_seam.ts`, `topic_store.ts` pointing at both. Filenames are exactly the kind of specific name the rules push back on, and they rot. The proposed line: keep the pointer only where the invariant genuinely spans two files and naming the other side is the whole value; otherwise re-anchor on the concept or the symbol. References to authored markdown that the code actually imports (`src/otis/otis_prose_layers.ts` naming its `*.intent.md` files) are load-bearing and stay.

## The areas

Ordered as proposed to run. Counts are comment blocks / files.

### Area A — the lab and the gallery — 57 blocks / 11 files

`src/dev/**` (excluding `conversation_dump_console_helper.ts`, which belongs to Area G).

Dev-only code that never ships, so the risk is nil, and `enhanced_hills_lab.ts` alone is the single densest file in the repo. This is where the bar gets set and calibrated before touching anything that ships. Expect heavy overlap with Area B — the lab is the authoritative source the visuals were ported from, so the same rationale appears in both places and the duplication itself is a finding.

### Area B — the visual worlds — 171 blocks / 20 files

`src/thinking_visuals/visuals/**` and `src/thinking_visuals/panels/**`.

The heaviest area by a wide margin: the meadow, the three cloud worlds, both fractal engines, the panels. Expect a high keep rate and do not fight it — most of this is tuning-constant rationale, which is the strongest keep class there is. The deletions here will be restatement in the settings interfaces and duplication against Area A. Split into two sittings if it runs long: the meadow and its flora first, then the cloud worlds and the panels.

### Area C — thumbnails, shelf and world chrome — 70 blocks / 17 files

`src/thinking_visuals/*.ts` at the root, plus `src/thinking_visuals/thumbnail/**`.

`thumbnail_params.ts` is a file whose entire purpose is tuning constants, and it says so; the banner rules go, most of the rationale stays. The shelf, the overlay, the custom styles and the performance hint are ordinary UI and should thin out noticeably.

### Area D — the stylesheets — 26 blocks / 21 files

`src/styles/*.css`.

Small and mostly file-top orientation blocks, several of which repeat each other across the cloud worlds ("the world's root element is the shadow host" appears three times). Holds the single best comment in the repo, the `--thumb-width` coupling — that one is a keep and a template for what good looks like.

### Area E — Otis composition and tools — 27 blocks / 13 files

`src/otis/**`, excluding the seven files listed under Area G.

`shown_in_chat.ts` is 22 comment lines over 41 lines of code — the highest ratio anywhere. It is also a security-shaped invariant (the reserved marker can only ever be produced in one place), so the question is not whether to keep it but whether it should be that long. `ruse_generator_flow.ts` uses comments as step labels for its three-stage flow, which is a structure question as much as a comment one.

### Area F — pages, platform, tests and scripts — 25 blocks / 103 files

Everything else that ships: `src/pages/**`, `src/storage/**`, `src/localisation`, `src/fonts`, `src/ui`, `src/theme`, `src/markdown`, `src/preload`, `src/visual_representation`, `src/diagnostics/otis_log.ts`, the `src` root, plus all of `tests/**` and `scripts/**` — each minus the Area G files.

25 blocks over 103 files: this is a confirmation pass, not a heavy one. The two `scripts/*.mjs` build helpers hold a third of it. Cheap, and it closes the coverage claim honestly.

### Area G — the conversation seam — 79 blocks / 22 files — deferred

`src/anthropic/**`, `src/otis/{topic_turn,run_otis_turn,standing_note,topic_opening,system_notices,otis_prompt_assembler,tool_composition}.ts`, `src/storage/{topic_store,conversation_store,tool_result_store}.ts`, `src/diagnostics/file_log.ts`, `src/pages/conversation_page.ts`, `src/pages/onboarding/meet_otis_step.ts`, `src/dev/conversation_dump_console_helper.ts`.

These are the files the conversation-history and caching overhaul is still moving. Steps 9 through 12 rewrite them, and Step 13 deletes `build_conversation` and `conversation_turns_to_messages` outright along with their tests. Working the comments here now is effort thrown away and friction against work in flight.

Deferring is not dropping. The overhaul's Step 13 already re-documents this ground, and this area's pass belongs to that step — the moment the code stops moving is the moment its comments can be judged. Note also that this is where comment drift is most likely, precisely because Steps 1 through 8 already rewrote the code underneath: the density leaders (`anthropic_models.ts` at 49 comment lines over 94, `file_log.ts`, `topic_turn.ts`, `topic_store.ts`) all sit here. If a check for drift is wanted sooner, it is a separate and much narrower job — asking whether comments still describe the code, not whether they should exist.

## Working method

Per file, in one sitting: read the whole file first, then judge each block against the file as it now is — never the block in isolation, because restatement and drift are both only visible against the code. Apply the verdicts, note any rename proposals without acting on them, and move on.

Per area, on completion: run `tsc` and `npm test`, and report the block counts by verdict along with the rename proposals. Comments cannot change behaviour, so a red build or a failed test after a comment pass means code was deleted by accident — that is the entire point of running them.

Both commands are cheap here, but per the environment note they should not run concurrently in the same directory.

## Guard rails

Do not touch `otis/**` — that is authored Otis-facing prompt content, not code, and `*.realm.md` and `*.intent.md` must not be read at all.

Do not touch `archive/`, `dist/`, `node_modules/`, `chrome_user_profile/`, or `external_libs/`.

Do not rewrite a comment into a longer comment. If a block needs more words than it had to survive, that is a signal it should have been a plan document or a name, not a comment.

Do not apply renames as part of a comment pass. Propose, then wait.

Do not delete a block merely because it is long. Length is not a violation; `shown_in_chat.ts` earns most of its lines.

Do not add comments while removing them. New blocks only ever replace an existing one, and only under the rewrite verdict.

## Out of scope

The planning cascade and the prompt documents — this is a source-comment pass, and `planning/**` and `prompts/**` are prose that is meant to be there.

The naming convention. Preexisting casing is not corrected here; that is its own explicit session.

Behaviour, structure, and dead code. If a block turns out to be describing code that no longer runs, the finding is reported, not acted on.
