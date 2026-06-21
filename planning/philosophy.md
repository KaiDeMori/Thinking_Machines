# Philosophy — the why

Read this before proposing anything. Several otherwise-sensible product instincts are *wrong here* because they fight the thesis.

## The thesis

*Thinking Machines* is a browser-based thinking/learning companion. It is the **constructive arm** of the "People of the Prompt" essays — see `Notes_on_a_Quiet_Universe/shorts.html` (foundational reading). The essays diagnose; this app prescribes.

The core bet: **the value is the thinking, not the answer.** Soki does not hand over answers; it creates the conditions in which the user does their own thinking. This only works if the user *wants* to think — and that is fine. We trust them.

Design thesis taken straight from the shorts:

- **"Be bored."** Fallow mental space is where thought forms. Modern UIs fill every pause with stimulation; we do the opposite. Boredom is a feature, not a bug.
- **"Who gets to think?" → texture: rested, unhurried, unstimulated.** That texture is the product. Anything that injects hurry or pressure damages it.
- **Trust the user.** No guardrails against the user. "Alignment is an illusion." The only acceptable safeguards are against silly mistakes (e.g. an accidental huge file), never against the person.
- **Anti-slop.** Output for output's sake is the enemy.

## What we deliberately do NOT build

These were considered and rejected *because* they contradict the thesis. Do not re-propose them:

- **No in-app cost meter / token budget.** It injects exactly the hurry the project removes. Cost is handled by **provider-side budgets** — a silent hard wall. Cost is out of scope. See [model_providers.md](model_providers.md).
- **No end-of-session takeaway artifact.** "The user walks away with nothing and everything." Knowing when to stop is the user's skill, not ours to automate. An artifact would be slop.
- **No retention / engagement optimisation.** No streaks, badges, nags, "are you still there?", countdowns, progress bars that pressure.
- **No guardrails / prompt-injection defences against the user.** Trust is the foundation. See [documents.md](documents.md).
- **No templates or examples for the opening question.** The user *must* initiate the topic themselves — it is the first mental step into the world of thinking. See [interaction_loop.md](interaction_loop.md).

## Latency reframed as a feature

Frontier models are slow, and we make them slower on purpose (multi-pass verification). Instead of fighting this, we **celebrate the wait**: explicit, fuzzy "thinking time" where the user is invited to think too. This is the single most important inversion in the app, and it unlocks the deferred-reveal pattern. See [thinking_time.md](thinking_time.md).

## Audience

Kids and the un-initiated are a primary audience, alongside adults. The philosophy is adult-serious but must be reachable by a curious nine-year-old. The values come from the shorts; the *voice* does not. See [soki_persona.md](soki_persona.md).
