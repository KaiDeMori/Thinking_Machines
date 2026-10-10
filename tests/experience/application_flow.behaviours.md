# documentation/experience/application_flow.md

The behaviours below are the ones `documentation/experience/application_flow.md` states, in its words.

## Shorthands

- A fixed action is one of the app's own verbs: it owns one fixed viewport position and appears there on every page it applies to, never in the page flow.
- An inline control means something only inside its page and sits in the flow: the option buttons, the shelf, the visual shelf, the flip controls, Send, Test.
- forward step — the one action that moves the current page on, labelled per page (Continue, Take a seat), placed through `place_forward_step`.
- Home — the landing once the app is set up: the shelf of previous conversations, the Start new conversation button, and Configuration.
- Configuration hub — leads to Appearance (language, theme, visual representation, fonts, text size), Technical configuration, Backup and restore, the re-read of the welcome text, the Manual, which opens the rendered `Otis_Manual.html` in a new tab and is the one entry that leaves the app, and the Diagnostics log.
- Technical configuration — per install: the API key field and its connection test.
- Preload — a transient first-startup screen, shown after the connection test, that warms the bundled fonts and decodes the visual representations' mugshots before the initial route is entered.
- Beside the heading stands Otis's presence: the chosen visual representation, shown in one of its two conversation scenes, `turning_to_you` from the start and whenever a reply is shown, `looking_into_the_distance` while a turn is thinking or ready.
- Column width — the bottom-left fixed action, labelled with the width a click leads to (Wide while narrow, Narrow while wide).
- Prompt box size — a chevron at the box's bottom-right corner, below the textarea and apart from Send.

## Application flow, pages, and navigation

- First startup arrives at Home after onboarding.
- The technical setup is separate from onboarding.
- Onboarding runs once per install, after the technical setup.

## The whole journey

- When a backup is restored from the Technical configuration, the app reloads and opens again.
- From Home, Start new conversation leads to the Conversation start.
- From Home, Continue a conversation leads to the Conversation.
- Onboarding runs through the steps Language, Appearance, Visual representation, Welcome and Meet Otis, in this order.
- At Meet Otis, the person information is written for the first time.
- From onboarding, Continue sets the completion flag.
- From onboarding, Continue leads to Home.
- From the Conversation, the Home action leads to Home.
- When the API key is removed at Meet Otis, the Technical configuration is shown.
- When the API key is removed in the Conversation, the Technical configuration is shown.

## The pages and the router

- `create_navigate` applies the theme.
- `create_navigate` applies the font.
- `create_navigate` applies the document language.
- `create_navigate` then renders one page into the mount point.
- The routes are `technical_config`, `preload`, `onboarding` with its step, `home`, `config_hub`, `appearance`, `reread_intro`, `backup_restore`, `conversation_start` and `conversation`.
- The router resets the viewport to the top on every navigation.
- On boot, when no API key is stored, `determine_initial_route` decides the Technical configuration.
- On boot, when an API key is stored and the onboarding completion flag is not set, `determine_initial_route` decides onboarding at the saved resume step.
- On boot, when an API key is stored, the onboarding completion flag is not set and no resume step is saved, `determine_initial_route` decides onboarding at the language step.
- On boot, when an API key is stored, the onboarding completion flag is set and an active conversation is stored, `determine_initial_route` decides that conversation.
- On boot, when an API key is stored, the onboarding completion flag is set and no active conversation is stored, `determine_initial_route` decides Home.
- Home shows the shelf of previous conversations.
- Home shows the Start new conversation button.
- A conversation is started or continued only from Home.
- The Configuration hub leads to Appearance.
- Appearance covers language, theme, visual representation, fonts and text size.
- The Configuration hub leads to Technical configuration.
- The Configuration hub leads to Backup and restore.
- The Configuration hub leads to the re-read of the welcome text.
- The Configuration hub leads to the Manual.
- The Manual opens the rendered `Otis_Manual.html` in a new tab.
- The Manual is the one entry that leaves the app.
- The Configuration hub leads to the Diagnostics log.
- The Technical configuration shows the API key field and its connection test.
- After a confirmed-invalid API key was removed, the Technical configuration shows the removal notice under the empty field.
- After a successful test, a Technical configuration opened without a stored API key runs the preload.
- After a successful test, a Technical configuration opened without a stored API key enters at the initial route.
- After a successful test, a Technical configuration opened with a stored API key returns to the Configuration hub.
- While no personal data is stored, the Technical configuration also offers Restore a backup.
- `is_any_personal_data_stored` looks for emptiness only.
- The Technical configuration appears once `is_any_personal_data_stored` has answered.
- When `is_any_personal_data_stored` fails, the Technical configuration is shown without the Restore a backup offer.
- A hidden Model section opens with `Ctrl+Shift+L` on the Technical configuration.
- The Preload is a transient first-startup screen, shown after the connection test.
- The Preload warms the bundled fonts before the initial route is entered.
- The Preload decodes the visual representations' mugshots before the initial route is entered.

