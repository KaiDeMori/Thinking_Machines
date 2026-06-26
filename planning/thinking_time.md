# Thinking time — the deferred reveal & the thinking visuals

This is the heart of the experience and the app's signature inversion. Background: latency-as-a-feature in [philosophy.md](philosophy.md).

## The deferred reveal  [decided]

Standard UIs stream tokens *at* you the instant they exist, so your attention never leaves. We invert it:

- **The response is never shown until the user asks for it.** When the user sends a request they are free to leave or think; Otis does its work out of sight.
- When the reply is ready, the user clicks a calm, user-initiated button — **"Show me"** — to re-engage and see it. Nothing is ever pushed.
- The response is **pre-rendered and cached**, so the reveal is instant — the waiting was already done; the reveal is a gift, not a load.

While Otis works, the waiting screen stays calm: a single fuzzy line (**"Let me think about that…"**) and the buttons for the thinking visuals (below). The user may step into a visual or simply leave; either way nothing demands attention.

Why this matters:

1. **Attention sovereignty.** The machine waits for the user; the user never waits for the machine. The opposite of the dopamine drip.
2. **You can leave without penalty.** The answer waits patiently, however long you are gone — this is what makes the *away* visual honest.
3. **Free latency = free quality.** If the user has walked away, slow multi-pass verification (e.g. the two checker calls for find-the-error) and slow frontier models cost **zero UX**. Deferred-reveal turns "slow + expensive + careful" into a non-problem, which directly serves factual correctness.

## Soft, not hard  [decided]

The gate is **not** a hard mechanism and introduces **no artificial lag**:

- Use **fuzzy timing language** — "Let me think about that…" — never a fixed countdown, and **never an artificial timer**. The wait is exactly as long as the real work takes; we never manufacture waiting.
- Over time the user **learns** roughly how much thinking a given question takes.
- The hope: with the ambient cue below, the "is it gated per turn or only deep turns?" question may **dissolve organically** — the *spirit* of the app handles pacing, rather than a rule. Light playful banter can stay quick; deep turns naturally carry more weight. We do not force a rigid rule.

The away invitation — a gentle "you can leave; nothing is lost" — now lives in the **away** visual (below), no longer shown unconditionally on the waiting screen. Its copy is authored in `src/thinking_visuals/prompts/away_hints.md` and fine-tuned by hand; the current opening line is **"Go make a tea. I'll keep your thought safe here — come back when you're ready, not a moment before."**

## The thinking visuals  [decided]

A **set** of full-viewport visuals shown during the wait. Each is one **thinking visual**; the user picks **one** to step into, or none. There is no "mode" and no rigid taxonomy — just a set to choose from.

- **Opt-in.** A visual never appears on its own. The default wait is the calm screen above; a visual is a deliberate choice the user makes by pressing its button.
- **Full viewport.** A chosen visual covers the whole screen so nothing of the page shows through — the immersion is the point.
- **ESC leaves it.** Pressing **ESC** deactivates the visual and returns to the waiting screen. This is **purely visual**: it changes nothing about the conversation or the pending reply; the request keeps running and the answer keeps waiting.
- **Icon-only buttons**, always in the **same place and the same order**. A small icon hints at each visual without explaining it; the user discovers the distinction or simply settles on a favourite. There is **no remembered default** — the choice is made fresh each time.

The set, by character — roughly, how much each keeps the mind near the topic or carries it away:

- **Clouds in the sky** — a calm drifting sky. Pulls attention *away*; the mind wanders, like staring out a window. *(Built.)*
- **Animated typography** — important words from the conversation, animated and dissolving over the plain theme background, in the theme's own font and colours. Mild engagement; keeps the mind *near* the topic, for brains that think better lightly occupied. *(Built.)*
- **Away** — minimal: the theme background and a short, gentle suggestion to leave entirely (tea, stand up, go outside, come back). Full disengagement; owns the away invitation. *(Built.)*

## How a thinking visual is built — start / run / finish  [decided]

Every thinking visual moves through three phases, so that even one which needs a model call still appears instantly:

- **start** — synchronous, drawn immediately, waiting on nothing: a static frame or an opening transition. (Clouds in the sky: the clouds appear and begin to drift. Animated typography: the bare theme background, ready for words.)
- **run** — the wait itself, and the only place slow work lives. A visual may here make a **quick Haiku call** (below) for content — the words for animated typography, a personalized line for away — then bring it to life.
- **finish** — the reply has arrived: the visual transitions to a **rest state** (the clouds vanish to a clear sky). This is the ambient readiness cue (last section). **finish never reveals the response** — it only signals, calmly, that the answer is here.

Leaving a visual — via "Show me" or ESC — tears it down.

### The quick Haiku call  [decided]

Any thinking visual can make a small, fast **auxiliary** call — pinned to **Haiku** for speed — to fetch the content it needs (the salient words for animated typography; a personalized activity for away). This is **not Otis's voice**: it is a utility call, never shown as a reply, and it **degrades gracefully** — with no key or on failure the visual simply does without (animated typography stays a calm empty sky). The capability is general; the thinking visuals are merely its first user.

For **away**, the personalized line is drawn from a prepared **`away_hints.md`** (several generic activities) and tailored to the user's situation and notebook — location and character sheet (see [data_and_storage.md](data_and_storage.md)). *[leaning]* — the architecture is prepared, but the personalization depends on data that arrives with the notebook and `user_situation` work; until then away shows a static invitation.

> **[open]** How to word the away suggestion so it feels like an invitation, never a dismissal. A copy problem, not a structural one — and the seed for `away_hints.md`.

## The ambient readiness cue  [decided]

Readiness must be **discovered, not announced**. A notification ping is itself a stimulation/interruption — the exact thing "Be bored" warns against. So:

- **No badges, no pings, no alerts.**
- If a visual is active, its **finish transition is the cue**: the clouds vanish, the sky clears — a change perceptible even in peripheral vision. The user glances over and sees, calmly, that the answer has arrived.
- At that same moment the **"Show me"** button appears in **one fixed place** — **bottom centre** for now — so the eye always knows where to find it. (A consistent, predictable location matters more than the exact spot; this is one to judge live.)
- If no visual is active, the cue is simply that same **"Show me"** button appearing on the waiting screen.

The "Show me" click is then a small, deliberate **threshold** — the user choosing to re-enter their attention. A mindful transition, not a reflex.
