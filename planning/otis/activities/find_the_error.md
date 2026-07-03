# Find-the-error (M6, not built)

The activity layer, and the one activity planned for V1. Not built; the assembler slot for `active_activity` exists and is always `null` today.

## The mechanic

A learning game: Otis states something that is almost true, and the user hunts for the error or weak spot. Otis openly knows the answer here — but it is framed as a declared game with rules, so it is not the fake-naïve questioning the co-thinker stance rejects. When an activity is running, its prose is layered into the system prompt (the `active_activity` slot); when it ends, the layer is removed.

## The verification requirement

The ruse must actually hold up: the stated error must be real and the rest of the statement otherwise sound. This is confirmed with at least two independent verification calls to separate checker passes. Because they are slow and expensive and the user has walked away during thinking time, the deferred reveal makes the cost invisible — this is the case latency-as-a-feature is built for.

Two of the checkers are different in kind and cannot be a single call: a fact-gathering call uses citations (`web_search` / `web_fetch`), and a structured-output verifier uses `output_config.format`. Citations and structured outputs are mutually exclusive in one call (returns 400), so they are separate calls by construction.

## To build

- A ruse generator that produces the almost-true statement.
- The two independent verifier calls (a citations checker and a structured-output checker).
- Wiring the transient activity layer into the topic turn (the assembler slot is ready).

Where-to-drive for the milestone is citations and structured outputs against the live API; the `web_search` shape is de-risked earlier by M5's soundscape side-call (current tool types `web_search_20260209` / `web_fetch_20260209` on Opus 4.8). The authored activity prose is a stub (`otis/activities/find_the_error.activity.md`); its semantics are still open.