## Fixed actions and inline controls

- Every button is either a fixed action or an inline control.
- A fixed action owns one fixed viewport position and appears there on every page it applies to, never in the page flow.
- An inline control sits in the flow of its page.
- The option buttons, the shelf, the visual shelf, the flip controls, Send and Test are inline controls.
- The positions of the fixed actions are viewport corners, not anchored to the reading column, so the same action is always in the same place.
- The scrollbar gutter is always reserved.
- Neither the corners nor the centred reading column shift when a page starts to scroll.
- A running thinking visual locks the document's scrolling.
- A running thinking visual takes the whole viewport, gutter included.
- The router mounts the fixed actions before each page renders.
- A page's own actions never outlive the page.
- The Home action is at the top-left.
- The Home action is on every page except Home, onboarding and preload.
- On the Technical configuration, the Home action is shown only while the onboarding completion flag is set.
- A person inside onboarding reaches Home only through the meeting's forward step.
- From Conversation start and the Conversation, the Home action also clears the active conversation's id.
- When the Home action clears the active conversation's id, the unsent prompt stays with its conversation.
- The Configuration action is at the top-right.
- The Configuration action is on Home and on the configuration sub-pages.
- The Configuration action is never on the Configuration hub itself.
- On the Technical configuration, the Configuration action is shown under the same condition as the Home action.
- On the Conversation, the top-right corner holds Sort conversation instead, appended by the page.
- Sort conversation is shown while no turn is in flight, no reply waits behind Show me, and at least one complete turn exists.
- The forward step is at the bottom-right.
- The forward step is the one action that moves the current page on.
- The forward step is labelled per page (Continue, Take a seat).
- The forward step is placed through `place_forward_step`.
- Show me is at the bottom-centre, with the state line above it.
- Show me is on the Conversation while a turn is thinking or ready.
- Wide / Narrow, the column-width toggle, is at the bottom-left on Conversation start and the Conversation.
- Home's shelf is wider than the reading column.
- The two-column Appearance layout is wider than the reading column.
- The conversation pages are wider than the reading column under the Wide preference.
- Home and Appearance are fixed page layouts.
- The conversation pages follow the preference.

## The prompt box

- The prompt box holds the unsent prompt and Send.
- On Send, the prompt box starts the turn.
- The prompt box takes PDF files for the next prompt, through Attach PDF.
- The chosen files are listed above the actions row.
- Each listed file is removable.
- The chosen files are kept in memory only.
- The chosen files are cleared when the turn starts.
- At Send, each chosen file is read as base64.
- At Send, each chosen file is handed to the turn as a `Prompt_document`.
- When a chosen file cannot be read, the text and the list are left as they were.
- When a chosen file cannot be read, a line saying so is shown.
- Send is disabled while the textarea holds only whitespace (`send_button_disabled`).
- Send is disabled while a send runs (`send_button_disabled`).
- meet-Otis's Send shares the rule `send_button_disabled`.
- The submit shortcut skips a disabled Send.
- Ctrl+Enter outside a text field presses the page's send button while it is visible and enabled and no dialog is open.
- The page's send button, the prompt box's or meet-Otis's, is marked `data-send-shortcut`.
- A focused text field keeps its own Ctrl+Enter.

