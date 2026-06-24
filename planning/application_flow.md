# Application flow — the journey, end to end

The single picture of how a person moves through the app: from opening it, through
first-time setup and onboarding, to **Home**, and from there into a Topic. Everything
joins at **Home** — first startup arrives there after onboarding, a returning user lands
there directly (or resumes straight into an in-progress Topic), and a **new Topic can be
started only from there**.

This doc owns the **flow diagrams**. The *content* of each phase is detailed elsewhere:

- Pages and the per-install/per-user split — [application_pages_and_navigation.md](application_pages_and_navigation.md).
- Onboarding phases (language, theme, visual representation, welcome, explain, meet Soki, first situation) — [new_user_onboarding.md](new_user_onboarding.md).
- The session itself (questions, the human-initiates rule, the conversation) — [interaction_loop.md](interaction_loop.md).
- What gets stored and where — [data_and_storage.md](data_and_storage.md).

## The whole journey  [leaning]

```mermaid
flowchart TD
    OPEN(["App opens"]) --> HASKEY{"API key set?"}
    HASKEY -- "No — first startup" --> TECH["Technical config page"]
    TECH --> ONB
    HASKEY -- "Yes" --> RESUME{"Active Topic?"}
    RESUME -- "Yes — resume" --> RENDER
    RESUME -- "No" --> HOME

    HOME["Home page — previous Topics + config"] -- "Config → Users → Create user" --> ONB
    HOME -- "Start new Topic" --> Q
    HOME -- "Continue a Topic" --> RENDER

    subgraph ONB["New-user onboarding"]
      direction TB
      LANG["Language selection"] --> THEME["Theme selection"]
      THEME --> VIS["Visual representation"]
      VIS --> WELCOME["Welcome — Soki invites user to sit"]
      WELCOME --> EXPLAIN["Explain the idea"]
      EXPLAIN --> MEET["Meet Soki — seed character sheet"]
      MEET --> SITU["First user_situation"]
    end
    ONB --> HOME

    subgraph TS["Topic Start — one file"]
      direction TB
      Q["4 questions as buttons — none selected"]
      Q --> CLICK["User clicks one"]
      CLICK --> MEM["New Topic in memory<br/>intent set — not persisted"]
      MEM --> ACT["Prompt box revealed + focused"]
    end
    ACT --> TYPE["User types"]
    TYPE -. "non-empty + 1s idle" .-> SAVE[("Persist Topic + draft")]
    TYPE --> SEND["Send"]
    SEND --> PUSER[("Persist turn: awaiting_reply<br/>clear saved draft")]
    PUSER --> CALL["Call Soki"]
    CALL --> DONE[("Update turn: complete")]
    DONE --> RENDER

    subgraph CONV["Conversation — one file"]
      direction TB
      RENDER["Show latest Soki reply (Markdown → HTML)<br/>restore draft, resume pending turn"]
      RENDER -- "← flip back" --> HIST["View past reply — N / M<br/>prompt box hidden"]
      HIST -- "flip forward →" --> RENDER
      RENDER --> LOOP["type → autosave → send → call → persist"]
      LOOP --> RENDER
    end
    RENDER -- "Back to Home — only exit from a Topic" --> HOME
```

## Structure — separate files, no code-monster

Keep the pattern from [main.ts](../src/main.ts): one `render_*` function per step in its
**own file**, a tiny router swaps it into the mount. Whether we call them "pages" or "view
states" doesn't matter — the rule is **separation of concerns, one file per step**. The
prompt box (draft autosave + send + lifecycle) is shared, so it lives in its **own module**
that each step composes — that is where the code-monster would otherwise grow.

- `pages/topic_start_page.ts` — the one-shot questionnaire + first prompt.
- `pages/conversation_page.ts` — single-turn dialog view (latest Soki reply + prompt box) with `← N/M →` flip navigation through past replies.
- shared prompt-box module — autosave/send/lifecycle, used by both.

## Topic Start — the one-shot questionnaire

- The four intent questions are a **radio group with nothing selected at start**.
- The **prompt box is hidden until a button is clicked.** The textarea itself is never
  toggled `disabled` — re-enabling a disabled textarea leaves it non-editable in Chromium
  until a reflow, so we hide the whole box and reveal an always-enabled one instead.
- Clicking a button **creates a New Topic in memory** (intent set) and **reveals the prompt
  box, focusing the textarea**. Clicking another button just switches the selected intent
  (radio behaviour). **The button click itself is not persisted.**
- A Topic "technically" starts at the button click but only *really* starts once the
  initial prompt is sent — so we don't write anything to storage on the click alone.

## Persist early — never lose the user's words

Persistence moves **ahead of the network call**, so neither an accidental reload before
sending nor a dropped network while waiting can lose work:

- **Button click** → nothing persisted (in-memory Topic only).
- **Non-empty prompt + 1 second of inactivity** → persist the Topic + the draft
  (debounced autosave). This is the first thing written to storage.
- **Send** → persist the turn (user prompt, `status = awaiting_reply`) *before* the
  network call, and clear the saved draft.
- **Reply received** → fill in `soki_reply`, mark the turn `complete`.

```mermaid
stateDiagram-v2
    [*] --> typing: button clicked, field active
    typing --> draft_saved: non-empty + 1s idle
    draft_saved --> typing: keeps typing
    typing --> awaiting_reply: Send (persist before network call)
    draft_saved --> awaiting_reply: Send (persist before network call)
    awaiting_reply --> complete: reply received
    awaiting_reply --> awaiting_reply: reload / retry
    complete --> [*]
```

On reload, a persisted draft is restored verbatim, and a turn left in `awaiting_reply`
(network dropped mid-wait) is resumed with a retry. The gate is whether an **active
Topic** exists — a real entity (intent + `user_situation` + working notes + turns) per
[data_and_storage.md](data_and_storage.md). No turn-counting proxy.

Each turn in the dialog view shows **only Soki's reply** — the user's own prompt is not
echoed back. Soki's reply is rendered with **markdown-it + DOMPurify** — synchronous
render, model output is untrusted so it must be sanitized against XSS. Room to add KaTeX /
code highlighting later without changing the seam.

## Starting and leaving a Topic  [decided]

A new Topic starts **only on the Home page** — Home is the single launch point. During an
active Topic there is **no way to switch or add a Topic**; the Conversation offers exactly
one navigation out: a **Back to Home** button. To start a different Topic, return to Home
first. This keeps each Topic a single, undistracted thread, and Home the one hub for
choosing what to think about next (see [philosophy.md](philosophy.md)).

**The active-Topic pointer.** Which Topic is live is held by a single pointer (zero or one):
set when a Topic is started or continued, cleared by **Back to Home**. There is no "ending" a
Topic — it is either the active one or back on the shelf, ready to be continued. On app-open a
set pointer resumes the conversation; otherwise the user lands on Home. The data home and the
localStorage/IndexedDB split are in [data_and_storage.md](data_and_storage.md).
