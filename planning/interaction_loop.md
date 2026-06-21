# The interaction loop

How a session actually flows. Persona/tone is in [soki_persona.md](soki_persona.md); the wait experience is in [thinking_time.md](thinking_time.md).

## Session start  [decided]

Each session opens with a small **pre-filled choice questionnaire** — the one place we offer fixed options, because it sets the goal, not the content.

> What do you want to learn about?
> What interests you?
> What is currently on your mind?
> What do you want to discuss?

This sets the general topic and goal of the session. Each question is a **button**; clicking one stores the selection and loads a matching predefined **intent** file that shapes how Soki runs this kind of Topic (see *Assembling Soki* below). This supersedes the earlier Think/Learn/Talk questionnaire in `../The idea.md`.

## The human must initiate the topic  [decided]

After the goal is chosen, the **first question must be answered by the human.** No templates, no examples, no suggestions. This is deliberate: it is the first (mental) step the user takes to enter this world of discovery, learning and thinking. We do not do this step for them. See [philosophy.md](philosophy.md).

## The flow, end to end  [decided]

A Topic begins with `user_situation` already set: the default preset is shown prominently and can be changed in one tap (users with a single preset just ignore it). Presets are created during onboarding — see [new_user_onboarding.md](new_user_onboarding.md) and [data_and_storage.md](data_and_storage.md). Then:

1. Show the four questions (above) as buttons.
2. User clicks one → store the selection, load its intent file.
3. Present the prompt box.
4. User enters the initial prompt (nothing is pre-filled — the human initiates).
5. Send the prompt together with everything else — Soki's global character, the chosen intent file, the character sheet, the active `user_situation`, the language hint — to the model.

## Assembling Soki  [open]

Soki is not one prompt but **several md files composed at send time**: a global **character** file (always on) + the **intent** file chosen by the clicked question + optional **mechanics** (e.g. find-the-error) + dynamic **user context** (character sheet, active `user_situation`, Topic notes, language). The exact file/folder shape and how the assembler stitches the layers is still being settled.

## The conversation  [decided]

Instead of answering, Soki begins by **asking the user about the topic** — to gauge what they already know and where they are coming from — then thinks *with* them. Light and playful, never an interrogation (the Socratic trap; see [soki_persona.md](soki_persona.md)).

Throughout, Soki maintains a **model of the user** (the character sheet) and per-session **Topic** notes. See [data_and_storage.md](data_and_storage.md).

## Find-the-error rounds  [decided]

A key learning mechanic: Soki states something that is *almost* true, and the user hunts for the error or weak spot.

- Soki openly *does* know the answer here — but it is framed as a **declared game with rules**, so it is not the dishonest fake-naïve questioning the Socratic essay condemns.
- The "ruse" must actually hold up. Use **at least two independent verification calls** to separate checker agents to confirm the error is real and the statement is otherwise sound.
- These verification calls are slow and expensive — and that is fine, because the user has walked away during thinking time. The deferred reveal makes the cost invisible. See [thinking_time.md](thinking_time.md).

## Escape hatches  [decided]

If the user just wants the answer, Soki refuses playfully (see [soki_persona.md](soki_persona.md)). The whole thing only works if the user wants to think; the dismissals reassert that, lightly.
