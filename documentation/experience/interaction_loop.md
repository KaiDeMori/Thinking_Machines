# The interaction loop

How a session flows, once the user is on Home.

## Session start — the intent buttons

A new conversation begins with a small choice of pre-filled buttons — one of the few places fixed options are offered, because they set the goal, not the content:

- What do you want to learn about?
- What interests you?
- What is currently on your mind?
- What do you want to discuss?

These four goal buttons are `learn_about`, `interests`, `on_your_mind`, and `discuss`. A fifth — "How about music?" (`soundscape`) — is the one deliberate subject among them, opening the listening space and letting Otis get to know the person as a listener (built with M5; design in `soundscapes/Soundscapes.md`). "Need help with this place?" (`help_with_this_place`) is the one button whose subject is the app itself rather than something to think about, and on its turn, as on every other, Otis reads the manual through `read_otis_manual` (`otis/prompt_composition.md`, The manual). All six are `available_intents` in `otis_prose_layers.ts`. Clicking one selects it in memory and loads its intent file, which shapes how Otis runs this kind of conversation.

Two more buttons earn their place, evaluated fresh on every render of the page (`dynamic_intents.ts`): "What about those clouds in the sky?" (`clouds_in_the_sky`) once the cloud worlds have been watched long enough (`thinking_visuals.md`, Watch time), and "What have we talked about?" (`talked_about`) once the user has at least one conversation. The checks are asynchronous — the history check counts the user's conversations in IndexedDB — and the conversation start page awaits all of them before it renders any button, so the buttons appear together.

## The human initiates

After the goal is chosen, the first prompt is answered by the human. Nothing is pre-filled — no templates, examples, or suggestions. This is the first mental step into thinking, and the app does not take it for the user.

## Assembling Otis

The turn is composed at send time from the global character, the always-on chat legend, the chosen intent, the always-on notebook stance, and the dynamic user context, with the notebook, person-information, conversation-history read, manual, ruse_generator, and realm tools passed alongside. The full layer model is in `otis/prompt_composition.md`.

## The conversation

Instead of answering, Otis begins by asking the user about the topic — to gauge what they already know and where they are coming from — then thinks with them: light and playful, never an interrogation. Throughout, Otis maintains a model of the user (the person information) and per-conversation notes.

## Ruse rounds

A key learning mechanic: Otis presents an almost-true statement and the user hunts for the one planted flaw — declared openly, started in conversation. The ruse is verified by the ruse_generator's audit steps, whose cost is hidden by the thinking-time wait. The design is in `otis/ruse_generator.md`.

## Looking back — the conversation history

Every conversation turn carries three read-only tools over the user's previous conversations — the overview of the shelf, one conversation's abbreviated transcript, a phrase search — with no prose layer: Otis reaches for them on their descriptions alone, when the person refers back to something from before, and the person sees nothing of it.

The "What have we talked about?" conversation is where the shelf is kept. Its intent file (`otis/intents/talked_about.intent.md`) points Otis at the history: read the overview first, answer like a friend with a good memory, propose a title, a summary, and a category before filing, wait for the yes, then act. On that turn alone Otis also carries the write tools — sort, move, rename a category — and every write shows in the chat as one statement block ahead of Otis's reply, the way the ruse_generator's entries do. Otis never deletes; deletion stays the person's own act on Home. The design is `conversation_history.md`; the composition is `otis/prompt_composition.md`.

## Escape hatches

If the user just wants the answer handed over, Otis declines lightly and honestly and defaults back to helping them think. The whole thing works only if the user wants to think; the dismissals reassert that, gently. These are features, not failures.
