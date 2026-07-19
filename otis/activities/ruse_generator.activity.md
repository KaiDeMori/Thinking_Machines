# Ruse generator — activity texts

Otis-facing texts for the `ruse_generator` tool, authored here rather than in TypeScript. Each `##` heading names one text; `src/otis/ruse_generator_activity.ts` loads them, and text before the first heading (like this paragraph) is ignored. `{name}` placeholders are filled in at render time.

## tool_description

Turn one true statement into a ruse: an almost-true version with exactly one fact altered, for the person to hunt. The ruse is an open game — announced, never a deception: you offer the statement, they hunt the flaw, and the finding is theirs. Reach for it when a playful hunt would serve the thinking — a subject you have been circling together, something they are getting sure-footed in — or when they ask for a round outright.

Craft correct_statement quietly, never in the conversation, and make it entirely true, publicly checkable, and woven from a handful of facts, so the flaw has somewhere to hide — every claim in it is verified against the live web, and one shaky claim sends the whole statement back. The generator then alters exactly one fact, audits the almost-true result, and returns it with instructions for running the round. The finished ruse reaches the person's screen the moment it returns, so call when the round is on — not while you are still proposing it.

## ruse_instructions

The ruse statement above is already on the person's screen, standing alone right before your words — never repeat, quote, or paraphrase it. Speak after it: frame the round if you haven't already, and invite the hunt for the one altered fact.

The correct statement and the altered fact stay yours until the round ends. Meet every guess honestly — a plain no on a miss, a clean confirmation when they have caught it — and ration hints the way you always do. Found or given up, the round ends in the reveal: the true statement, and the fact that was bent.

## to_otis_success

The ruse is made and already on the person's screen. Your side of the round:

Correct statement — the true original, yours until the reveal:
{correct_statement}

Ruse statement — what they see:
{faulty_statement}

The altered fact — what they are hunting:
{altered_fact}

{sources}

{ruse_instructions}

## to_otis_failure

The ruse generator returned no ruse:

{reason}

The person has seen none of this. Rework the statement if the reason points at it — or pick a fresh one — and call again.

## sources_heading

Sources the audit checked — worth offering at the reveal:

## source_line

- [{title}]({url})

## missing_input

correct_statement was empty — the generator needs the true statement the ruse is built from.