## Conversation start

- The intent buttons are shown with none selected.
- The prompt box is hidden until an intent button is clicked.
- Clicking an intent button creates a new conversation in memory with the intent set, and the click itself persists nothing.
- Clicking an intent button reveals the prompt box.
- Clicking an intent button focuses the prompt box.
- Clicking another intent button switches the intent.
- The first non-whitespace input persists the conversation.
- The first non-whitespace input sets the active conversation's id.
- A half-written new conversation is on the shelf.
- A reload opens a half-written new conversation with its unsent prompt.
- From the first non-whitespace input on, a switch of intent updates the stored conversation.
- On Send, the page hands over to the Conversation.
- The Conversation finds the running turn in the registry.
- The prompt box is hidden and revealed whole, and its textarea is never toggled `disabled`.

## Turn lifecycle

- When a button is clicked and the field is active, the turn starts in `typing`.
- After 1s idle, the turn moves from `typing` to `unsent_prompt_saved`.
- On `pagehide`, the turn moves from `typing` to `unsent_prompt_saved`.
- When the person keeps typing, the turn moves from `unsent_prompt_saved` to `typing`.
- On Send, the turn moves from `typing` to `in_flight`.
- On Send, the turn moves from `unsent_prompt_saved` to `in_flight`.
- On a failure, the turn moves from `in_flight` to `unsent_prompt_saved`.
- On a reload, the turn moves from `in_flight` to `unsent_prompt_saved`.
- On the reply, the turn moves from `in_flight` to `ready_to_reveal`.
- On the reply, the turn and the staged writes are committed.
- On the reply, the unsent prompt is removed.
- When the person clicks "Show me", the turn moves from `ready_to_reveal` to `complete`.
- The unsent prompt belongs to its conversation.
- The unsent prompt survives navigation.
- The unsent prompt survives a reload.
- The unsent prompt survives a failed turn.
- Only the commit of the turn that sent the unsent prompt removes it.
- A turn in flight is not stored.
- A failure shows transiently.
- A failure leaves the text in the prompt box.
- A reload in flight ends the turn, with nothing re-sent on load.
- A turn left in `ready_to_reveal` resumes straight to the Show-me gate.

## Conversation

- The Conversation shows one turn at a time.
- The Conversation shows Otis's reply, rendered through the markdown pipeline.
- The Conversation owns the wait and the reveal.
- From the top, the Conversation holds the heading, the title and category, the flip controls, and the conversation view with the prompt and the reply.
- Otis's presence is beside the heading.
- Otis's presence shows the chosen visual representation in one of its two conversation scenes.
- The scene is `turning_to_you` from the start and whenever a reply is shown.
- The scene is `looking_into_the_distance` while a turn is thinking or ready.
- Both images are in the slot from the start.
- One image is visible at a time.
- A state change swaps the picture and moves nothing around it.
- The slot's top edge is the heading's top edge.
- The conversation view clears below the slot.
- Otis's presence is absent when the person chose no representation.
- Between the heading and the flip controls, the conversation's title and category are on two lines, the category above the title.
- Each of the two lines is kept to one line and cut with an ellipsis.
- The category line shows the category's name.
- The category line shows "Unsorted" for a conversation without a category.
- The category line shows "Unsorted" for a `category_id` that names no stored category.
- The rule that shows "Unsorted" is the rule the shelf applies.
- The title line shows the stored title.
- The title line is hidden while the conversation has none.
- Each line's tooltip names it, "Category" or "Title".
- Each line's tooltip carries the whole text.
- The title and category stay through every waiting state.
- Flipping does not change the title and category.
- The Conversation writes the title and category on opening.
- The Conversation writes the title and category after a reveal.
- The Conversation writes the title and category after the conversation was taxonomized.
- `← N / M →` flips through past complete turns.
- The flip controls keep their space while they do not apply, so the reply beneath them stays in place.
- On every page, the prompt the reply answers is above the reply.
- The prompt is the turn's own `user_prompt`, verbatim.
- The prompt is shown as plain text.
- Above the text are the names of the documents the prompt was sent with.
- The document names are read from the turn's transcript (`document_titles_of_transcript`).
- The box holding the prompt the reply answers opens collapsed on every page.
- Collapsed, the whole prompt runs as one line.
- Collapsed, the line is cut with an ellipsis where text is hidden.
- A chevron at the top-right corner of that box toggles it.
- The chevron is always shown, also for a prompt that fits on one line.
- Only the chevron toggles that box.
- Selecting text in the prompt leaves the box as it is.
- Expanded, the person's line breaks return.
- Expanded, the box grows with the prompt up to a fixed height.
- Expanded, the box scrolls beyond the fixed height.
- When no API key is stored, the Conversation leaves for the Technical configuration once it has rendered a settled turn (`API_key_entry_needed`).
- Before it leaves for the Technical configuration, the Conversation deactivates a running thinking visual.
- The Conversation keeps the active conversation's id when it leaves for the Technical configuration.
- A successful test reopens the conversation with its unsent prompt.
- A page the person has left is detached from the document.
- A page the person has left renders nothing more.
- Sort conversation opens the taxonomy dialog.

