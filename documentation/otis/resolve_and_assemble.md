# Resolve and assemble

A tool that can fail deterministically splits into two layers. The **resolve** layer turns every deterministic signal into typed state. The **assemble** layer turns that state, together with the situation, into what the agent hears. This is the general pattern; every tool applies it.

## Resolve

Whenever the code can decide something deterministically, resolve it into explicit typed state rather than leaving it implicit or deferring it to the agent.

Model the mutually-exclusive outcomes as one discriminated union with a single discriminant — not a set of independent booleans. This makes illegal states unrepresentable and gives exhaustiveness. Booleans that must all hold, or that are named for the absence of a problem, are a verdict or a reason wearing a checklist's clothes; resolve them into the union.

A flow that gates step by step returns exactly one terminal state, so the states are mutually exclusive by construction and the union enforces it.

The contract is **lossless**: unfold every distinction the assemble layer might act on — no more, no less. State carries a payload only where assemble could use it. A detail is pure diagnostics only while nothing consumes it; the moment any assemble surface has an audience for it — the agent, the person in a notice, a stored record — it stops being diagnostics and rides the state. What remains genuinely audience-less goes to the log at the point of detection, not onto the state.

## Assemble

Take the resolved state and the situation, and produce the receiver's directive — what to do next. Run the decision tree here, in code; hand the receiver a conclusion, never the raw mechanism to re-derive. This is what keeps the agent's standing context on the happy path and lets each message stay brief and specific to the state.

The receiver varies by situation: the agent (a tool hands Otis a directive), the person (a turn-level failure renders a notice in chat), or nobody (a decorative side-call silently substitutes its fallback). The mechanics are identical in every case — typed state in, per-state authored output out; only the audience changes.

One situation can have two receivers at once — though a receiver need not get an assembled rendering at all; sometimes it simply sees what was actually exchanged, with nothing to reconstruct. A turn-level failure shows the person one fixed authored sentence per state — general, actionable, no raw mechanism, assembled fresh at render time from the persisted state. Otis's own view of the same failure is not assembled to match: a response-came-back failure stores the model's actual response verbatim as its transcript entry, with no notice framing added, so Otis sees exactly what it said (or, on a tool-rounds-exhausted turn, the genuine tool history plus one synthetic closing result). Verbatim capture is the deliberate exception to the two-receivers shape — the turn-level failure used to hand the agent the same authored sentence as background; now that receiver gets no rendering of its own, because the wire transcript already is its view.

## Detect once, interpret per situation

Some signals cross-cut every tool — a provider-level refusal or moderation is detected the same way everywhere. Detect these once, in the shared resolve layer. Their meaning, though, is decided per tool in assemble: the same resolved state becomes a different message from one situation to the next.

## Assembly is per-tool

The genericness is real only in detection. At the assemble layer nothing is generic enough to share: a message that fits every tool is too vague to be a directive. So assemble per tool, explicitly. Do not add implicit shared defaults — they make it easy to forget a case. Do not merge two situations' assembly just because they read alike today; leave the repetition until the sharing is obvious from the design, since domains coupled early cannot diverge cleanly later.

## Failure shape

Two kinds of failure, and the agent's directive follows the kind:

- **Content** — the agent's own input is bad. Actionable: the agent revises and retries.
- **Infrastructure** — a technical failure that cross-cuts the pipeline and cannot be fixed by editing content. The agent retries, or stops.

A non-retryable signal — moderation, refusal — is deterministic: retrying the identical request changes nothing. Resolve it as its own state so it is never retried and never mislabeled as transient.

## Giving up

Two triggers, in different places:

- **Soft** — the agent's judgment over a run of failures. This lives in the agent's context, not in code; the tool is stateless per call.
- **Hard** — a single non-retryable signal. The code surfaces it distinctly so the agent stops at once rather than hammering a wall.

## Replay

Wherever a receiver does get an assembled rendering, it must render identically live and replayed, so whatever it branches on is persisted with the state — true of the person's chat notice and a tool's statement to the person alike. It does not apply to a receiver that isn't assembled in the first place: the model's own transcript entry is simply resent as stored, live or replayed, with no rendering step to keep honest.
