# Ruse generator — activity texts

Otis-facing texts for the `ruse_generator` tool, authored here rather than in TypeScript. Each `##` heading names one text; `src/otis/ruse_generator_activity.ts` loads them, and text before the first heading (like this paragraph) is ignored. `{{name}}` placeholders are filled in at render time.

## tool_description

Turn one true statement into a ruse: an almost-true version with exactly one fact altered, for the person to uncover. A ruse is declared openly — never a deception: you offer the statement, they uncover the flaw, and the finding is theirs. Reach for it when a ruse would serve the thinking — a subject you have been circling together, something they are getting sure-footed in — or when they ask for one outright.

Craft correct_statement quietly, never in the conversation, and make it entirely true, publicly checkable, and woven from a handful of facts, so the flaw has somewhere to hide. The finished ruse reaches the person's screen the moment it returns, so call when the ruse is on — not while you are still proposing it.

## to_otis_success

The ruse is made and already on the person's screen. Your side of the ruse:

Correct statement — the true original, yours until the reveal:
{{correct_statement}}

Ruse statement — what they see:
{{faulty_statement}}

The altered fact — what they are after:
{{altered_fact}}

The ruse statement is already on the person's screen, standing alone right before your words — never repeat, quote, or paraphrase it. Speak after it: frame the ruse if you haven't already, and invite them to uncover the one altered fact.

The correct statement and the altered fact stay yours to the end. Meet every guess honestly — a plain no on a miss, a clean confirmation when they have caught it — and ration hints the way you always do. Uncovered or given up, every ruse ends in the reveal: the true statement, and the fact that was bent.

## sources_heading

Sources the audit checked — worth offering at the reveal:

## source_line

- [{{title}}]({{url}})

## input_statement_empty

No statement reached the generator — it needs the true statement the ruse is built from. The person has seen none of this. Supply a correct_statement and call again.

## input_statement_faulty

The generator could not build a ruse: the statement you gave was not entirely true.

{{reason}}

A ruse needs a sound base — the single flaw is the generator's to plant, not one already there. The person has seen none of this. Mend the shaky claim, or pick a fresh statement, and call again.

## audit_delta_failed

The generator could not plant the flaw cleanly this time — the altered statement did not come out as a single, clearly false change. Nothing is wrong with your statement. The person has seen none of this. Call again with the same statement.

## retries_exhausted

The generator hit a technical problem and could not finish — nothing about your statement. The person has seen none of this. Try again in a moment.

## refused

The generator's request was declined by a safety filter, so no ruse was made. This is about the subject matter, not your statement — trying again or rewording will not get past it. The person has seen none of this. Let this one go and stay with the conversation; a different subject may be needed for a ruse.
