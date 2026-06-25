# What to test

## Current

### M3 chunk 1 — the deferred reveal

- Send → no reply renders; waiting area shows the thinking line + the verbatim "Go make a tea…" invite; no spinner, no countdown; the composer does not say "Saved on this device."
- Reply arrives → the waiting line quietly changes to the ready line and a "Show me" button appears; no ping/badge/sound; nothing reveals on its own.
- Click "Show me" → the reply appears instantly; flip-nav now counts it as the latest reply.
- Reload before revealing → reopens to the "Show me" gate (not auto-revealed), reply text intact; reveal still works.
- Network drop after Send but before the reply → reload retries (thinking) and lands at the "Show me" gate.
- Forced failure (bad key / offline) → failed line shown; reload picks it back up; no words lost.
- Flip back through older replies while a reply is unrevealed → history undisturbed; the gate reappears at the latest position.

---

## Past tests

### FC1–FC5 + M1 — full flow end-to-end

- Cold start → technical config page [PASS]
- API key saved → Home [PASS]
- Create user → onboarding sequence → Home [PASS]
- Start new Topic: prompt box hidden until question selected; revealed + focused on click [PASS]
- Type → autosave after idle → reload → draft restored [PASS]
- Send → latest Soki reply only (DOMPurify-sanitised markdown) [PASS]
- Flip `← N / M →` through past replies; prompt box hidden on history [PASS]
- Back to Home → Topic on shelf (description + datetime) [PASS]
- Continue → resumes Topic [PASS]
- Second user → separate shelf and profile [PASS]

### M1 — walking skeleton end-to-end

- Cold start routes to config page [PASS]
- API key saved → routes to session page, survives reload [PASS]
- Guard rail: send without intent → "choose a question first" [PASS]
- Guard rail: send with empty textarea → "type something" [PASS]
- Happy path: intent selected → prompt sent → reply appears, textarea clears [PASS]
- Transcript persists across reload with correct intent label [PASS]
- Second turn is contextually coherent with first (conversation replayed) [PASS]
- Config button navigates back; stored key is intact [PASS]
- **Intent selection resets on reload** — must re-select before sending a second turn [FAIL → fixed]
