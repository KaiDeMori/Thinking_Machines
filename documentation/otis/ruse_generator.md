# The ruse generator

An activity: a tool that takes a statement Otis holds true, alters exactly one fact in it, shows the altered statement to the person, and tells Otis alone which fact changed.
Otis learns of the activity from the tool's description, so the prose layers say nothing of it.

## The flow

The tool runs three steps on the conversation's model, each one request with a structured output:

1. the audit of the input, online: is the statement entirely true, with the sources it found
2. the manipulation, offline: the statement with exactly one fact altered, and the fact named
3. the audit of the alteration, online: exactly the declared fact differs, the statement is false now, nothing else changed

A transient failure, a failed request or an unparseable verdict, is retried a bounded number of times; a semantic failure and a refusal end the flow at once, since repeating the same input changes neither a truth verdict nor a deterministic decline.
Each attempt goes to the diagnostics log with its step and its outcome, so a refusal is read with its category.

## The outcome

The flow resolves to one state: the record, or one of the failures, the statement empty, the statement untrue, the alteration rejected, the attempts exhausted, a refusal.
The record is the altered statement, the altered fact, and the sources, so both readers draw on the same text.

## Two readers

Otis reads the briefing: the correct statement and the altered fact, the sources, and the altered statement marked as on screen, so Otis knows what the person sees and what the person does not.
The person reads the altered statement alone, in a framed block ahead of Otis's reply, at the reveal and on replay alike.
On a failure Otis reads the sentence written for that state, filled with the model's reason, and the person reads nothing.
The Otis-facing texts are the sections of the activity file, `otis/activities/ruse_generator.activity.md`, filled through the string templating.

## Storage

A call is stored with its turn when the turn ends in a reply, as the resolved result under the turn and the call's id; the input stays in the transcript and is not stored twice.
The person's block is re-derived from the stored result on each display, so the two renderings cannot drift, and a conversation's results are deleted with it.
