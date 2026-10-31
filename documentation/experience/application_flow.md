# Application flow, pages, and navigation

How a person moves through the app, and the pages they move between. Home is where the paths meet. On the first startup, a person arrives at Home after onboarding. On a later start, a returning person lands at Home, unless a conversation is active: then the app resumes straight into it. A new conversation starts only from Home. The technical setup comes first and is separate from onboarding. Onboarding runs once per install, after the technical setup.

## The whole journey

```mermaid
flowchart TD
    OPEN(["App opens"]) --> RAISED{"Stored database version below the version of this build?"}
    RAISED -- "No" --> HASKEY{"API key stored?"}
    RAISED -- "Yes" --> UPDATE["Update notice — Now: download the Backup, then open the database at the version of this build"]
    UPDATE --> HASKEY
    HASKEY -- "No — first startup" --> HASLANGUAGE{"Per-install language stored?"}
    HASLANGUAGE -- "No" --> LANGUAGEPAGE["Language page"]
    LANGUAGEPAGE -- "English, Deutsch or Español — writes the per-install language" --> KEY["API key page"]
    HASLANGUAGE -- "Yes" --> KEY
    KEY --> PRELOAD["Preload"]
    TECH["Technical configuration"] --> PRELOAD
    PRELOAD -- "the initial route" --> PERSONAL
    QUESTION -- "I'm new here — writes the language preference from the per-install language" --> APPEARANCE
    QUESTION -- "I have a backup" --> RESTORE["Restore page"]
    RESTORE -- "Back" --> QUESTION
    RESTORE -. "completed restore → reload" .-> OPEN
    TECH -. "Restore a backup → reload" .-> OPEN
    HASKEY -- "Yes" --> PERSONAL{"Personal data stored?"}
    PERSONAL -- "No" --> QUESTION["Question page"]
    PERSONAL -- "Yes" --> DONE{"Onboarding complete?"}
    DONE -- "No — at the saved step, else Appearance" --> ONB
    DONE -- "Yes" --> RESUME{"Active conversation?"}
    RESUME -- "Yes — resume" --> CONV
    RESUME -- "No" --> HOME

    HOME["Home — the library of previous conversations"] -- "Start new conversation" --> START
    HOME -- "Continue a conversation" --> CONV

    subgraph ONB["Onboarding — once per install"]
      direction TB
      APPEARANCE["Appearance"] --> VIS["Visual representation"]
      VIS --> WELCOME["Welcome"]
      WELCOME --> MEET["Meet Otis — the person information is written for the first time"]
    end
    ONB -- "Continue — sets the completion flag" --> HOME

    START["Conversation start — an intent, then the first prompt"] -- "Send" --> CONV
    CONV["Conversation — the wait, the reveal, the reply"] -- "Library" --> HOME
    MEET -. "API key removed" .-> TECH
    CONV -. "API key removed" .-> TECH
```

## The pages and the router

Source folders: `src/`, `src/pages/`.

The router defines the route union and `create_navigate`. `create_navigate` applies the theme, the font and the document language, then renders one page into the mount point. The routes are `first_startup_language`, `API_key`, `technical_config`, `preload`, `first_startup_question`, `first_startup_restore`, `onboarding` with its step, `home`, `config_hub`, `appearance`, `language`, `what_otis_keeps`, `usage`, `reread_intro`, `backup_restore`, `conversation_start` and `conversation`. The router resets the viewport to the top on every navigation.

On boot, before the router starts, the version check, `pass_database_version_check` in `src/database_version_check.ts`, compares the version of the personal data database with `database_version` (`documentation/platform/data_and_storage.md`, The order of events at a version raise). The start continues at once when there is no database, when the stored version is the same, and when it is above `database_version`. A stored version below `database_version` shows the update notice in the mount point, in the interface language. The notice contains:

- a heading
- a line saying that this version of Otis changes how it stores what it keeps
- the release's own words
- a line saying that a backup comes first and goes to the browser as a download

The notice has one action, the forward step "Now", and no other: no Home, no Configuration, no cancel. Once pressed, "Now" is disabled. "Now" makes the Backup the way the Backup page does, then opens the database at the version of this build. After that, the start continues as on any other start. If the Backup fails, the start ends at the storage failure notice.

Once the version check lets the start continue, `determine_initial_route` decides the entry. It checks the conditions in this order, and the first one that holds decides:

