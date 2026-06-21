# Thinking time — the deferred reveal & visuals

This is the heart of the experience and the app's signature inversion. Background: latency-as-a-feature in [philosophy.md](philosophy.md).

## The deferred reveal  [decided]

Standard UIs stream tokens *at* you the instant they exist, so your attention never leaves. We invert it:

- **Soki shows nothing while thinking — and nothing even when finished.** The user sends a request and is free to leave or think.
- When ready, the user must click a calm, user-initiated button (**"Show me"** / similar) to re-engage and see the response.
- The response is **pre-rendered and cached**, so the reveal is instant — the waiting was already done; the reveal is a gift, not a load.

Why this matters:

1. **Attention sovereignty.** The machine waits for the user; the user never waits for the machine. The opposite of the dopamine drip.
2. **The "Away" mode works without penalty.** The answer waits patiently, however long you are gone.
3. **Free latency = free quality.**  If the user has walked away, slow multi-pass verification (e.g. the two checker calls for find-the-error) and slow frontier models cost **zero UX**. Deferred-reveal turns "slow + expensive + careful" into a non-problem, which directly serves factual correctness.

## Soft, not hard  [decided]

The gate is **not** a hard mechanism and introduces **no artificial lag**:

- Use **fuzzy timing language** — "I'll take a few minutes" — never a fixed countdown. No artificial waiting.
- Over time the user **learns** roughly how much thinking a given question takes.
- The hope: with the ambient state-change cue below, the "is it gated per turn or only deep turns?" question may **dissolve organically** — the *spirit* of the app handles pacing, rather than a rule. Light playful banter can stay quick; deep turns naturally carry more weight. We do not force a rigid rule.

Verbatim V1 copy for the "Away" invitation: **"Go make a tea. I'll be here, and your thought will be waiting."**

## The ambient readiness cue  [decided]

Readiness must be discovered, not announced. A notification ping is itself a stimulation/interruption — the exact thing "Be bored" warns against. So:

- **No badges, no pings, no alerts.**
- Instead, **the thinking visual quietly changes state** when Soki is done: the clouds part, the starfield slows and settles, the dancing letters come to rest. You notice by glancing back.
- The "Show me" click then becomes a small, deliberate **threshold** — the user choosing to re-enter their attention. A mindful transition, not a reflex.

## Thinking visuals — window / screen / away  [decided]

Three semantic categories (kept **internal**; not labelled/explained to the user directly):

- **Window** — clouds, starfield, perlin-noise skies. Pulls attention *away*; the mind drifts. Like staring out a window.
- **Screen** — generative animation of important words from the conversation, animated and dissolving. Mild stimulation; keeps the mind *near* the topic. For brains that think better lightly engaged.
- **Away** — Soki suggests leaving entirely (tea, stand up, go outside, come back). Full disengagement; pairs with the verbatim copy above.

UX:

- The user **chooses what to see each turn**, with the previous turn's choice as default.
- A small **icon hints** at the category but does not explain it. If the distinction matters, the user learns it; otherwise they just settle on a preference.
- **Soki learns** which mode actually precedes good thinking for *this* person and gently steers there over time (input: the character sheet, see [data_and_storage.md](data_and_storage.md)).

> **[open]** How to word the "Away" suggestion so it feels like an invitation, never a dismissal. A copy problem, not a structural one.
