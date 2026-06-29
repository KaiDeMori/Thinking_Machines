# Application flow — the journey, end to end

The single picture of how a person moves through the app: from opening it, through
first-time setup and onboarding, to **Home**, and from there into a Topic. Everything
joins at **Home** — first startup arrives there after onboarding, a returning user lands
there directly (or resumes straight into an in-progress Topic), and a **new Topic can be
started only from there**.

This doc owns the **flow diagrams**. The *content* of each phase is detailed elsewhere:

- Pages and the per-install/per-user split — [application_pages_and_navigation.md](application_pages_and_navigation.md).
- Onboarding phases (language, theme, visual representation, welcome, explain, meet Otis, first situation) — [new_user_onboarding.md](new_user_onboarding.md).
- The session itself (questions, the human-initiates rule, the conversation) — [interaction_loop.md](interaction_loop.md).
- The wait & reveal (deferred reveal, thinking visuals, the **Show me** gate) — [thinking_time.md](thinking_time.md).
- What gets stored and where — [data_and_storage.md](data_and_storage.md).

## The whole journey  [leaning]

```mermaid
flowchart TD
    OPEN(["App opens"]) --> HASKEY{"API key set?"}
    HASKEY -- "No — first startup" --> TECH["Technical config page"]
    TECH --> PRELOAD["Preload — warm fonts into cache"]
    PRELOAD --> ONB
    HASKEY -- "Yes" --> RESUME{"Active Topic?"}
    RESUME -- "Yes — resume" --> RENDER
    RESUME -- "No" --> HOME

    HOME["Home page — previous Topics + config"] -- "Config → Users → New user" --> ONB
    HOME -- "Start new Topic" --> Q
    HOME -- "Continue a Topic" --> RENDER

    subgraph ONB["New-user onboarding"]
      direction TB
      LANG["Language selection — bare, comes first"] --> THEME["Theme selection"]
      THEME --> NAME["Name — completes & promotes the new user"]
      NAME --> VIS["Visual representation"]
      VIS --> WELCOME["Welcome — Otis invites user to sit"]
      WELCOME --> EXPLAIN["Explain the idea"]
      EXPLAIN --> MEET["Meet Otis — seed notebook"]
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
    PUSER --> RENDER

    subgraph CONV["Conversation — one file (owns the wait & reveal)"]
      direction TB
      RENDER["Show latest Otis reply + composer<br/>restore draft; resume an unfinished turn"]
      RENDER -- "Send / resume awaiting turn" --> WAIT["Waiting screen — Otis thinks<br/>opt-in thinking visual; ESC leaves"]
      WAIT --> READY[("Reply cached: ready_to_reveal<br/>ambient cue, never auto-shown")]
      READY -- "'Show me'" --> REVEAL[("Turn complete — reveal cached reply")]
      REVEAL --> RENDER
      RENDER -- "← flip back" --> HIST["View past reply — N / M<br/>composer hidden"]
      HIST -- "flip forward →" --> RENDER
    end
    RENDER -- "Back to Home — only exit from a Topic" --> HOME
```

**First-startup preload.** Between the technical config page and onboarding, a brief preload screen warms the bundled fonts into the browser cache, so the appearance step (which renders every font) and the rest of onboarding appear without a font-swap flash. It runs **after** the connection test, on its own screen, so each waiting message stays honest — "testing connection" never silently covers the font download. Returning users (key already set) never see it. See [application_pages_and_navigation.md](application_pages_and_navigation.md) and [technology.md](technology.md).

## Structure — separate files, no code-monster

Keep the pattern from [main.ts](../src/main.ts): one `render_*` function per step in its
**own file**, a tiny router swaps it into the mount. Whether we call them "pages" or "view
states" doesn't matter — the rule is **separation of concerns, one file per step**. The
prompt box (draft autosave + send + lifecycle) is shared, so it lives in its **own module**
that each step composes — that is where the code-monster would otherwise grow.

- `pages/topic_start_page.ts` — the one-shot questionnaire + first prompt.
- `pages/conversation_page.ts` — single-turn dialog view (latest Otis reply + prompt box) with `← N/M →` flip navigation through past replies.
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
- **Send** → persist the turn (user prompt, `status = awaiting_reply`) and clear the saved
  draft, *then hand off*: Topic Start leaves for the Conversation page at once, which runs the
  request — so the user departs immediately and the request fires exactly once.
- **Reply received** → cache `otis_reply` (`status = ready_to_reveal`); the reply waits behind
  the **Show me** gate, never auto-shown.
- **Show me** → mark the turn `complete` and reveal the cached reply.

```mermaid
stateDiagram-v2
    [*] --> typing: button clicked, field active
    typing --> draft_saved: non-empty + 1s idle
    draft_saved --> typing: keeps typing
    typing --> awaiting_reply: Send (persist, then hand off)
    draft_saved --> awaiting_reply: Send (persist, then hand off)
    awaiting_reply --> ready_to_reveal: reply received (cached, not shown)
    awaiting_reply --> awaiting_reply: reload / retry
    ready_to_reveal --> complete: user clicks "Show me"
    complete --> [*]
```

On reload, a persisted draft is restored verbatim; a turn left in `awaiting_reply` (network
dropped mid-wait) is resumed with a retry, and one left in `ready_to_reveal` resumes straight to
the **Show me** gate. The gate is whether an **active
Topic** exists — a real entity (intent + `user_situation` + working notes + turns) per
[data_and_storage.md](data_and_storage.md). No turn-counting proxy.

Each turn in the dialog view shows **only Otis's reply** — the user's own prompt is not
echoed back. Otis's reply is rendered with **markdown-it + DOMPurify** — synchronous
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
