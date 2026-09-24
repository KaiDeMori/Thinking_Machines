# Application flow, pages, and navigation

How a person moves through the app, and the top-level screens they move between. Everything joins at **Home**: first startup arrives there after onboarding, a returning user lands there directly (or resumes straight into an in-progress conversation), and a new conversation can be started only from there.

The guiding rule: technical setup (per-install) is strictly separate from new-user onboarding (per-user).

## The whole journey

```mermaid
flowchart TD
    OPEN(["App opens"]) --> HASKEY{"API key set?"}
    HASKEY -- "No — first startup" --> TECH["Technical config page"]
    TECH --> PRELOAD["Preload — warm fonts into cache"]
    PRELOAD -- "the initial route" --> HASUSER
    TECH -. "Restore a backup → reload" .-> OPEN
    HASKEY -- "Yes" --> HASUSER{"Current user?"}
    HASUSER -- "No" --> ONB
    HASUSER -- "Yes" --> RESUMEONB{"Onboarding resume step?"}
    RESUMEONB -- "Yes" --> ONB
    RESUMEONB -- "No" --> RESUME{"Active conversation?"}
    RESUME -- "Yes — resume" --> RENDER
    RESUME -- "No" --> HOME

    HOME["Home — previous conversations + config"] -- "Config → Users → New user" --> ONB
    HOME -- "Start new conversation" --> Q
    HOME -- "Continue a conversation" --> RENDER

    subgraph ONB["New-user onboarding"]
      direction TB
      LANG["Language — bare, comes first"] --> APPEARANCE["Appearance — theme · fonts · size"]
      APPEARANCE --> NAME["Username — promotes the new user"]
      NAME --> VIS["Visual representation"]
      VIS --> WELCOME["Welcome — empty seat + the idea in short"]
      WELCOME --> MEET["Meet Otis — seed the person read"]
    end
    ONB --> HOME

    subgraph TS["Conversation start — one file"]
      direction TB
      Q["6 intent buttons — none selected"]
      Q --> CLICK["User clicks one"]
      CLICK --> MEM["New conversation in memory<br/>intent set — not persisted"]
      MEM --> ACT["Prompt box revealed + focused"]
    end
    ACT --> TYPE["User types"]
    TYPE -. "first input" .-> CREATE[("Persist conversation")]
    TYPE -. "1s idle / pagehide" .-> SAVE[("Save unsent prompt")]
    TYPE --> SEND["Send — start the turn"]
    SEND --> RENDER

    subgraph CONV["Conversation — one file (owns the wait & reveal)"]
      direction TB
      RENDER["Show latest Otis reply + composer<br/>restore unsent prompt; follow a turn in flight"]
      RENDER -- "Send" --> WAIT["Waiting — Otis thinks<br/>opt-in thinking visual; ESC leaves"]
      WAIT -- "failure — nothing stored" --> RENDER
      WAIT --> READY[("Turn committed: ready_to_reveal<br/>ambient cue, never auto-shown")]
      READY -- "Show me" --> REVEAL[("Turn complete — reveal cached reply")]
      REVEAL --> RENDER
      RENDER -- "← flip back" --> HIST["View past reply — N / M"]
      HIST -- "flip forward →" --> RENDER
    end
    RENDER -- "Back to Home — the person's only exit from a conversation" --> HOME
    MEET -. "API key removed (HTTP 401)" .-> TECH
    CONV -. "API key removed (HTTP 401)" .-> TECH
```

## Pages and the router

`src/app_router.ts` holds the route union and `create_navigate`, which applies the current user's theme and font then renders one `render_*` function into the mount point. Routes: `technical_config`, `preload`, `onboarding` (with a step), `home`, `config_hub`, `users`, `appearance`, `reread_intro`, `backup_restore`, `conversation_start`, `conversation`.

## Fixed actions and inline controls

