# Application flow, pages, and navigation

How a person moves through the app, and the pages they move between. Everything joins at Home: first startup arrives there after onboarding, a returning person lands there, or resumes straight into an active conversation, and a new conversation starts only from there. The technical setup comes first and is separate from onboarding, which runs once per install after it.

## The whole journey

```mermaid
flowchart TD
    OPEN(["App opens"]) --> RAISED{"Stored database version below the version of this build?"}
    RAISED -- "No" --> HASKEY{"API key stored?"}
    RAISED -- "Yes" --> UPDATE["Update notice — Now: the Backup as a download, then the open at the version of this build"]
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

    HOME["Home — the shelf of previous conversations"] -- "Start new conversation" --> START
    HOME -- "Continue a conversation" --> CONV

    subgraph ONB["Onboarding — once per install"]
      direction TB
      APPEARANCE["Appearance"] --> VIS["Visual representation"]
      VIS --> WELCOME["Welcome"]
      WELCOME --> MEET["Meet Otis — the person information is written for the first time"]
    end
    ONB -- "Continue — sets the completion flag" --> HOME

    START["Conversation start — an intent, then the first prompt"] -- "Send" --> CONV
    CONV["Conversation — the wait, the reveal, the reply"] -- "Home" --> HOME
    MEET -. "API key removed" .-> TECH
    CONV -. "API key removed" .-> TECH
```

## The pages and the router

Source folders: `src/`, `src/pages/`.

The router holds the route union and `create_navigate`, which applies the theme, the font and the document language, then renders one page into the mount point. The routes are `first_startup_language`, `API_key`, `technical_config`, `preload`, `first_startup_question`, `first_startup_restore`, `onboarding` with its step, `home`, `config_hub`, `appearance`, `language`, `what_otis_keeps`, `usage`, `reread_intro`, `backup_restore`, `conversation_start` and `conversation`. The router resets the viewport to the top on every navigation.

On boot, before the router starts, the version check, `pass_database_version_check` in `src/database_version_check.ts`, compares the version of the personal data database with `database_version` (`documentation/platform/data_and_storage.md`, The order of events at a version raise). No database, the same version, and a version above it let the start go on at once. A version below it shows the update notice in the mount point, in the interface language: a heading, a line saying that this version of Otis changes how it stores what it keeps, the release's own words, and a line saying that a backup comes first and goes to the browser as a download. The notice holds one action, the forward step "Now", and no other: no Home, no Configuration, no cancel. "Now" is disabled once pressed. "Now" makes the Backup the Backup page makes and then opens the database at the version of this build, and the start goes on as any start does. A Backup that fails ends the start at the storage failure notice.

Once the version check lets the start go on, `determine_initial_route` decides the entry: no API key and no per-install language stored, the language page; no API key stored, the API key page, so a reload on the language page or the API key page lands on the same page again; no personal data stored (`Terminology.md`, Personal data), the question page, so a reload on the question page or the restore page lands on the question page again; the onboarding completion flag not set, onboarding at the saved resume step or at the appearance step; an active conversation stored, that conversation; otherwise Home. The check is `is_any_personal_data_stored`; a failed check counts as personal data stored. With an API key stored, the router starts once the check has answered.

Every page is one `render_*` function in its own file. The pages:

