# What to test — walking skeleton (M1)

Run `npm run dev` and open the app in a browser. Work through these checks in order.

---

## 1 — Cold start routes to config

Open the app with no API key stored (fresh browser or cleared localStorage).

**Expected:** Config/technical page loads, not the session page.

---

## 2 — API key storage and routing

Enter a valid Anthropic API key and confirm/save it.

**Expected:** The app navigates to the session page automatically.

Reload the page.

**Expected:** The session page loads directly — no config page on reload.

---

## 3 — Guard rails before sending

On the session page, with no intent selected and no text typed, click **Send to Soki**.

**Expected:** A status message asks you to choose a question first. No API call is made.

Now select an intent but leave the textarea empty, then click Send.

**Expected:** A status message tells you to type something. No API call is made.

---

## 4 — Happy path: one full turn

Select any intent button (e.g. "What do you want to learn about?").

**Expected:** The selected-intent line updates to show your choice.

Type a short prompt and click **Send to Soki**.

**Expected:**
- The Send button disables while waiting.
- A "thinking…" status message appears.
- After a few seconds Soki's reply appears in the transcript above the input.
- The textarea clears.
- The status line reads "Soki replied — saved on this device."
- The Send button re-enables.

---

## 5 — Persistence across reload

Without sending another message, reload the page.

**Expected:** The transcript section ("This Topic so far") re-renders the turn from the previous step — both your prompt and Soki's reply — with the correct intent label.

---

## 6 — Second turn uses prior context

Send a follow-up message that refers to something Soki said in the first reply (e.g. "Tell me more about that.").

**Expected:** Soki's answer is coherent and clearly continues the conversation — it is not a fresh reply to the words in isolation.

---

## 7 — Navigation back to config

Click the **Configuration** button on the session page.

**Expected:** Config page loads. The stored key is still there (field is populated or shows a masked value). Navigating back does not clear the key.

---

## If something breaks

Note which step failed, any visible error text in the status line, and any console errors (F12 → Console). That is enough context to diagnose.