Every button is one of two kinds. **Fixed actions** are the app's own verbs: each owns one fixed viewport position and appears there on every page it applies to, never in the page flow. **Inline controls** are everything that only means something inside its page and sits in the flow: the option buttons, the conversation shelf, the visual shelf, the flip controls, Send, Test. Same place always wins over seemingly expected place, so the positions are viewport corners, not anchored to the reading column. The scrollbar gutter is always reserved (`scrollbar-gutter: stable` on the root, `app.css`), so neither the corners nor the centred reading column shift when a page starts to scroll; the one exception is a running thinking visual, which locks document scrolling and takes the whole viewport, gutter included. The appearance pages are the only wide layout: the two-column appearance layout spans the viewport, while the page heading above it keeps the reading column's width and position (`appearance_controls.css`).

The fixed actions and their positions (`src/ui/fixed_actions.ts`, mounted by the router before each page renders, so a page's own actions never outlive the page):

- top-left — **Home**, on every page except Home, onboarding, and preload, and on technical config only for a current user past onboarding: one with no saved onboarding resume step (`current_user_past_onboarding`, `src/ui/fixed_actions.ts`). A person inside onboarding therefore reaches Home only through the meeting's forward step, also while no API key is stored. From Conversation start and the Conversation it also clears the active-conversation pointer; the unsent prompt stays with its conversation.
- top-right — **Configuration**, on Home and on the configuration sub-pages (Users, Appearance, Technical configuration, re-read intro, Backup and restore), never on the configuration hub itself. On Technical configuration it follows the same condition as Home. On the Conversation the corner holds **Sort conversation** instead, appended by the page and shown while no turn is in flight and at least one complete turn carries a reply (Conversation, below).
- bottom-right — the **forward step**: the one action that moves the current page on, labelled per page (Continue, Take a seat, Create). A page places it through `place_forward_step`.
- bottom-centre — **Show me** with the waiting state line above it, on the Conversation while a turn is thinking or ready.
- bottom-left — **Wide** / **Narrow**, on Conversation start and the Conversation: the column-width toggle (Column width and prompt box size, below).

The router resets the viewport to the top on every navigation; the conversation page and meet-Otis do the same whenever their main content changes in place.

- **Home** — the landing once set up: the shelf of previous conversations; Configuration is reached through the header. The only place a conversation is started or continued. The shelf has two regions (`home.css`; the grouping is the pure `build_shelf_regions` in `src/conversation_history/shelf.ts`). The categories region comes first: one header button per conversation category, in category creation order, carrying a fold marker, the category name, and the count, followed by the category's conversations as sibling rows, oldest first, so a category reads as a timeline. The count shows only while the category is folded. Folding sets `hidden` on the category's rows; the fold state is remembered per user (`folded_category_ids` in session state), open by default. Below it the unsorted region: a plain heading "Unsorted" over the unsorted conversations newest first, never folded. Either region is absent when empty, and a category with no conversation in it is not shown. One row per conversation: the creation date and time in a first column, then the shelf title, cut with an ellipsis to the row's width and shown whole in the row's tooltip, with the summary beneath it. The shelf title is the title if the conversation is sorted, else the first line of the first prompt (`first_prompt_line_of`, derived from the turn that holds the prompt and capped at a generous ceiling), else the intent's question, else Untitled conversation. The whole shelf is one three-column grid — date, title, delete control — so the browser sizes the date column to the widest date and every title starts at the same x; the row button spans the date and title columns as a subgrid. The rows are quiet — no surface, no border, the hover surface alone marks a row. A delete control ("×") ends every row in a third column, a sibling of the row button; soft ink at rest, `--color-danger` on hover (a token in every palette, equal to the ink in the two pure themes). A native confirm names the shelf title and states that deletion cannot be undone; on confirmation `delete_conversation` runs and Home re-renders in place. Above the breakpoint the shelf and its heading span `--wide-column-width` while the page heading and the Start button keep the reading column (the `app-home` class the router sets on the mount point); this is the page's own layout, not the per-user column-width preference.
- **Config hub** — leads to Users (switch/create users; creating one triggers onboarding; each row ends in a "×" that deletes the user after a native confirm naming them, and deleting the current user goes Home on the first remaining user or into onboarding when none remains), Appearance (username, language, theme, visual representation, fonts, size), the Technical config page, Backup and restore (`platform/data_and_storage.md`), a link to re-read the intro, the Manual entry — the one entry that leaves the app: a link, not a button, opening the rendered `Otis_Manual.html` in a new tab (`platform/technology.md`, The manual document) and styled to match the other entries — and the Diagnostics log overlay.
- **Technical config** — per-install: the API key field (plain text, spellcheck off, sized to show a whole API key in the code font, focused on arrival), the check messages under it, and a test-connection check. The same page is used at first startup and after a confirmed-invalid API key was removed; in the second case it shows the removal notice under the empty field (`platform/model_providers.md`, API key and cost). After a successful test, a page that opened without a stored API key runs the preload and then enters at the initial route — onboarding on a fresh install, Home or the active conversation after a backup was restored into one, and the meeting or the conversation the person was in after a removal; a page that opened with an API key returns to the Config hub. While no current user exists the page also offers Restore a backup, so a fresh install can be restored before any API key is entered; a completed restore reloads the page. The page also carries a hidden `Model` section, shown once `Ctrl+Shift+L`, pressed on this page, has revealed it (`platform/model_providers.md`, Models).
- **Preload** — a transient first-startup screen that warms the bundled fonts, shown after the connection test and before onboarding.
- **Conversation start** and **Conversation** — below.

`src/initial_route.ts` decides the entry route on boot: no API key → technical config; no current user → onboarding at the language step; a resumable onboarding step saved (`visual_representation`, `welcome`, `meet_otis`) → resume it; an active-conversation pointer set → conversation; otherwise Home. `main.ts` clears the per-tab onboarding pointer on every boot, so an abandoned flow never resumes.

First startup is the only path that chains technical setup → preload → the initial route (onboarding, or the restored state) into Home; everything else is reached through the header's Configuration action on Home.

## Structure

One `render_*` function per step in its own file under `src/pages/`; the router swaps it into the mount point. The prompt box (the unsent prompt, Send, starting the turn) is shared, so it lives in its own module (`src/pages/prompt_box.ts`) that both Conversation start and Conversation compose. It carries its own size toggle (Column width and prompt box size, below). Its Send is disabled while the textarea holds nothing but whitespace and while `handle_send` runs (`send_button_disabled`, `src/ui/send_button_state.ts`, the rule meet-Otis's Send shares), and the submit shortcut skips a disabled Send (`handle_keydown`, `src/input_shortcuts.ts`). Ctrl+Enter outside a text field presses the page's send button, the prompt box's Send or meet-Otis's, both marked `data-send-shortcut`, while it is visible and enabled and no `<dialog>` is open (`send_from_anywhere`, `src/input_shortcuts.ts`); a focused text field keeps its own Ctrl+Enter.

## Conversation start

The six intent buttons are a radio group with nothing selected. The prompt box is hidden until a button is clicked — the textarea is never toggled `disabled` (re-enabling a disabled textarea can leave it non-editable in Chromium until a reflow), so the whole box is hidden and an always-enabled one revealed. Clicking a button creates a new conversation in memory (`begin_new_conversation_session`) with the intent set, and reveals and focuses the prompt box; clicking another button just switches the intent. The button click itself persists nothing. The first non-whitespace input persists the conversation and sets the active-conversation pointer, so a half-written new conversation is on the shelf and a reload opens it with its unsent prompt.

On Send, Conversation start starts the turn (`start_conversation_turn`) and hands off to the Conversation page, which finds the running turn in the registry and owns the wait.

## Turn lifecycle

```mermaid
stateDiagram-v2
    [*] --> typing: button clicked, field active
    typing --> unsent_prompt_saved: 1s idle / pagehide
    unsent_prompt_saved --> typing: keeps typing
    typing --> in_flight: Send
    unsent_prompt_saved --> in_flight: Send
    in_flight --> unsent_prompt_saved: failure / reload — nothing stored
    in_flight --> ready_to_reveal: reply — turn and staged writes committed, unsent prompt removed
    ready_to_reveal --> complete: user clicks "Show me"
    complete --> [*]
```

The unsent prompt belongs to its conversation and survives navigation, a reload, and a failed turn; only the commit of the turn that sent it removes it. A turn in flight is not stored: a failure shows transiently and leaves the text in the prompt box, and a reload in flight ends the turn, with nothing re-sent on load. A turn left in `ready_to_reveal` resumes straight to the Show-me gate. The mechanism is `platform/data_and_storage.md`, Unsent prompts and atomic turns.

## Conversation

The page shows one turn at a time: Otis's reply, rendered with markdown-it plus DOMPurify, with the prompt it answers above it. It owns the wait and the reveal (see thinking time). From the top, the page holds the heading, the title and category, the flip controls, and the conversation view with the prompt and the reply. Beside the heading, Otis is present in the person's chosen visual representation: one slot of fixed pixel size (`--otis-presence-size` in `theme_tokens.css`, `.otis-presence` in `conversation_page.css`) holding two scene images, `looking_into_the_distance` while a turn is thinking or ready and `turning_to_you` while a reply is shown — Otis looks away while it works and turns to the person when they choose to read. Both images are in the slot from the start, one visible at a time, so the state change swaps only the picture and moves nothing around it. The slot is the page's first child and floats right, so its top edge is the heading's top edge, the heading, the title and category, and the flip controls stay where they are on every page, and the conversation view and the waiting area clear below it. The slot is absent when the person chose no representation.

Between the heading and the flip controls, beside the presence, the conversation's title and category stand on two lines, the category line above the title line, each kept to one line and cut with an ellipsis (`src/pages/conversation_title_and_category.ts`): the category line shows the category's name, or "Unsorted" (`home.unsorted_heading`) for a conversation without a category and for a `category_id` that names no category of the user, the rule the shelf applies; the title line shows the stored `title` and is hidden while the conversation has none. Each line's tooltip names it, "Category" or "Title" (`sort_dialog.category_label`, `sort_dialog.title_label`), and carries its whole text beneath, since the ellipsis may cut it. An unsorted conversation therefore shows "Unsorted" alone, and the summary is never shown. The title and category belong to the conversation, not to the turn: they stay visible in every waiting state, flipping does not change them, and the page writes them on opening, after a reveal, and after the sort flow ends in a sort.

`← N / M →` controls flip through past complete turns. The flip controls keep their space while they do not apply, so the reply beneath them never moves.

On every page, the first page included, the prompt the reply answers stands above it: the turn's own `user_prompt`, verbatim and as plain text, never through the markdown renderer, since a prompt was never authored as markdown (`src/pages/turn_prompt.ts`, `turn_prompt.css`). The box opens collapsed on every page, and its expanded state is never remembered. Collapsed, the whole prompt runs as one line, cut with an ellipsis where text is hidden. A chevron at the box's top-right corner toggles it, with the prompt box's icons (`chevron_down.svg` while collapsed, `chevron_up.svg` while expanded) and no tooltip; it is always shown, also for a prompt that fits on one line, and only the chevron toggles the box, so selecting text in the prompt never does. Expanded, the person's line breaks return and the box grows with the prompt up to `--turn-prompt-expanded-max-height` (`theme_tokens.css`), scrolling beyond it.

Every page is written through one function, so the flip view and the reveal moment cannot drift apart. The one navigation the person takes out of a conversation is the **Home** fixed action, which clears the active-conversation pointer and leaves the conversation's unsent prompt in place. The page itself leaves for the Technical config page when no API key is stored once it has rendered a settled turn (`API_key_entry_needed`, `src/pages/API_key_entry.ts`): it deactivates a running thinking visual first and keeps the active-conversation pointer, so a successful test reopens the conversation with its unsent prompt. A page the person has left is detached from the document and never navigates. To start a different conversation, return to Home first.

### Focus

The page owns focus for its states (`apply_focus_target`, `src/pages/conversation_page.ts`). Each state names the element that holds focus on the latest page:

- ready, with no thinking visual running — Show me. It takes focus when it appears, also when the person moved focus elsewhere during the wait, so Enter reveals the reply.
- idle and failed — the prompt box's textarea, focused without scrolling (`focus_input_without_scrolling`), so reading starts at the top and typing goes into the box.
- thinking — none.

An older page names none. The target applies when a state begins (`render_waiting_area`), when the page opens idle, and when flipping forward reaches the latest page. Whenever a view change hides the element that holds focus — the prompt box at Send, the shelf when the reply is ready, Show me at the reveal, the prompt box on an older page — focus moves to the state's element, or is released with `blur()` when the state names none. Focus never stays on a hidden element.

Show me keeps focus against a click into nothing: a blur without a new focus target puts focus back on it, on the page and in the thinking-visual overlay alike. Moving focus to another control leaves it there. Leaving a thinking visual hands the element focused before it opened to the page (the overlay's `return_focus`): the page returns focus to it while it is shown and applies the state's element otherwise, so Escape after the reply is ready lands on the page's Show me.

### Sorting a conversation

The Sort conversation fixed action opens a modal dialog on the document (`src/conversation_history/sort_conversation_dialog.ts`, `sort_conversation_dialog.css`; the flow around it is `sort_conversation_flow.ts`): a title field, a summary field, a category select listing the existing categories in creation order plus "New category…" as the last entry, which reveals a name field. On a conversation without a category the dialog opens at once with a waiting line and the fields disabled, then fills in when the sort proposal lands. The proposal is one structured-output call on the auxiliary model (`sort_proposal.ts`, usage purpose `sort_proposal`): the instruction is `src/conversation_history/prompts/sort_proposal_instruction.md`, in the technical register, naming the interface language for the title, the summary, and a new category name; the context is the conversation history overview without this conversation, then this conversation's abbreviated transcript. A proposal that fails or is refused leaves the fields empty and editable with one quiet line saying so, so sorting works without the model. A proposal whose request removed the API key closes the dialog through the same teardown path, and the page then leaves for the Technical config page. A conversation that already has a category opens prefilled from its stored fields and makes no call; "Propose again" runs one in either case. Sorting requires a title and a category; the summary may be empty. A new name that matches an existing category by the matching rule selects that category instead of creating a duplicate. Escape and a backdrop click cancel through one teardown path; Enter in a text field submits. On "Sort conversation" the flow creates the category if it is new, calls `sort_conversation`, and closes the dialog. The dialog only reports its outcome; persistence stays with the flow.

## Column width and prompt box size

Two per-user sizing preferences, both fields on the user record and both off by default, apply on Conversation start and the Conversation only; every other page keeps the reading measure. Home's wide shelf and Appearance's wide layout are fixed page layouts, not preferences.

- **Column width** — the bottom-left fixed action, labelled with the width a click leads to (Wide while narrow, Narrow while wide). Wide sets a root attribute (`src/ui/column_width.ts`; the router applies the preference on every navigation, the button toggles it live) that `app.css` reads: the column grows to `--wide-column-width`, and the caps on paragraphs and the textarea lift with it, so the reply and the prompt box widen together. The page heading, the title and category, the flip controls, and Otis's presence are not the conversation, so they do not move: under the attribute the heading, the title and category, and the flip controls keep the reading column's width, centred on the same axis (`conversation_page.css`), and the presence float keeps the reading column's right edge through a matching right margin. The button renders both labels, the inactive one invisible, so it keeps its width when it flips.
- **Prompt box size** — a chevron at the box's bottom-right corner, below the textarea and apart from Send (`prompt_box.css`; the icons are `assets/icons/chevron_down.svg` and `chevron_up.svg`, inlined). Maximized, the box stays in the page flow and only grows tall, to `--prompt-box-maximized-height`; its width is always the column's, so it never meets the corner actions. Escape in the textarea minimizes, and focus returns to the textarea after every toggle. The state is remembered per user, so the box comes back the size the person left it, on both pages.

Both sizes are tokens in `theme_tokens.css`.
