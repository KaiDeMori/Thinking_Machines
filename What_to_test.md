# What to test

## Current

*(nothing pending)*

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
