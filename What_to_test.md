# What to test

## Current

### Intent persistence fix

Verify the intent selection survives a page reload.

- Select an intent, send a turn, reload the page
- Confirm the same intent is pre-selected (shown in the "Selected: …" line) without any manual re-selection
- Send a second turn immediately — confirm it goes through and Soki's reply is contextually coherent with the first

---

## Past tests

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