- **Home** — the landing once the app is set up: the shelf of previous conversations, the Start new conversation button, and Configuration. Home is the only place a conversation is started or continued. The shelf is described with the conversation history.
- **Configuration hub** — leads to Appearance (theme, visual representation, fonts, text size, and, as an expert group, the cache clock's face), Language, Technical configuration, Backup and restore, What Otis keeps, Usage (an expert entry), the re-read of the welcome text, the Manual, which opens the rendered `Otis_Manual.html` in a new tab and is the one entry that leaves the app, and the Diagnostics log. Its last button is the Expert switch (`Terminology.md`, Expert): while expert is off, the button opens a dialog with one sentence and two buttons, and confirming turns expert on; while it is on, the button turns it off. The dialog is the browser's own, unstyled on purpose: for that one question the person is asked by the machine, not by Otis. Either way the hub renders again, so the button's label follows the preference.
- **Language** — a configuration sub-page: the heading "Language" and the language control (`build_language_control`), with the button of the interface language marked, and nothing else; its fixed actions are Home and Configuration. A choice writes the language preference, `otis_dio_language`, and opens the page again, so the router applies the document language and the heading and the fixed actions show in the chosen language at once.
- **What Otis keeps** — the read-only view of the notebook and the person information, read through the stores: the notebook's pages as folds, one per title, closed on every render; the person information as one fold that opens on a warning and shows the text on Show me. Nothing on the page writes.
- **Usage** — an expert page (`Terminology.md`, Expert): what Otis has cost in this browser, in words, from the usage records every reply leaves and the price table in `src/anthropic/usage_analysis.ts`: the total, what the cache saved, the number of requests, and the conversations with their cost, the costly first. An estimate from the current prices, as the page says. The page reads and writes nothing.
- **Technical configuration** — per install: the API key field and its connection test. The page shows the removal notice under the empty field after a confirmed-invalid API key was removed. After a successful test, a page opened without a stored API key runs the preload and enters at the initial route; a page opened with one returns to the Configuration hub. While no personal data is stored (`Terminology.md`, Personal data), the page also offers Restore a backup; a completed restore reloads the page. The check is `is_any_personal_data_stored`, which looks for emptiness only; the page appears once the check has answered, and a failed check shows it without the offer. A hidden Model section opens with `Ctrl+Shift+L` on this page. The page's last line names the Otis version, `otis_client_version_VQXZKJ` in `src/otis_version/otis_client_version.ts`, the one place the version is written.
- **Language page** — the entry while no API key and no per-install language are stored, so the first page of a fresh browser: the language control, one button per interface language, each labelled in its own language (`build_language_control`), and nothing else: no heading, no fixed actions. A choice writes the per-install language, `otis_dio_first_startup_language`, and opens the API key page. A stored per-install language that names no locale counts as none.
- **API key page** — the entry while no API key is stored and a per-install language is stored, so on a fresh browser the page after the language page: the heading "Your API key" and the technical configuration's API key field and connection test, one control both pages compose (`create_API_key_field`), and nothing else: no Model section, no Restore a backup, no fixed actions. A start after a confirmed-invalid API key was removed enters here as well, after the language page while no per-install language is stored, and the page shows the removal notice under the empty field. After a successful test, the page runs the preload and enters at the initial route, which `determine_initial_route` decides before the preload starts. With the API key stored, that is the question page only while no personal data is stored (`Terminology.md`, Personal data), so a browser that lost only its API key never sees the question page or the restore page.
- **Preload** — a transient first-startup screen, shown after the connection test, that warms the bundled fonts and decodes the visual representations' mugshots before the initial route is entered.
- **Question page** — the entry while an API key is stored and no personal data is stored, after the API key page and on every later start until something is stored: two inline buttons, "I'm new here" and "I have a backup", and nothing else: no heading, no forward step, no fixed actions. "I'm new here" writes the language preference, `otis_dio_language`, from the per-install language, or English while none is stored, and enters onboarding at the appearance step; "I have a backup" opens the restore page.
- **Restore page** — the heading "Restore a backup", the restore control the technical configuration and Backup and restore compose (`build_restore_backup_control`), and beneath it one inline button, "Back", to the question page; no fixed actions. A completed restore reloads the page, and with the API key stored the reload enters at the initial route.
- **Conversation start** and **Conversation** — their own chapters below.

## Fixed actions and inline controls

Source folder: `src/ui/`.

Every button is one of two kinds. A fixed action is one of the app's own verbs: it owns one fixed viewport position and appears there on every page it applies to, never in the page flow. An inline control means something only inside its page and sits in the flow: the option buttons, the shelf, the visual shelf, the flip controls, Send, Test. The positions are viewport corners, not anchored to the reading column, so the same action is always in the same place. The scrollbar gutter is always reserved, so neither the corners nor the centred reading column shift when a page starts to scroll; a running thinking visual locks the document's scrolling and takes the whole viewport, gutter included.

The router mounts the fixed actions before each page renders, so a page's own actions never outlive the page. Their positions:

- top-left — **Home**, on every page except Home, onboarding, preload, the four pages of the first startup (the language page, the API key page, the question page and the restore page), and on the technical configuration only while the onboarding completion flag is set, so a person inside onboarding reaches Home only through the meeting's forward step. From Conversation start and the Conversation it also clears the active conversation's id; the unsent prompt stays with its conversation.
- top-right — **Configuration**, on Home and on the configuration sub-pages, never on the hub itself; on the technical configuration under the same condition as Home. On the Conversation the corner holds **Sort conversation** instead, appended by the page and shown while no turn is in flight, no reply waits behind Show me, and at least one complete turn exists.
- bottom-right — the **forward step**: the one action that moves the current page on, labelled per page (Continue, Take a seat), placed through `place_forward_step`. The update notice places its own, "Now", before the router starts, and removes it once the Backup and the open it starts are done or have failed.
- bottom-centre — the state line, and **Show me** beneath it once the reply is ready, on the Conversation while a turn is thinking or ready.
- bottom-left — **Wide** / **Narrow**, on Conversation start and the Conversation: the column-width toggle.

Three pages are wider than the reading column: Home's shelf, the two-column Appearance layout, and the conversation pages under the Wide preference. Home and Appearance are fixed page layouts; the conversation pages follow the preference (Column width and prompt box size).

## The prompt box

Source folder: `src/pages/`.

The prompt box holds the unsent prompt and Send, and starts the turn; Conversation start and the Conversation compose the same module. It carries its own size toggle, and the cache switch, an expert element (`Terminology.md`, Expert): a button beside Send, titled "Cache TTL", that shows the cache TTL the next send uses, "5m" or "1h", the same setting the technical configuration holds, for the whole app. A click sets the other TTL, and switches caching on should an older state have it off. The button keeps one width for both labels. Behind it, past a hairline, stands the cache clock (`Terminology.md`, Cache clock), the TTL left since the conversation's last send, drawn by the face chosen on Appearance, an hourglass, a ring or the minutes as text ("remaining: 59m"), counting against the TTL that send was made with, which the turn stores, refreshed every ten seconds and restarted by a send or a keep-warm, and absent while there is nothing to count. The switch sets the next send's TTL and moves the clock not at all. After the clock stands the keep-warm switch, "keep-warm" (`Terminology.md`, Cache keep-warm): it switches the keep-warm of this conversation on and off, per conversation, off by default and off again after a reload, within the keep-warm's cap; the conversation is switched off when the cap runs out or a keep-warm is refused, and the switch is absent with the clock. Beside it, the keep-warm sign, "⚠️", shows while the keep-warm runs, with its tooltip saying so; it follows the switch at once. Send is disabled while the textarea holds only whitespace and while a send runs (`send_button_disabled`, the rule meet-Otis's Send shares), and the submit shortcut skips a disabled Send. Ctrl+Enter outside a text field presses the page's send button, the prompt box's or meet-Otis's, both marked `data-send-shortcut`, while it is visible and enabled and no dialog is open; a focused text field keeps its own Ctrl+Enter.

