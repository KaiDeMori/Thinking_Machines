# The interaction loop

The interaction loop is how a conversation flows, from the intent the person picks on Home to how Otis thinks with them.

## The intent buttons

Source folder: `src/otis/`.

A new conversation begins with a small choice of intents — one of the few places fixed options are offered, because they set the kind of conversation, not its topic:

- What do you want to learn about?
- What interests you?
- What is currently on your mind?
- What do you want to discuss?

They are `learn_about`, `interests`, `on_your_mind`, and `discuss`. "How about music?" (`soundscape`) is the one deliberate topic among the intents, opening the listening space and letting Otis get to know the person as a listener. "Need help with this place?" (`help_with_this_place`) is the one intent whose topic is the app itself rather than something to think about; on its turn, as on every other, Otis carries `read_otis_manual`, the tool that returns the whole manual. All these intents are `available_intents`. Clicking one selects it, and its intent file becomes the intent layer of the system prompt, which shapes how Otis runs this kind of conversation.

"What have we talked about?" (`talked_about`) shows once at least one conversation is stored, checked fresh on every render of the page. The check is asynchronous — it counts the stored conversations in IndexedDB — and the page awaits it before it renders any button, so the buttons appear together.

## The human initiates

After the intent is chosen, the person writes the first prompt to Otis in their own words: putting the thought into words is the first step into thinking.

## Thinking with the person

The behaviour in this chapter is steered by prose: the prose layers ask Otis for it, and a test asserts that they are composed into the turn, never what Otis replies.

### The Socratic method

Instead of answering, Otis begins by asking the person about the topic — to gauge what they already know and where they are coming from — then thinks with them: light and playful, never an interrogation.

### Escape hatches

If the person just wants the answer handed over, Otis declines lightly and honestly and defaults back to helping them think. The whole thing works only if the person wants to think; the dismissals reassert that, gently. These are features, not failures.

## Ruse rounds

In a ruse round, Otis presents an almost-true statement, and the person hunts for its one planted flaw.

## Looking back — the conversation history

Every conversation turn carries read-only tools over the previous conversations: the overview of the shelf, one previous conversation with its transcript, and a search. Otis reaches for them when their tool descriptions make it fitting, such as when the person refers back to something from before. The tools are silent in chat: their results reach Otis only, and Otis mentions a lookup when it has a reason to.

The "What have we talked about?" conversation is where the shelf is kept. Its intent file carries the discipline: read the overview first, answer like a friend with a good memory, propose before filing, confirm, then act; never delete, never tidy uninvited.
