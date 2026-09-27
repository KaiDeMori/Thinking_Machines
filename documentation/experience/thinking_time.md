# Thinking time — the deferred reveal and the thinking visuals

The heart of the experience: the machine waits for the person, never the other way around. Implemented in `src/pages/conversation_page.ts` and `src/thinking_visuals/`.

## The deferred reveal

The response is never shown until the person asks for it. When a turn is sent, Otis works out of sight; the reply is stored as `ready_to_reveal` (cached, pre-rendered) and never auto-shown. When it is ready, the person clicks a calm **Show me** button, which marks the turn `complete` and reveals the cached reply — instant, because the waiting was already done. Nothing is ever pushed.

Why it matters: attention sovereignty (the person never waits for the machine); leaving without penalty (the answer waits however long the person is gone); and free latency (slow multi-pass verification and slow frontier models cost zero UX once the person has walked away, which directly serves factual correctness).

The waiting screen has four states (`idle` / `thinking` / `ready` / `failed`). While Otis works it shows a single fuzzy line ("Let me think about that…"); when the reply lands the line changes and Show me appears. Through `thinking` and `ready` the chosen visual representation looks into the distance above the waiting area, and turns to the person only on the reveal (`experience/application_flow.md`, Conversation). A turn that ends in anything other than a reply stores nothing and shows the `failed` state: the line "Otis could not answer this time…" (`conversation.turn_failed`), then either the muted system-notice card for the failure (`chat_notice_for`, `otis/system_notices.md`) or, for a turn that could not complete at all, its detail in a monospace block. The view stays on the last complete turn, and the prompt box beneath holds the person's text, ready to send again. A turn that fails while the person is elsewhere shows its failure once, when they return to the conversation. The gate is soft: fuzzy timing language, never a countdown, never an artificial timer — the wait is exactly the real work. (In development only, `apply_artificial_thinking_delay` adds a fixed 5-second pause so the wait can be felt. `thinking_visuals_debug_mode`, in `src/dev/thinking_visuals_debug_mode.ts`, goes further: it skips the real Otis request and resolves the turn from a synthetic delayed reply, so the waiting states and the visuals can be exercised without network access.)

## The thinking visuals

A set of full-viewport visuals shown during the wait, offered as the buttons of the shelf in a fixed place and order. The person picks one to step into, or none — a visual never appears on its own. Pressing **ESC** deactivates the visual and returns to the waiting screen; that is purely visual — the request keeps running and the answer keeps waiting. There is no remembered default; the choice is made fresh each time.

Every shelf button can also be pressed with its shelf hotkey (`thinking_visuals.md`, The shelf). One `document` listener, installed at boot (`install_thinking_visual_hotkeys`, `src/thinking_visuals/thinking_visual_hotkey_listener.ts`), turns a key press into a click on the first shelf button that carries the key and has no `hidden` or `inert` ancestor, and prevents the key press's default action. A key press counts when it is one letter or one decimal digit, compared without regard to case, without `Ctrl`, `Alt`, or `Meta`, and neither a key repeat nor part of a composition (`hotkey_from_key_event`, `src/thinking_visuals/thinking_visual_hotkeys.ts`). The shelf is shown only while a turn is thinking, and the overlay makes it inert while a visual runs, so the hotkeys act exactly on the waiting screen. They do nothing while the diagnostics log overlay (`is_log_export_overlay_open`) or a `<dialog>` is open. The click is the button's own, so the visual opens and focus returns exactly as after a mouse click. The listener sits on `document` for two reasons. The router replaces page DOM without a teardown hook, so a listener registered by the page would accumulate. And a cloud world adds its own panel-hotkey listener to `document` during that click, which the DOM does not invoke for the key press it is already dispatching there, so the `C` that opens Cartoon never also opens its Clouds panel.

The worlds, the shelf of styles, custom styles, and the earned intents are in `thinking_visuals.md`.

The shelf offers (`thinking_visuals` in `src/thinking_visuals/thinking_visual_catalog.ts`, in shelf order):

- **Blank screen** (🌑) — the base visual: a veil in the person's chosen colour fades in over the page and, when the reply lands, fades out again; the page itself is the rest state. A colour control in its bottom-left corner, part of the veil so it appears and fades with it, changes the colour, persisted as a preference. No panel, no styles.
- **Clouds in the sky** (☁), **Fractal clouds**, and **Fractal clouds (WebGL)** — the cloud worlds: a calm drifting sky that pulls attention away.

Three further visuals are built but parked out of the shelf for the tester release, held in `parked_thinking_visuals` and still reachable in the dev gallery: **Animated typography** (Aa) — salient words from the conversation, animated over the theme background; **Away** (☕) — the theme background plus a gentle suggestion to leave entirely; **Soundscape** (🎧) — one listening suggestion. Moving an entry back into `thinking_visuals` offers it again.

While a visual is active the page's fixed actions are hidden beneath it; the overlay's own reveal button is the one Show me. It takes focus when the reply arrives, and a click into the visual that would move focus to nothing puts it back. Leaving the visual hands the element focused before it opened to the host page (`return_focus`, `thinking_visual_overlay.ts`), which returns focus to it while it is shown and otherwise applies its own focus rule, so focus never lands on a shelf button the page has hidden meanwhile.

Each visual moves through **start** (synchronous, drawn immediately), **run** (the wait itself, the only place slow work lives), and **finish** (the reply has arrived: a transition to a rest state). Finish never reveals the response — it only signals, calmly, that the answer is here (the ambient readiness cue). Leaving a visual, via Show me or ESC, tears it down.

## The quick Haiku call

A thinking visual may make a small auxiliary call for its content, pinned to Haiku for speed (`request_side_call` in `src/anthropic/side_call.ts`, the shared thinking-time side-call method — see `otis/prompt_composition.md`), never shown as a reply. It degrades gracefully: with no API key or on failure the visual simply does without. Animated typography (parked) uses it to fetch the salient words (up to seven, parsed from the reply, driven by `src/thinking_visuals/prompts/salient_words.md` over a conversation excerpt).

Away (parked) is architected for the same personalisation — drawing a line tailored from the notebook — but currently returns a static first line from `src/thinking_visuals/prompts/away_hints.md`. Personalisation depends on the notebook being rich enough; until then away shows the static invitation.

## The ambient readiness cue

Readiness is discovered, not announced: no badges, no pings, no alerts. If a visual is active, its finish transition is the cue. At the same moment Show me appears at the bottom centre of the viewport: the page's fixed action with the state line above it when no visual is active (`experience/application_flow.md`, Fixed actions and inline controls), or the overlay's own reveal button while one is. The Show me click is then a small, deliberate threshold — the person choosing to re-enter their attention.