## Conversation start

Source folder: `src/pages/`.

The intent buttons stand with none selected, and the prompt box is hidden until one is clicked. Clicking a button creates a new conversation in memory with the intent set, then reveals and focuses the prompt box; the click itself persists nothing. Clicking another button switches the intent. The first non-whitespace input persists the conversation and sets the active conversation's id, so a half-written new conversation is on the shelf and a reload opens it with its unsent prompt; from then on a switch of intent updates the stored conversation. On Send the page starts the turn and hands over to the Conversation page, which finds the running turn in the registry and owns the wait.

The box is hidden and revealed whole; its textarea is never toggled `disabled`, because re-enabling a disabled textarea can leave it non-editable in Chromium until a reflow.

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

The unsent prompt belongs to its conversation: a saved one is there again after navigation, after a reload and after a failed turn, and the commit of the turn that sent it removes it. A turn in flight is not stored: a failure shows transiently and leaves the text in the prompt box, and a reload in flight ends the turn, with nothing re-sent on load. A turn left in `ready_to_reveal` resumes straight to the Show-me gate.

## Conversation

Source folder: `src/pages/`.

The page shows one turn at a time: Otis's reply, rendered through the markdown pipeline, with the prompt it answers above it. It owns the wait and the reveal (`experience/thinking_time.md`). From the top, the page holds the heading, the title and category, the flip controls, and the conversation view with the prompt and the reply.

