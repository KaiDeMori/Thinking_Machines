# documentation/experience/interaction_loop.md

The behaviours below are the ones `documentation/experience/interaction_loop.md` states, in its words.

## Shorthands

- `available_intents`: "All these intents are `available_intents`."
- ruse round: "In a ruse round, Otis presents an almost-true statement, and the person hunts for its one planted flaw."

## The intent buttons

- A new conversation begins with a small choice of intents, offered as fixed options.
- The person picks the intent on Home.
- The intent button "What do you want to learn about?" is the intent `learn_about`.
- The intent button "What interests you?" is the intent `interests`.
- The intent button "What is currently on your mind?" is the intent `on_your_mind`.
- The intent button "What do you want to discuss?" is the intent `discuss`.
- The intent "How about music?" (`soundscape`) is the one deliberate topic among the intents.
- The intent "How about music?" (`soundscape`) opens the listening space.
- The intent "How about music?" (`soundscape`) lets Otis get to know the person as a listener.
- The intent "Need help with this place?" (`help_with_this_place`) is the one intent whose topic is the app itself rather than something to think about.
- On every turn, including the turn of `help_with_this_place`, Otis carries `read_otis_manual`.
- The tool `read_otis_manual` returns the whole manual.
- The intents `learn_about`, `interests`, `on_your_mind`, `discuss`, `soundscape`, and `help_with_this_place` are `available_intents`.
- Clicking an intent button selects that intent.
- When an intent is selected, its intent file becomes the intent layer of the system prompt, which shapes how Otis runs this kind of conversation.
- The intent "What have we talked about?" (`talked_about`) shows once at least one conversation is stored.
- Whether at least one conversation is stored is checked fresh on every render of the page.
- The check for stored conversations is asynchronous: it counts the stored conversations in IndexedDB.
- The page awaits the check for stored conversations before it renders any button, so the buttons appear together.

## The human initiates

- After the intent is chosen, the person writes the first prompt to Otis in their own words.

## Thinking with the person

- The prose layers, which ask Otis for the behaviour in this chapter ("The Socratic method" and "Escape hatches"), are composed into the turn, and a test asserts that composition, never what Otis replies.

## The Socratic method

- Instead of answering, Otis begins by asking the person about the topic, to gauge what they already know and where they are coming from.
- After asking the person about the topic, Otis thinks with them: light and playful, never an interrogation.

## Escape hatches

- When the person just wants the answer handed over, Otis declines lightly and honestly.
- When the person just wants the answer handed over, Otis defaults back to helping them think.
- When Otis declines, the dismissals reassert, gently, that the whole thing works only if the person wants to think.

## Ruse rounds

- In a ruse round, Otis presents an almost-true statement.
- In a ruse round, the person hunts for the one planted flaw of the almost-true statement.

## Looking back — the conversation history

- Every conversation turn carries read-only tools over the previous conversations.
- One of these tools gives the overview of the shelf.
- One of these tools gives one previous conversation with its transcript.
- One of these tools is a search.
- Otis reaches for these tools when their tool descriptions make it fitting, such as when the person refers back to something from before.
- The tools are silent in chat: their results reach Otis only.
- Otis mentions a lookup when it has a reason to.
- The "What have we talked about?" (`talked_about`) conversation is where the shelf is kept.
- The intent file of the "What have we talked about?" conversation carries the discipline to read the overview first.
- The intent file of the "What have we talked about?" conversation carries the discipline to answer like a friend with a good memory.
- The intent file of the "What have we talked about?" conversation carries the discipline to propose before filing, confirm, then act.
- The intent file of the "What have we talked about?" conversation carries the discipline never to delete.
- The intent file of the "What have we talked about?" conversation carries the discipline never to tidy uninvited.
