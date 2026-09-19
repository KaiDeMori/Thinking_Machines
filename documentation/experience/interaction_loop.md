# The interaction loop

How a session flows, once the user is on Home.

## Session start — the intent buttons

A new conversation begins with a small choice of pre-filled buttons — one of the few places fixed options are offered, because they set the goal, not the content:

- What do you want to learn about?
- What interests you?
- What is currently on your mind?
- What do you want to discuss?

These four goal buttons are `learn_about`, `interests`, `on_your_mind`, and `discuss`. A fifth — "How about music?" (`soundscape`) — is the one deliberate subject among them, opening the listening space and letting Otis get to know the person as a listener (built with M5; design in `soundscapes/Soundscapes.md`). All five are `available_intents` in `otis_prose_layers.ts`. Clicking one selects it in memory and loads its intent file, which shapes how Otis runs this kind of conversation.

## The human initiates

After the goal is chosen, the first prompt is answered by the human. Nothing is pre-filled — no templates, examples, or suggestions. This is the first mental step into thinking, and the app does not take it for the user.

## Assembling Otis

The turn is composed at send time from the global character, the always-on chat legend, the chosen intent, the always-on notebook stance, and the dynamic user context, with the notebook, person-information, ruse_generator, and realm tools passed alongside. The full layer model is in `otis/prompt_composition.md`.

## The conversation

Instead of answering, Otis begins by asking the user about the topic — to gauge what they already know and where they are coming from — then thinks with them: light and playful, never an interrogation. Throughout, Otis maintains a model of the user (the person information) and per-conversation notes.

## Ruse rounds

A key learning mechanic: Otis presents an almost-true statement and the user hunts for the one planted flaw — declared openly, started in conversation. The ruse is verified by the ruse_generator's audit steps, whose cost is hidden by the thinking-time wait. The design is in `otis/ruse_generator.md`.

## Escape hatches

If the user just wants the answer handed over, Otis declines lightly and honestly and defaults back to helping them think. The whole thing works only if the user wants to think; the dismissals reassert that, gently. These are features, not failures.
