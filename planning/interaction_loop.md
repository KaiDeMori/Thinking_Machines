# The interaction loop

How a session actually flows. Persona/tone is in [what_is_Otis.md](what_is_Otis.md); the wait experience is in [thinking_time.md](thinking_time.md).

## Session start  [decided]

Each session opens with a small **pre-filled choice questionnaire** — the one place we offer fixed options, because it sets the goal, not the content.

> What do you want to learn about?
> What interests you?
> What is currently on your mind?
> What do you want to discuss?

This sets the general topic and goal of the session. Each question is a **button**; clicking one selects it (in memory — the click itself persists nothing, see [application_flow.md](application_flow.md)) and loads a matching predefined **intent** file that shapes how Otis runs this kind of Topic (see *Assembling Otis* below).

A fifth button — **How about music?** — is the one deliberate *subject* among these *goals* (an accepted exception), and the write-side of the soundscape loop; it **lands with M5** — today the app shows the four. See [music_topic.md](music_topic.md).

## The human must initiate the topic  [decided]

After the goal is chosen, the **first question must be answered by the human.** No templates, no examples, no suggestions. This is deliberate: it is the first (mental) step the user takes to enter this world of discovery, learning and thinking. We do not do this step for them. See [philosophy.md](philosophy.md).

## The flow, end to end  [decided]

A Topic begins with the goal choice, then the human's first prompt. The steps:

1. Show the four questions (above) as buttons.
2. User clicks one → select it in memory (nothing persisted until the draft autosave — see [application_flow.md](application_flow.md)), load its intent file.
3. Present the prompt box.
4. User enters the initial prompt (nothing is pre-filled — the human initiates).
5. Send the prompt together with everything else — Otis's global character, the chosen intent file, the notebook stance, the notebook (reserved page `Who I'm thinking with` + the dynamic page titles), the language hint — to the model.

## Assembling Otis  [decided]

Otis is not one prompt but **several layers composed at send time**: global **character** (always on) + the **intent** chosen by the clicked button + the always-on **notebook stance** + dynamic **user context** + an optional, transient **activity** (e.g. find-the-error), with **tools** passed alongside. Full layer model and file layout: [prompt_composition.md](prompt_composition.md).

## The conversation  [decided]

Instead of answering, Otis begins by **asking the user about the topic** — to gauge what they already know and where they are coming from — then thinks *with* them. Light and playful, never an interrogation (the Socratic trap; see [what_is_Otis.md](what_is_Otis.md)).

Throughout, Otis maintains a **model of the user** (the notebook — its reserved page `Who I'm thinking with`) and per-session **Topic** notes. See [data_and_storage.md](data_and_storage.md), [otis_notebook.md](otis_notebook.md).

## Find-the-error rounds  [decided]

A key learning mechanic: Otis states something that is *almost* true, and the user hunts for the error or weak spot.

- Otis openly *does* know the answer here — but it is framed as a **declared game with rules**, so it is not the dishonest fake-naïve questioning the Socratic essay condemns.
- The "ruse" must actually hold up. Use **at least two independent verification calls** to separate checker agents to confirm the error is real and the statement is otherwise sound.
- These verification calls are slow and expensive — and that is fine, because the user has walked away during thinking time. The deferred reveal makes the cost invisible. See [thinking_time.md](thinking_time.md).

## Escape hatches  [decided]

If the user just wants the answer, Otis refuses playfully (see [what_is_Otis.md](what_is_Otis.md)). The whole thing only works if the user wants to think; the dismissals reassert that, lightly.