1. No API key and no per-install language stored: the language page.
2. No API key stored: the API key page.
3. No personal data stored (`Terminology.md`, Personal data): the question page.
4. The onboarding completion flag not set: onboarding, at the saved resume step, or at the appearance step if none is saved.
5. An active conversation stored: that conversation.
6. Otherwise: Home.

The entry follows from the stored data. So a reload on the language page or the API key page lands on the same page again. A reload on the question page or the restore page lands on the question page again. The check for stored personal data is `is_any_personal_data_stored`. A failed check counts as personal data stored. With an API key stored, the router starts once the check has answered.

Each page is rendered by one `render_*` function in its own file. The pages:

- **Home** — the landing page once the app is set up. It shows the library of previous conversations under the heading "Library", the Start new conversation button and Configuration. Home is the only place where a person starts or continues a conversation. The library is described in the conversation history (`documentation/experience/conversation_history.md`, The library).
- **Configuration hub** — leads to Appearance (theme, visual representation, fonts, text size and, as an expert group, the cache clock's face), Language, Technical configuration, Backup and restore, What Otis keeps, Usage (an expert entry), the re-read of the welcome text, the Manual and the Diagnostics log. The Manual opens the rendered `Otis_Manual.html` in a new tab and is the one entry that leaves the app. The hub's last button is the Expert switch (`Terminology.md`, Expert mode). While expert is off, the button opens a dialog with one sentence and two buttons, and confirming turns expert on. While expert is on, the button turns it off. The dialog is the browser's own, unstyled on purpose: for that one question, the person is asked by the machine, not by Otis. Either way, the hub renders again, so the button's label follows the preference.
- **Language** — a configuration sub-page. It has the heading "Language" and the language control (`build_language_control`), with the button of the current interface language marked, and nothing else. Its fixed actions are Home and Configuration. A choice writes the language preference, `otis_dio_language`, and opens the page again. The router then applies the document language, so the heading and the fixed actions show in the chosen language at once.
- **What Otis keeps** — the read-only view of the notebook and the person information, read through the stores. The notebook's pages are shown as folds, one per title, closed on every render. The person information is shown as one fold. Opening it shows a warning, and the text appears on Show me. Nothing on the page writes.
- **Usage** — an expert page (`Terminology.md`, Expert mode). It describes in words what Otis has cost in this browser, from the usage records that every reply leaves and from the price table in `src/anthropic/usage_analysis.ts`. It shows the total, what the cache saved, the number of requests, and the conversations with their cost, the costliest first. The figures are an estimate from the current prices, as the page says. The page only reads. It writes nothing.
- **Technical configuration** — per install. It has the API key field and its connection test. After a confirmed-invalid API key was removed, the page shows the removal notice under the empty field. After a successful test, a page opened without a stored API key runs the preload and enters at the initial route, and a page opened with one returns to the Configuration hub. While no personal data is stored (`Terminology.md`, Personal data), the page also offers Restore a backup, and a completed restore reloads the page. The check for stored personal data is `is_any_personal_data_stored`, which looks for emptiness only. The page appears once the check has answered, and a failed check shows it without the offer. The caching setting and the Model section, which holds the default conversation settings (`Terminology.md`, Conversation settings), are expert elements on this page. The page's last line shows the Otis version, `otis_client_version_VQXZKJ` in `src/otis_version/otis_client_version.ts`, the one place the version is written.
- **Language page** — a first-startup page, and the first page of a fresh browser: the entry while no API key and no per-install language are stored. It has the language control (`build_language_control`), with one button per interface language, each labelled in its own language, and nothing else: no heading, no fixed actions. A choice writes the per-install language, `otis_dio_first_startup_language`, and opens the API key page. A stored per-install language that matches no locale counts as not stored.
- **API key page** — the entry while no API key is stored and a per-install language is stored. On a fresh browser, it is the page after the language page. It has the heading "Your API key" and the API key field with its connection test, and nothing else: no Model section, no Restore a backup, no fixed actions. The field and the test are shared with the technical configuration: both pages compose one control (`create_API_key_field`). A start after a confirmed-invalid API key was removed also enters here. If no per-install language is stored, the language page comes first. The page shows the removal notice under the empty field. After a successful test, the page runs the preload and enters at the initial route, which `determine_initial_route` decides before the preload starts. With the API key stored, the initial route is the question page only while no personal data is stored (`Terminology.md`, Personal data). So a browser that lost only its API key never sees the question page or the restore page.
- **Preload** — a transient first-startup screen, shown after the connection test. It warms the bundled fonts and decodes the mugshots of the visual representations before the initial route is entered.
- **Question page** — the entry while an API key is stored and no personal data is stored: after the API key page, and on every later start until something is stored. It has two inline buttons, "I'm new here" and "I have a backup", and nothing else: no heading, no forward step, no fixed actions. "I'm new here" writes the language preference, `otis_dio_language`, from the per-install language (English while none is stored) and enters onboarding at the appearance step. "I have a backup" opens the restore page.
- **Restore page** — the heading "Restore a backup", the restore control, and beneath it one inline button, "Back", to the question page. The restore control is the one that the technical configuration and Backup and restore also compose (`build_restore_backup_control`). The page has no fixed actions. A completed restore reloads the page, and with the API key stored, the reload enters at the initial route.
- **Conversation start** and **Conversation** — their own chapters below.

## Fixed actions and inline controls

Source folder: `src/ui/`.

Every button is one of two kinds. A fixed action is one of the app's own verbs: it owns one fixed viewport position and appears there on every page it applies to, never in the page flow. An inline control has meaning only inside its page and sits in the flow: the option buttons, the library, the visual shelf, Send, Test. The positions are at the viewport's corners and bottom centre, not anchored to the reading column, so the same action is always in the same place. The scrollbar gutter is always reserved, so neither the fixed actions nor the centred reading column shift when a page starts to scroll. A running thinking visual locks the document's scrolling and takes the whole viewport, gutter included.

The router mounts the fixed actions before each page renders, so a page's own actions never outlive the page. Their positions:

- top-left — **Home**. It appears on every page except Home, onboarding, preload and the four pages of the first startup (the language page, the API key page, the question page and the restore page). On the technical configuration, it appears only while the onboarding completion flag is set. So a person inside onboarding reaches Home only through the forward step of Meet Otis. From Conversation start and the Conversation, it also clears the active conversation's id. The unsent prompt stays with its conversation. On the Conversation, the **page selector** sits below it, at the same width (Conversation).
- top-right — **Configuration**. It appears on Home and on the configuration sub-pages, never on the hub itself, and on the technical configuration under the same condition as Home.
- bottom-right — the **forward step**: the one action that moves the current page on. Its label depends on the page (Continue, Take a seat), and `place_forward_step` places it. The update notice places its own, "Now", before the router starts, and removes it once the Backup and the opening of the database that "Now" starts are done or have failed.
- bottom-centre — the state line, on the Conversation while a turn is thinking or ready. Once the reply is ready, **Show me** appears beneath it.
- bottom-left — **Wide** / **Narrow**, the column-width toggle, on Conversation start and the Conversation. On the Conversation, **Shelve** sits above it: the book glyph, tilted and filled while the conversation has no shelf yet, upright once it has one. The Conversation page adds it and shows it while no turn is in flight, no reply waits behind Show me, and at least one complete turn exists. Both keep the corner's left edge.

The column clears the fixed actions in the left corners at every width. Its left margin, `--conversation-left-margin`, is a floor: while the window has room, the column is centred and the margin is centring's share of that room; when it has not, the margin stays at the floor and the column gives up width instead, so no line ever runs under a button. A page that widens, Home, Appearance and the conversation pages under the Wide preference, keeps the floor alone. On a phone, a coarse pointer without hover on a viewport narrower than 60rem, the Wide / Narrow action is hidden: the column fills what the floor leaves there, so the preference changes nothing visible.

Home's shelf, the two-column Appearance layout and the conversation pages under the Wide preference are wider than the reading column. Home and Appearance are fixed page layouts. The conversation pages follow the preference (Column width and prompt box size).

## The prompt box

Source folder: `src/pages/`.

The prompt box holds the unsent prompt and Send, and starts the turn. Conversation start and the Conversation compose the same module. The box carries its own size toggle (Column width and prompt box size). Beside Send, in this order:

- **Cache switch** — an expert element (`Terminology.md`, Expert mode): a button titled "Cache TTL". It shows the cache TTL that the next send uses, "5m" or "1h". This is the same setting that the technical configuration holds, for the whole app. A click sets the other TTL, and switches caching on if an older state has it off. The button keeps one width for both labels.
- **Cache clock** (`Terminology.md`, Cache clock) — after a hairline divider. It shows the TTL left since the conversation's last send, drawn by the face chosen on Appearance: an hourglass, a ring or the minutes as text ("remaining: 59m"). It counts against the TTL that the last send was made with, which the turn stores. It refreshes every ten seconds, restarts on a send or a keep-warm, and is absent while there is nothing to count. The cache switch sets the TTL of the next send and leaves the clock alone.
- **Keep-warm switch** (`Terminology.md`, Cache keep-warm) — labelled "keep-warm". It switches this conversation's keep-warm on and off. It is off by default, off again after a reload, and off once the cap runs out or a keep-warm is refused. It is absent whenever the clock is absent. Beside it, the keep-warm sign, "⚠️", shows while the keep-warm runs, says so in its tooltip, and follows the switch at once.
- **Model control** (`Terminology.md`, Conversation settings) — an expert element, titled "Claude model name.", at the end of the row. While the conversation has no turns, it is a dropdown of the selectable models, pre-set to the default's model, and a choice writes the conversation's settings. From the first turn on, it is a label in the same place, with the same width. A model is shown by its `display_name` from the catalog, with a leading "Claude " removed, "Fable 5.1"; the catalog is fetched once per page session, the first time a control needs it, and the model id stands in until it lands. While expert is on, the row reserves the space of the clock, the switch and the sign even while they are hidden, so the control never moves.

Send is disabled while the textarea holds only whitespace and while a send runs (`send_button_disabled`, the rule that the Send of Meet Otis shares). The submit shortcut skips a disabled Send. Ctrl+Enter outside a text field presses the page's send button: the one in the prompt box or the one on Meet Otis, both marked `data-send-shortcut`. It does so while that button is visible and enabled and no dialog is open. A focused text field keeps its own Ctrl+Enter.

## Conversation start

Source folder: `src/pages/`.

No intent button is selected at first, and the prompt box is hidden until one is clicked. Clicking a button creates a new conversation in memory with that intent, then reveals and focuses the prompt box. The click itself persists nothing. Clicking another button switches the intent. The first non-whitespace input persists the conversation and sets the active conversation's id. So a half-written new conversation is in the library, and a reload opens it with its unsent prompt. From then on, a switch of intent updates the stored conversation. On Send, the page starts the turn and hands over to the Conversation page. The Conversation page finds the running turn in the registry and takes over the wait.

The box is hidden and revealed as a whole. Its textarea is never toggled `disabled`, because re-enabling a disabled textarea can leave it non-editable in Chromium until a reflow.

## Turn lifecycle

Source folders: `src/pages/`, `src/storage/`.

```mermaid
stateDiagram-v2
    [*] --> typing: button clicked, field active
    typing --> unsent_prompt_saved: 1s idle / pagehide
    unsent_prompt_saved --> typing: keeps typing
    typing --> in_flight: Send
    unsent_prompt_saved --> in_flight: Send
    in_flight --> unsent_prompt_saved: failure / reload — the turn is not stored
    in_flight --> ready_to_reveal: reply — turn and staged writes committed, unsent prompt removed
    ready_to_reveal --> complete: the person clicks "Show me"
    complete --> [*]
```

The unsent prompt belongs to its conversation. A saved one is there again after navigation, after a reload and after a failed turn. The commit of the turn that sent it removes it. A turn in flight is not stored. A failure shows transiently and leaves the text in the prompt box. A reload while a turn is in flight ends the turn, and nothing is re-sent on load. A turn left in `ready_to_reveal` resumes at the Show-me gate.

## Conversation

Source folder: `src/pages/`.

The Conversation page shows one turn at a time: Otis's reply, rendered through the markdown pipeline, with the prompt it answers above it. It handles the wait and the reveal (`documentation/experience/thinking_time.md`). From the top, the page has the heading, the title and category, and the conversation view with the prompt and the reply.

Otis's presence sits beside the heading. It is the chosen visual representation, shown in one of its two conversation scenes. The scene is `turning_to_you` from the start and whenever a reply is shown, and `looking_into_the_distance` while a turn is thinking or ready. Both images are in the slot from the start, with one visible at a time, so a state change swaps the picture and moves nothing around it. The slot's top edge is the heading's top edge, and the conversation view begins below it. The presence is absent when the person chose no representation.

Between the heading and the conversation view, the conversation's title and category are shown on two lines, the category above the title. Each is kept to a single line and cut with an ellipsis. The category line shows the category's name. It shows "No shelf yet" for a conversation without a category and for a `category_id` that matches no stored category, the same rule the library applies. The title line shows the stored title, and is hidden while the conversation has none. Each line's tooltip says which line it is, "Shelf" or "Title", and carries the whole text. The title and category belong to the conversation, not to the turn. They stay through every waiting state, and paging does not change them. The Conversation page writes them on opening, after a reveal, and after the conversation was shelved.

The page selector (`src/ui/page_selector.ts`), a fixed action in the bottom-right corner, pages through the complete turns, one page per turn: previous, a dropdown of the page numbers, next. The Conversation page adds it and shows it while the conversation has more than one complete turn and no turn is thinking or ready.

On every page, the prompt that the reply answers is shown above it: the turn's own `user_prompt`, verbatim and as plain text, because a prompt is never authored as markdown. The box around the prompt opens collapsed on every page. Collapsed, the whole prompt runs on one line, cut with an ellipsis where text is hidden. A chevron at the box's top-right corner toggles it. The chevron is always shown, also for a prompt that fits on one line. Only the chevron toggles the box, so selecting text in the prompt leaves it as it is. Expanded, the person's line breaks return, and the box grows with the prompt up to a fixed height and scrolls beyond it.

One function writes every page, so a page selected and the reveal moment cannot drift apart. Home is the way out of a conversation: its fixed action clears the active conversation's id and leaves the unsent prompt in place. When no API key is stored, the Conversation page itself leaves for the technical configuration once it has rendered a settled turn (`API_key_entry_needed`). It first deactivates a running thinking visual, and it keeps the active conversation's id, so a successful test reopens the conversation with its unsent prompt. A Conversation page that the person has left is detached from the document, and a reply that arrives after the person left changes nothing. Shelve opens the taxonomy dialog, described in the conversation history (`documentation/experience/conversation_history.md`).

### Focus

The Conversation page manages focus for its states (`apply_focus_target`). On the latest page, each state has one element that holds focus:

- ready, with no thinking visual running — Show me. It takes focus when it appears, even when the person moved focus elsewhere during the wait, so Enter reveals the reply.
- idle and failed — the prompt box's textarea, focused without scrolling (`focus_input_without_scrolling`), so reading starts at the top and typing goes into the box.
- thinking — none.

An older page has no such element. The state's element takes focus when a state begins (`render_waiting_area`), when the Conversation page opens idle, and when the page selector reaches the latest page. Whenever a view change hides the element that holds focus, focus moves to the state's element, or is released with `blur()` when the state has none. This covers the prompt box at Send, the shelf when the reply is ready, Show me at the reveal, and the prompt box on an older page. Focus never stays on a hidden element.

Show me keeps focus when the person clicks on nothing focusable: a blur without a new focus target puts focus back on it, on the page and in the thinking-visual overlay alike. Moving focus to another control leaves it there. When a thinking visual closes, the overlay hands the element that was focused before the visual opened back to the page (the overlay's `return_focus`). The page returns focus to that element while it is shown, and applies the state's element otherwise. So Escape after the reply is ready lands on the page's Show me.

## Column width and prompt box size

Source folders: `src/ui/`, `src/pages/`.

Two sizing preferences, `otis_dio_wide_column` and `otis_dio_prompt_box_maximized`, are both off by default. They apply on Conversation start and the Conversation only. Every other page keeps the reading measure. Home's wide shelf and Appearance's wide layout are fixed page layouts, not preferences.

- **Column width** — the bottom-left fixed action, labelled with the width that a click leads to (Wide while the column is narrow, Narrow while it is wide). Wide sets a root attribute. The router applies the attribute on every navigation, and the button toggles it live. Under the attribute, the column fills the window and the caps on paragraphs and the textarea lift with it, so the reply and the prompt box widen together. On a wide window, the column keeps a set distance from both edges: on the left the room the fixed actions take, so the text never slides under them, and less on the right, where no fixed action sits. So the column is not centred in the window. A narrow window keeps its room at the top and the bottom instead. The page heading, the title and category and Otis's presence are not the conversation, so they keep the reading column's width, centred on the same axis. The button renders both labels, with the inactive one invisible, so it keeps its width when it flips.
- **Prompt box size** — a chevron at the box's bottom-right corner, below the textarea and apart from Send. Maximized, the box stays in the page flow and only grows taller. Its width is always the column's, so it never meets the corner actions. Escape in the textarea minimizes the box, and focus returns to the textarea after every toggle. The state is remembered, so the box comes back at the size the person left it, on both pages.

Both sizes are tokens of the theme.
