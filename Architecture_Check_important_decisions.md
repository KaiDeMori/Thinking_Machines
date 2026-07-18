# Architecture check (pre-M6) — decisions

One real fork survived scrutiny. Two candidates turned out to be determined choices, not decisions — they are recorded in `Architecture_Check_results.md` under "Determined in the check".

## Whether turn orchestration leaves `prompt_box.ts` first

`execute_pending_turn`, `build_conversation`, and `build_prose_layers` live in the page-layer `prompt_box.ts`, beside the DOM composer. The M6 substrate grows exactly these three: entry persistence, the to_otis reconstruction, and the recomposed tool bundles.

- **Extract first** — move turn execution into its own module (for example `src/otis/topic_turn.ts`), then build the substrate there. One-time churn now; the page stays thin; the substrate lands where it will live.
- **Grow in place** — build the substrate inside `prompt_box.ts` and defer the extraction to a dedicated refactoring session, the way the `side_call` fold is deferred.

Both are legitimate: extract-first spends restructuring effort before any M6 behavior exists; grow-in-place follows the project's established pattern of deferring refactors to dedicated sessions, at the cost of new load-bearing code being born in a UI file.

Recommendation: extract first.
