# Session flow — draft for discussion

Clean separation of the session into two named steps, plus a turn lifecycle that
never loses the user's words. No shortcuts: the gate is a real **Topic**, not a
turn count.

## Structure — separate files, no code-monster

Keep the existing pattern from [main.ts](../src/main.ts): one `render_*` function per
step in its **own file**, a tiny router swaps it into the mount. Whether we call them
"pages" or "view states" doesn't matter — the rule is **separation of concerns, one
file per step**. The prompt box (draft autosave + send + lifecycle) is shared by both
steps, so it lives in its **own module** that each step composes — that is where the
code-monster would otherwise grow.

- `pages/topic_start_page.ts` — the one-shot questionnaire + first prompt.
- `pages/conversation_page.ts` — the transcript + the ongoing prompt box.
- shared prompt-box module — autosave/send/lifecycle, used by both.

## Top-level flow

```mermaid
flowchart TD
    START(["App opens"]) --> RESUME{"Active Topic?"}
    RESUME -- "No" --> Q
    RESUME -- "Yes" --> RENDER

    subgraph TS["Topic Start — one file"]
      direction TB
      Q["4 questions as radio buttons — none selected"]
      FIELD["Prompt field — disabled"]
      Q --> CLICK["User clicks a button"]
      CLICK --> MEM["New Topic in memory<br/>intent set — NOT persisted"]
      MEM --> ACT["Prompt field becomes active"]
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
      RENDER["Render transcript (Markdown to HTML)<br/>restore draft, resume pending turn"]
      RENDER --> LOOP["Type to autosave to Send to call to persist"]
      LOOP --> RENDER
    end
```

## Topic Start — the one-shot questionnaire

- The four intent questions are a **radio group with nothing selected at start**.
- The **prompt field is disabled until a button is clicked.**
- Clicking a button **creates a New Topic in memory** (intent set) and activates the
  prompt field. Clicking another button just switches the selected intent (radio
  behaviour). **The button click itself is not persisted.**
- A Topic "technically" starts at the button click but only *really* starts once the
  initial prompt is sent — so we don't write anything to storage on the click alone.

## Persist early — never lose the user's words

The current code persists only *after* Soki replies. Two ways that loses work: an hour
on a prompt then an accidental reload **before sending**, or the network dropping **while
waiting**. So persistence moves ahead of the network call, on these exact triggers:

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
[data_and_storage.md](data_and_storage.md), not yet implemented. No turn-counting proxy.

## New milestone — readable transcript (render Markdown)

The raw transcript is impossibly hard to read, and that directly blocks **M2** (author
the persona by *reading real transcripts*). So a readable transcript is its own
milestone, landing with/before M2 rather than waiting for the M5 experience layer.

Render Soki's Markdown to HTML with a real library. Candidates:

| Option | Why | Watch-outs |
| --- | --- | --- |
| **markdown-it + DOMPurify** (recommended) | Powerful, synchronous, CommonMark + rich plugin ecosystem; DOMPurify sanitizes the HTML (model output is untrusted — must sanitize against XSS) | Two deps to wire |
| **marked + DOMPurify** | Smallest/simplest, very popular | Fewer plugins than markdown-it |
| **remark / rehype (unified)** | Most powerful, AST-based, huge plugin ecosystem, sanitize in-pipeline | Heaviest, async, more setup |

Optional add-ons when content needs them (a *thinking/learning* app likely will):
- **KaTeX** (`markdown-it-katex`) for math.
- **highlight.js** or **Shiki** for code blocks (Shiki is prettier but async/heavier).

Recommendation: **markdown-it + DOMPurify** — synchronous render, safe by construction,
room to add KaTeX/highlighting later without changing the seam.

## Open question

- **Starting a *new* Topic from Conversation** (re-entering Topic Start, archiving the
  old Topic to the shelf) — in scope now, or later with the Topic shelf?