Beside the heading stands Otis's presence: the chosen visual representation, shown in one of its two conversation scenes, `turning_to_you` from the start and whenever a reply is shown, `looking_into_the_distance` while a turn is thinking or ready. Both images are in the slot from the start, one visible at a time, so a state change swaps the picture and moves nothing around it; the slot's top edge is the heading's top edge, and the conversation view clears below it. The presence is absent when the person chose no representation.

Between the heading and the flip controls, the conversation's title and category stand on two lines, the category above the title, each kept to one line and cut with an ellipsis. The category line shows the category's name, or "Unsorted" for a conversation without a category and for a `category_id` that names no stored category, the rule the shelf applies; the title line shows the stored title and is hidden while the conversation has none. Each line's tooltip names it, "Category" or "Title", and carries the whole text. The title and category belong to the conversation, not to the turn: they stay through every waiting state, flipping does not change them, and the page writes them on opening, after a reveal, and after it was taxonomized.

`← N / M →` flips through past complete turns; the controls keep their space while they do not apply, so the reply beneath them stays in place.

On every page, the prompt the reply answers stands above it: the turn's own `user_prompt`, verbatim and as plain text, since a prompt was never authored as markdown. The box opens collapsed on every page. Collapsed, the whole prompt runs as one line, cut with an ellipsis where text is hidden. A chevron at the box's top-right corner toggles it; it is always shown, also for a prompt that fits on one line, and only the chevron toggles the box, so selecting text in the prompt leaves it as it is. Expanded, the person's line breaks return and the box grows with the prompt up to a fixed height, scrolling beyond it.

Every page is written through one function, so the flip view and the reveal moment cannot drift apart. Home is the way out of a conversation: the fixed action clears the active conversation's id and leaves the unsent prompt in place. The page itself leaves for the technical configuration when no API key is stored once it has rendered a settled turn (`API_key_entry_needed`): it deactivates a running thinking visual first and keeps the active conversation's id, so a successful test reopens the conversation with its unsent prompt. A page the person has left is detached from the document, and a reply that arrives after they left changes nothing. Sort conversation opens the taxonomy dialog, described with the conversation history.

### Focus

The page owns focus for its states (`apply_focus_target`). Each state names the element that holds focus on the latest page:

- ready, with no thinking visual running — Show me. It takes focus when it appears, also when the person moved focus elsewhere during the wait, so Enter reveals the reply.
- idle and failed — the prompt box's textarea, focused without scrolling (`focus_input_without_scrolling`), so reading starts at the top and typing goes into the box.
- thinking — none.

An older page names none. The target applies when a state begins (`render_waiting_area`), when the page opens idle, and when flipping forward reaches the latest page. Whenever a view change hides the element that holds focus — the prompt box at Send, the shelf when the reply is ready, Show me at the reveal, the prompt box on an older page — focus moves to the state's element, or is released with `blur()` when the state names none. Focus never stays on a hidden element.

Show me keeps focus against a click into nothing: a blur without a new focus target puts focus back on it, on the page and in the thinking-visual overlay alike. Moving focus to another control leaves it there. Leaving a thinking visual hands the element focused before it opened to the page (the overlay's `return_focus`): the page returns focus to it while it is shown and applies the state's element otherwise, so Escape after the reply is ready lands on the page's Show me.

## Column width and prompt box size

Source folders: `src/ui/`, `src/pages/`.

Two sizing preferences, `otis_dio_wide_column` and `otis_dio_prompt_box_maximized`, both off by default, apply on Conversation start and the Conversation only; every other page keeps the reading measure. Home's wide shelf and Appearance's wide layout are fixed page layouts, not preferences.

- **Column width** — the bottom-left fixed action, labelled with the width a click leads to (Wide while narrow, Narrow while wide). Wide sets a root attribute, applied by the router on every navigation and toggled live by the button, under which the column grows to the wide width and the caps on paragraphs and the textarea lift with it, so the reply and the prompt box widen together. The page heading, the title and category, the flip controls and Otis's presence are not the conversation, so they keep the reading column's width, centred on the same axis. The button renders both labels, the inactive one invisible, so it keeps its width when it flips.
- **Prompt box size** — a chevron at the box's bottom-right corner, below the textarea and apart from Send. Maximized, the box stays in the page flow and only grows tall; its width is always the column's, so it never meets the corner actions. Escape in the textarea minimizes, and focus returns to the textarea after every toggle. The state is remembered, so the box comes back the size the person left it, on both pages.

Both sizes are tokens of the theme.
