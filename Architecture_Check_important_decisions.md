# M4→M5 architecture check — decisions to make

Real forks where a human has to choose before M5 (Music & Soundscapes). Obvious choices are left out. Supporting observations are in `Architecture_Check_results.md`.

## 1. Consolidate the turn engine now, or defer to M6?

Turn composition exists twice: `execute_pending_turn` (the topic turn) and meet-Otis's `run_pending_turn`. Both compose the notebook + person-information + realm bundles, assemble the prompt from `character + intent + notebook_stance + user_context`, run the tool loop, and handle the empty-reply fallback — with the model/effort/thinking wiring and a `4096` constant copied in each.

M5 does **not** force this: the Music topic is another intent and flows through `execute_pending_turn` unchanged. So the fork is about leverage and timing, not necessity.

- **Extract now** a single `run_otis_turn(prose_layers, conversation, extra_bundles, options)` seam that both sites call. Removes the duplication, and — because the seam would take an injected message creator like `drive_tool_loop` already does — makes the turn engine unit-testable for the first time. Cost: one refactor touching two working call sites while M5 is also touching this area.

Extract now!

## 2. What shape is the soundscape side-call?

The soundscape suggestion is the second thinking-time side-call: parallel to the main turn, read-only over the notebook, topic-aware, `web_search` on, best-effort. The only side-call primitive today is `quick_haiku_call`, which sends a bare user message with no system prompt and no tools — too thin to carry the soundscape's prompt and web tools.

Two independent choices here:

- **General primitive vs bespoke.** Build a small general side-call (`system`, `model`, `tools`, `messages`, best-effort fallback) that the existing salient-words call could also migrate onto — versus a one-off soundscape function that leaves `quick_haiku_call` alone. A general primitive is only worth it if a second caller is real; salient-words is that second caller, which argues for generalising.
- **Where it hangs.** The suggestion surfaces through a music thinking-visual, so it could extend `Thinking_visual_context` (which already exposes `request_salient_words`/`request_away_hint`) — versus standing as its own side-call module that the visual consumes. Extending the context keeps the "content a visual asks for" pattern intact; a separate module keeps the API-shaped concern out of the visuals boundary.

We need one unified way to create side-calls that is reusable.

## 3. How do native web tools enter the request — and settle it once, or twice?

`web_search`/`web_fetch` are Anthropic server-side tools with no local dispatch, so they do not fit the `Tool_bundle` model (which pairs every tool with a dispatch). M5 needs them on the read-only side-call; M6 (find-the-error) will want them on the **main** turn. This is a now-or-later fork with a coupling.

- **Solve minimally for M5.** The side-call bypasses `compose_tool_bundles` and concatenates the native tool spec directly onto its request. Isolated, no change to the custom-tool seam, nothing to design for a milestone that has not started.
- **Design the native-tool seam once.** Extend the composition model to carry dispatch-less native tools now, so M6's main-turn web tools reuse it rather than re-solving.

We have to settle that first. Whatever it takes. I tested and Otis doesnt seem to have web search or fetch capabilities in normal conversations right now.
We need this feature before we can go on.