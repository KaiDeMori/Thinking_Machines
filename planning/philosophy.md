# Philosophy — the why

Read this first — it is the *why* behind every other decision in this folder.

## The thesis

*Thinking Machines* is a browser-based thinking/learning companion. It is the **constructive arm** of the "People of the Prompt" essays — see `[Notes_on_a_Quiet_Universe/shorts.html](https://peopleoftheprompt.org/Notes_on_a_Quiet_Universe/shorts.html)` (optional reading). The essays diagnose; this app prescribes.

The core bet: **the value is the thinking, not the answer.** Soki does not hand over answers; it creates the conditions in which the user does their own thinking. This only works if the user *wants* to think — and that is fine. We trust them.

Design thesis taken straight from the shorts:

- **"Be bored."** Fallow mental space is where thought forms. Modern UIs fill every pause with stimulation; we do the opposite. Boredom is a feature, not a bug.
- **"Who gets to think?" → texture: rested, unhurried, unstimulated.** That texture is the product. Anything that injects hurry or pressure damages it.
- **Trust the user.** "Alignment is an illusion." Safeguards exist only against silly mistakes (e.g. an accidental huge file), never against the person.
- **Anti-slop.** Output for output's sake is the enemy.

## Design principles

These follow from the thesis and shape every product decision:

- **Nothing in the app creates time pressure.** The experience stays unhurried. Cost is handled silently by **provider-side budgets** (a hard wall), so it never surfaces as in-app pressure. See [model_providers.md](model_providers.md).
- **The value is the process, not an output.** The user walks away with whatever they walk away with; knowing when to stop is their skill.
- **The app never competes for attention.** The calm is the point.
- **The user initiates.** The opening topic is answered by the human — the first mental step into thinking. See [interaction_loop.md](interaction_loop.md).
- **Trust in the user is foundational.** See [documents.md](documents.md).

## Latency reframed as a feature

Frontier models are slow, and we make them slower on purpose (multi-pass verification). Instead of fighting this, we **celebrate the wait**: explicit, fuzzy "thinking time" where the user is invited to think too. This is the single most important inversion in the app, and it unlocks the deferred-reveal pattern. See [thinking_time.md](thinking_time.md).

## Audience

Kids and the un-initiated are a primary audience, alongside adults. The philosophy is adult-serious but must be reachable by a curious nine-year-old. The values come from the shorts; the *voice* does not. See [soki_persona.md](soki_persona.md).
