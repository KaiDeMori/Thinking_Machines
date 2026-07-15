# M4→M5 architecture check — decisions to make

Real forks where a human has to choose before M5 (Music & Soundscapes). Obvious choices are left out. Supporting observations are in `Architecture_Check_results.md`.

## 1. Consolidate the turn engine now, or defer to M6?

Turn composition exists twice: `execute_pending_turn` (the topic turn) and meet-Otis's `run_pending_turn`. Both compose the notebook + person-information + realm bundles, assemble the prompt from `character + intent + notebook_stance + user_context`, run the tool loop, and handle the empty-reply fallback — with the model/effort/thinking wiring and a `4096` constant copied in each.

M5 does **not** force this: the Music topic is another intent and flows through `execute_pending_turn` unchanged. So the fork is about leverage and timing, not necessity.

- **Extract now** a single `run_otis_turn(prose_layers, conversation, extra_bundles, options)` seam that both sites call. Removes the duplication, and — because the seam would take an injected message creator like `drive_tool_loop` already does — makes the turn engine unit-testable for the first time. Cost: one refactor touching two working call sites while M5 is also touching this area.

**Resolved — extract now.**

## 2. What shape is the soundscape side-call?

The soundscape suggestion is the second thinking-time side-call: parallel to the main turn, read-only over the notebook, topic-aware, `web_search` on, best-effort. The only side-call primitive today is `quick_haiku_call`, which sends a bare user message with no system prompt and no tools — too thin to carry the soundscape's prompt and web tools.

Two independent choices here:

- **General primitive vs bespoke.** Build a small general side-call (`system`, `model`, `tools`, `messages`, best-effort fallback) that the existing salient-words call could also migrate onto — versus a one-off soundscape function that leaves `quick_haiku_call` alone. A general primitive is only worth it if a second caller is real; salient-words is that second caller, which argues for generalising.
- **Where it hangs.** The suggestion surfaces through a music thinking-visual, so it could extend `Thinking_visual_context` (which already exposes `request_salient_words`/`request_away_hint`) — versus standing as its own side-call module that the visual consumes. Extending the context keeps the "content a visual asks for" pattern intact; a separate module keeps the API-shaped concern out of the visuals boundary.

**Resolved — one unified, reusable side-call primitive.** Constraint from §3: the dynamic-filtering web tools need a Sonnet/Opus-tier model, so a side-call that wants `web_search` cannot run on the Haiku `auxiliary_model` as-is. The primitive must take the model per call, and the soundscape call likely runs on Sonnet rather than Haiku.

## 3. How do native web tools enter the request — and settle it once, or twice?

`web_search`/`web_fetch` are Anthropic server-side tools with no local dispatch, so they do not fit the `Tool_bundle` model (which pairs every tool with a dispatch). M5 needs them on the read-only side-call; M6 (find-the-error) will want them on the **main** turn. This is a now-or-later fork with a coupling.

Priority: settle this first, whatever it takes. Otis has no `web_search`/`web_fetch` in normal conversation today — confirmed by test — and the feature is wanted before proceeding.

**Settled from the API reference.** The native tools are `web_search_20260209` and `web_fetch_20260209` (dynamic filtering), no beta header, server-executed: Otis emits the call, Anthropic runs it, and the result returns in the same response as a `web_search_tool_result` / `web_fetch_tool_result` block. The main-turn model supports them (Sonnet 5 in development, Opus 4.8 in production). `web_fetch` only retrieves URLs already present in the conversation, so `web_search` is the discovery tool. The absence in normal conversation is purely that the code never adds the tools to the request — not a capability gap.

**Two code obstacles the seam must clear, wherever web tools land:**

- Native tools carry no local dispatch, so they do not fit `Tool_bundle` / `compose_tool_bundles`. The request needs a channel for dispatch-less native tools — a separate `native_tools` input on the assembler, or a dispatch-less `Tool_bundle` variant.
- `drive_tool_loop` mishandles the server-tool `pause_turn` stop reason. The server-side tool loop caps at ten iterations and returns `stop_reason: "pause_turn"`; the loop today treats anything other than `tool_use` as a finished reply and returns early. It must re-send to resume. Harmless today (no server tools run), load-bearing the moment web tools are enabled.

**Model constraint.** The `_20260209` dynamic-filtering variants require a Sonnet/Opus-tier model. Haiku 4.5 (`auxiliary_model`) is not on that list, so the soundscape side-call cannot run `web_search_20260209` on Haiku — it moves to Sonnet, or falls back to the basic `web_search_20250305` (whether Haiku supports even the basic variant is unverified, and is the M5 web-tools spike).

**The open fork — a human call, because it contradicts the current design.** The plan of record keeps web tools off the open co-thinking turn: they were scoped to the read-only soundscape side-call (M5) and find-the-error citations (M6), to hold the calm, spoiler-free co-thinker stance.

- **A — web tools on the main topic turn.** Otis looks things up mid-conversation. A real product change from the current design; brings M6-style main-turn web tools forward. Uses `otis_model`, which already supports the tools.
- **B — settle and prove the seam now, but wire the tools only into the read-only side-call.** Build the native-tool channel and the `pause_turn` fix, but keep web tools on the M5 soundscape side-call, not the main turn. Matches the docs; the "normal conversation" test was how absence was noticed, not the target surface.

Pick A or B — it decides where the tools get wired once the seam exists.

**Resolved — A, disciplined.** Web tools on the main turn, reached through a coupled online realm (ground-rules prose + native tools), gated by an internal `enable_online_mode` flag (default on, not user-exposed). Consent is soft-prose; no user-facing toggle — Otis is trusted to do the right thing. Sonnet/Opus only, enforced by a typed model catalog (`Online_model_id` / `Auxiliary_model_id`). Music takes no online tools (curated source). One thin, options-steered side-call method for all side-calls. Now captured in the cascade: `platform/model_providers.md`, `otis/realms/realms.md`, `otis/prompt_composition.md`, `music/soundscapes.md`, `roadmap_and_milestones.md`.