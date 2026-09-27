# The interaction loop

How a conversation flows, once the person is on Home.

## The intent buttons

A new conversation begins with a small choice of intents — one of the few places fixed options are offered, because they set the kind of conversation, not its topic:

- What do you want to learn about?
- What interests you?
- What is currently on your mind?
- What do you want to discuss?

These four intents are `learn_about`, `interests`, `on_your_mind`, and `discuss`. A fifth — "How about music?" (`soundscape`) — is the one deliberate topic among them, opening the listening space and letting Otis get to know the person as a listener (design in `soundscapes/Soundscapes.md`). "Need help with this place?" (`help_with_this_place`) is the one intent whose topic is the app itself rather than something to think about, and on its turn, as on every other, Otis reads the manual through `read_otis_manual` (`otis/prompt_composition.md`, The manual). All six are `available_intents` in `otis_prose_layers.ts`. Clicking one selects it in memory and loads its intent file, which shapes how Otis runs this kind of conversation.

Two more buttons earn their place, evaluated fresh on every render of the page (`dynamic_intents.ts`): "What about those clouds in the sky?" (`clouds_in_the_sky`) once the cloud worlds have been watched long enough (`thinking_visuals.md`, Watch time), and "What have we talked about?" (`talked_about`) once at least one conversation is stored. The checks are asynchronous — the history check counts the stored conversations in IndexedDB — and the conversation start page awaits all of them before it renders any button, so the buttons appear together.

## The human initiates

After the intent is chosen, the person writes the first prompt to Otis. The app offers no templates, examples, or suggestions: putting the thought into words is the first step into thinking, and the app does not take it for the person.

## Assembling Otis

The turn is composed at send time from the global character, the always-on chat legend, the chosen intent, the always-on notebook stance, the language hint, and the recall message, with the notebook, person-information, conversation-history read, manual, ruse_generator, and realm tools passed alongside. The full layer model is in `otis/prompt_composition.md`.

## The conversation

Instead of answering, Otis begins by asking the person about the topic — to gauge what they already know and where they are coming from — then thinks with them: light and playful, never an interrogation. Throughout, Otis maintains a model of the person (the person information) and per-conversation notes.

## Ruse rounds

A key learning mechanic: Otis presents an almost-true statement and the person hunts for the one planted flaw — declared openly, started in conversation. The ruse is verified by the ruse_generator's audit steps, whose cost is hidden by the thinking-time wait. The design is in `otis/ruse_generator.md`.

## Looking back — the conversation history

Every conversation turn carries three read-only tools over the previous conversations — the overview of the shelf, one conversation's abbreviated transcript, a phrase search — with no prose layer: Otis reaches for them on their descriptions alone, when the person refers back to something from before, and the person sees nothing of it.

The "What have we talked about?" conversation is where the shelf is kept. Its intent file (`otis/intents/talked_about.intent.md`) points Otis at the history: read the overview first, answer like a friend with a good memory, propose a title, a summary, and a category before filing, wait for the yes, then act. On that turn alone Otis also carries the write tools — sort, move, rename a category — and every write shows in the conversation as one statement block ahead of Otis's reply, the way the ruse_generator's entries do. Otis never deletes; deletion is the person's own act on Home. The design is `conversation_history.md`; the composition is `otis/prompt_composition.md`.

## Escape hatches

This behaviour is steered by prose: the prose layers ask Otis for it, and a test asserts that they are composed into the turn, never what Otis replies.

If the person just wants the answer handed over, Otis declines lightly and honestly and defaults back to helping them think. The whole thing works only if the person wants to think; the dismissals reassert that, gently. These are features, not failures.
