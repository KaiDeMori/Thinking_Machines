# What to test

## Current

### Intent selection after reload

After reloading the page, re-select an intent before attempting to send — the selection resets on reload. Verify that once re-selected, the second turn is sent successfully and Soki's reply is contextually coherent with the first.

**Expected once fixed:** no re-selection required; the last-used intent is pre-selected on reload.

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
- **Intent selection resets on reload** — must re-select before sending a second turn [FAIL]
