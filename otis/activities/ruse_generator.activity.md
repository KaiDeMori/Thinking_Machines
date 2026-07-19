# Ruse generator — activity texts

Otis-facing texts for the `ruse_generator` tool, authored here rather than in TypeScript. Each `##` heading names one text; `src/otis/ruse_generator_activity.ts` loads them, and text before the first heading (like this paragraph) is ignored. `{name}` placeholders are filled in at render time. The wording below is provisional, awaiting authoring.

## tool_description

Turn one statement you know to be true into a ruse: an almost-true version with exactly one fact altered, for the person to hunt for. Pass the true statement as correct_statement; the generator verifies it online, alters a single fact, and audits the result before returning it.

## ruse_instructions

The ruse statement above is already shown to the person on its own, as a block immediately before whatever you say next — so do not repeat, quote, or paraphrase it. Speak only after it: invite them to find the single altered fact, and keep both the correct statement and which fact you changed to yourself until they have had a real go.

## to_otis_success

Correct statement: {correct_statement}
Ruse statement (already displayed to the person, just before your reply): {faulty_statement}
The one altered fact: {altered_fact}

{sources}

{ruse_instructions}

## to_otis_failure

The ruse could not be generated: {reason}

Revise your statement and call the ruse generator again.

## sources_heading

Sources:

## source_line

- [{title}]({url})

## missing_input

A correct_statement is required — the true statement to build the ruse from.