## Focus

- The Conversation owns focus for its states (`apply_focus_target`).
- In the state ready, with no thinking visual running, Show me holds focus on the latest page.
- Show me takes focus when it appears, also when the person moved focus elsewhere during the wait.
- Enter reveals the reply while Show me holds focus.
- In the state idle, the prompt box's textarea holds focus on the latest page, so typing goes into the box.
- In the state failed, the prompt box's textarea holds focus on the latest page, so typing goes into the box.
- The textarea is focused without scrolling (`focus_input_without_scrolling`), so reading starts at the top.
- In the state thinking, the state names no element to hold focus.
- An older page names no element to hold focus.
- The focus target applies when a state begins (`render_waiting_area`).
- The focus target applies when the page opens idle.
- The focus target applies when flipping forward reaches the latest page.
- When Send hides the prompt box, focus moves to the state's element, or is released with `blur()` when the state names none.
- When the reply is ready and the shelf is hidden, focus moves to the state's element, or is released with `blur()` when the state names none.
- When the reveal hides Show me, focus moves to the state's element, or is released with `blur()` when the state names none.
- When the prompt box is hidden on an older page, focus moves to the state's element, or is released with `blur()` when the state names none.
- Focus never stays on a hidden element.
- On the page, a blur of Show me without a new focus target puts focus back on it.
- In the thinking-visual overlay, a blur of Show me without a new focus target puts focus back on it.
- Moving focus to another control leaves it there.
- Leaving a thinking visual hands the element focused before it opened to the page (the overlay's `return_focus`).
- The page returns focus to that element while it is shown.
- When that element is not shown, the page applies the state's element.
- Escape after the reply is ready lands on the page's Show me.

## Column width and prompt box size

- `otis_dio_wide_column` is off by default.
- `otis_dio_prompt_box_maximized` is off by default.
- The two sizing preferences apply on Conversation start and the Conversation only.
- Every other page keeps the reading measure.
- The Column width button is labelled with the width a click leads to: Wide while narrow, Narrow while wide.
- The Wide preference sets a root attribute.
- The router applies the root attribute on every navigation.
- The Column width button toggles the root attribute live.
- Under the root attribute, the column grows to the wide width.
- Under the root attribute, the caps on paragraphs and the textarea lift with the column.
- The reply and the prompt box widen together.
- Under the Wide preference, the page heading, the title and category, the flip controls and Otis's presence keep the reading column's width.
- Under the Wide preference, the page heading, the title and category, the flip controls and Otis's presence are centred on the same axis.
- The Column width button renders both labels, the inactive one invisible.
- The Column width button keeps its width when it flips.
- The Prompt box size chevron is at the box's bottom-right corner, below the textarea and apart from Send.
- Maximized, the box stays in the page flow.
- Maximized, the box only grows tall.
- Maximized, the box's width is always the column's, so it never meets the corner actions.
- Escape in the textarea minimizes the box.
- Focus returns to the textarea after every toggle.
- The state is remembered, so the box comes back the size the person left it, on both pages.
