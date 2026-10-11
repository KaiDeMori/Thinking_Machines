# documentation/experience/interaction_loop.md

The behaviours below are the ones `documentation/experience/interaction_loop.md` states, in its words.

## Shorthands

- none

## The intent buttons

- A new conversation begins with a small choice of intents, and the person picks the intent on the Conversation start.
- The choice offers the intents "What do you want to learn about?", "What interests you?", "What is currently on your mind?", and "What do you want to discuss?".
- The intent "What do you want to learn about?" is `learn_about`.
- The intent "What interests you?" is `interests`.
- The intent "What is currently on your mind?" is `on_your_mind`.
- The intent "What do you want to discuss?" is `discuss`.
- The intent "How about music?" is `soundscape`.
- The intent `soundscape` opens the listening space.
- The intent `soundscape` lets Otis get to know the person as a listener.
- The intent "Need help with this place?" is `help_with_this_place`.
- On the turn of the `help_with_this_place` conversation, Otis carries `read_otis_manual`.
- `read_otis_manual` is the tool that returns the whole manual.
- All these intents are `available_intents`: `learn_about`, `interests`, `on_your_mind`, `discuss`, `soundscape`, and `help_with_this_place`.
- Clicking an intent selects it.
- When an intent is selected, its intent file becomes the intent layer of the system prompt.
- The intent "What have we talked about?" is `talked_about`.
- The `talked_about` conversation keeps the shelf.

## The human initiates

- After the intent is chosen, the person writes the first prompt to Otis in their own words.

## Thinking with the person

- The prose layers that ask Otis for the behaviour of the Socratic method and the escape hatches are composed into the turn; a test asserts that, never what Otis replies.

## The Socratic method

- The prose layers ask Otis, instead of answering, to begin by asking the person about the topic, to gauge what they already know and where they are coming from.
- The prose layers ask Otis to then think with the person: light and playful, never an interrogation.

## Escape hatches

- If the person just wants the answer handed over, the prose layers ask Otis to decline lightly and honestly.
- If the person just wants the answer handed over, the prose layers ask Otis to default back to helping them think.
- The prose layers ask Otis to reassert, gently, in the dismissals, that the whole thing works only if the person wants to think.

## Ruse rounds

- In a ruse round, Otis presents an almost-true statement.
- In a ruse round, the person hunts for the almost-true statement's one planted flaw.

## Looking back — the conversation history

- Every conversation turn carries a read-only tool over the previous conversations: the overview of the shelf.
- Every conversation turn carries a read-only tool over the previous conversations: one previous conversation with its transcript.
- Every conversation turn carries a read-only tool over the previous conversations: a search.
- Otis reaches for the read-only tools over the previous conversations when their tool descriptions make it fitting, such as when the person refers back to something from before.
- The read-only tools over the previous conversations are silent in chat: their results reach Otis only.
- Otis mentions a lookup when it has a reason to.
- The `talked_about` conversation keeps the shelf.
- The intent file of the `talked_about` conversation carries the discipline: read the overview first.
- The intent file of the `talked_about` conversation carries the discipline: answer like a friend with a good memory.
- The intent file of the `talked_about` conversation carries the discipline: propose before filing.
- The intent file of the `talked_about` conversation carries the discipline: confirm, then act.
- The intent file of the `talked_about` conversation carries the discipline: never delete.
- The intent file of the `talked_about` conversation carries the discipline: never tidy uninvited.
