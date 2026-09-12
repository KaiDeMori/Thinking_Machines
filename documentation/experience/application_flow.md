# Application flow, pages, and navigation

How a person moves through the app, and the top-level screens they move between. Everything joins at **Home**: first startup arrives there after onboarding, a returning user lands there directly (or resumes straight into an in-progress Topic), and a new Topic can be started only from there.

The guiding rule: technical setup (per-install) is strictly separate from new-user onboarding (per-user).

## The whole journey

```mermaid
flowchart TD
    OPEN(["App opens"]) --> HASKEY{"API key set?"}
    HASKEY -- "No — first startup" --> TECH["Technical config page"]
    TECH --> PRELOAD["Preload — warm fonts into cache"]
    PRELOAD --> ONB
    HASKEY -- "Yes" --> HASUSER{"Current user?"}
    HASUSER -- "No" --> ONB
    HASUSER -- "Yes" --> RESUMEONB{"Onboarding resume step?"}
    RESUMEONB -- "Yes" --> ONB
    RESUMEONB -- "No" --> RESUME{"Active Topic?"}
    RESUME -- "Yes — resume" --> RENDER
    RESUME -- "No" --> HOME

    HOME["Home — previous Topics + config"] -- "Config → Users → New user" --> ONB
    HOME -- "Start new Topic" --> Q
    HOME -- "Continue a Topic" --> RENDER

    subgraph ONB["New-user onboarding"]
      direction TB
      LANG["Language — bare, comes first"] --> APPEARANCE["Appearance — theme · fonts · size"]
      APPEARANCE --> NAME["Name — promotes the new user"]
      NAME --> VIS["Visual representation"]
      VIS --> WELCOME["Welcome — empty seat + the idea in short"]
      WELCOME --> MEET["Meet Otis — seed the person read"]
    end
    ONB --> HOME

    subgraph TS["Topic start — one file"]
      direction TB
      Q["5 topic buttons — none selected"]
      Q --> CLICK["User clicks one"]
      CLICK --> MEM["New Topic in memory<br/>intent set — not persisted"]
      MEM --> ACT["Prompt box revealed + focused"]
    end
    ACT --> TYPE["User types"]
    TYPE -. "non-empty + 1s idle" .-> SAVE[("Persist Topic + draft")]
    TYPE --> SEND["Send"]
    SEND --> PUSER[("Persist turn: awaiting_reply<br/>clear draft")]
    PUSER --> RENDER

    subgraph CONV["Conversation — one file (owns the wait & reveal)"]
      direction TB
      RENDER["Show latest Otis reply + composer<br/>restore draft; resume an unfinished turn"]
      RENDER -- "Send / resume awaiting turn" --> WAIT["Waiting — Otis thinks<br/>opt-in thinking visual; ESC leaves"]
      WAIT --> READY[("Reply cached: ready_to_reveal<br/>ambient cue, never auto-shown")]
      READY -- "Show me" --> REVEAL[("Turn complete — reveal cached reply")]
      REVEAL --> RENDER
      RENDER -- "← flip back" --> HIST["View past reply — N / M"]
      HIST -- "flip forward →" --> RENDER
    end
    RENDER -- "Back to Home — only exit from a Topic" --> HOME
```

## Pages and the router

`src/app_router.ts` holds the route union and `create_navigate`, which applies the current user's theme and font then renders one `render_*` function into the mount point. Routes: `technical_config`, `preload`, `onboarding` (with a step), `home`, `config_hub`, `users`, `appearance`, `reread_intro`, `topic_start`, `conversation`.

Every route renders beneath a router-owned app header (`src/ui/app_header.ts`), fixed to the viewport, with two slots that never move: the back action on the left — Back to Home from the configuration hub, Topic start, and the Conversation; Back to Configuration from the configuration sub-pages — and Configuration on the right, on Home only. A page without an action keeps an invisible placeholder in that slot, so the other slot stays put. Pages carry no navigation buttons of their own. The router resets the viewport to the top on every navigation, and the conversation page does the same on every change of view.

- **Home** — the landing once set up: the shelf of previous Topics; Configuration is reached through the header. The only place a Topic is started or continued.
- **Config hub** — leads to Users (switch/create users; creating one triggers onboarding), Appearance (language, theme, visual representation, fonts, size), the Technical config page, and a link to re-read the intro.
- **Technical config** — per-install: the API key field, a well-formedness guard, and a test-connection check. The same page is used at first startup.
- **Preload** — a transient first-startup screen that warms the bundled fonts, shown after the connection test and before onboarding.
- **Topic start** and **Conversation** — below.

`src/initial_route.ts` decides the entry route on boot: no API key → technical config; no current user → onboarding at the language step; a resumable onboarding step saved (`visual_representation`, `welcome`, `meet_otis`) → resume it; an active-topic pointer set → conversation; otherwise Home. `main.ts` clears the per-tab onboarding pointer on every boot, so an abandoned flow never resumes.

First startup is the only path that chains technical setup → preload → onboarding into Home; everything else is reached through the header's Configuration action on Home.

## Structure

One `render_*` function per step in its own file under `src/pages/`; the router swaps it into the mount point. The prompt box (draft autosave, send, lifecycle) is shared, so it lives in its own module (`src/pages/prompt_box.ts`) that both Topic start and Conversation compose.

## Topic start

The five topic buttons are a radio group with nothing selected. The prompt box is hidden until a button is clicked — the textarea is never toggled `disabled` (re-enabling a disabled textarea can leave it non-editable in Chromium until a reflow), so the whole box is hidden and an always-enabled one revealed. Clicking a button creates a new Topic in memory (`begin_new_topic_session`) with the intent set, and reveals and focuses the prompt box; clicking another button just switches the intent. The button click itself persists nothing.

On Send, Topic start hands off to the Conversation page (it does not run the request itself), which fires the request exactly once.

## Persist-early lifecycle

```mermaid
stateDiagram-v2
    [*] --> typing: button clicked, field active
    typing --> draft_saved: non-empty + 1s idle
    draft_saved --> typing: keeps typing
    typing --> awaiting_reply: Send (persist, then hand off)
    draft_saved --> awaiting_reply: Send (persist, then hand off)
    awaiting_reply --> ready_to_reveal: reply received (cached, not shown)
    awaiting_reply --> awaiting_reply: reload / retry
    awaiting_reply --> complete: resolved failure (system notice, no reveal)
    ready_to_reveal --> complete: user clicks "Show me"
    complete --> [*]
```

On reload a persisted draft is restored verbatim; a turn left in `awaiting_reply` (network dropped mid-wait) is re-run, and one left in `ready_to_reveal` resumes straight to the Show-me gate. A turn that resolved to a failure was persisted `complete`, so it simply shows its system notice and never re-runs. The re-run is bounded by a persisted per-turn send-attempt cap; past it the turn resolves as `send_attempts_exhausted` and never re-runs.

## Conversation

The page shows only Otis's latest reply — the user's own prompt is not echoed — rendered with markdown-it plus DOMPurify. It owns the wait and the reveal (see thinking time). `← N / M →` controls flip through past complete turns. The one navigation out of a Topic is the header's **Back to Home** action, which clears the active-topic pointer and the draft. The flip controls keep their space while they do not apply, so the reply beneath them never moves. To start a different Topic, return to Home first.
