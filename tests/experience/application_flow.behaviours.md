# documentation/experience/application_flow.md

The behaviours below are the ones `documentation/experience/application_flow.md` states, in its words.

## Shorthands

- A fixed action is one of the app's own verbs: it owns one fixed viewport position and appears there on every page it applies to, never in the page flow.
- An inline control means something only inside its page and sits in the flow: the option buttons, the shelf, the visual shelf, the flip controls, Send, Test.
- The forward step is the one action that moves the current page on, labelled per page (Continue, Take a seat).

## The whole journey

- At first startup, the technical configuration comes first and is separate from onboarding.
- Onboarding runs once per install.
- Onboarding runs its steps in this order: Language, Appearance, Visual representation, Welcome, Meet Otis.
- At Meet Otis, the person information is written for the first time.
- Onboarding ends with Continue, which sets the onboarding completion flag.
- After Continue ends onboarding, the person arrives at Home.
- When the API key is removed at Meet Otis, the app goes to the technical configuration.
- On Home, Start new conversation leads to Conversation start.
- On Home, Continue a conversation leads to the Conversation.

## The pages and the router

- `create_navigate` applies the theme.
- `create_navigate` applies the font.
- `create_navigate` applies the document language.
- `create_navigate` renders one page into the mount point after it applies the theme, the font and the document language.
- The routes are `technical_config`, `preload`, `onboarding` with its step, `home`, `config_hub`, `appearance`, `reread_intro`, `backup_restore`, `conversation_start` and `conversation`.
- The router resets the viewport to the top on every navigation.
- When no API key is stored (first startup), `determine_initial_route` decides the technical configuration as the entry.
- When an API key is stored, the onboarding completion flag is not set and a resume step is saved, `determine_initial_route` decides onboarding at the saved resume step as the entry.
- When an API key is stored, the onboarding completion flag is not set and no resume step is saved, `determine_initial_route` decides onboarding at the language step as the entry.
- When an API key is stored, the onboarding completion flag is set and an active conversation is stored, `determine_initial_route` decides that conversation as the entry.
- When an API key is stored, the onboarding completion flag is set and no active conversation is stored, `determine_initial_route` decides Home as the entry.
- Home shows the shelf of previous conversations.
- Home shows the Start new conversation button.
- Home is the only place a conversation is started or continued.
- The Configuration hub leads to Appearance.
- Appearance covers language, theme, visual representation, fonts and text size.
- The Configuration hub leads to the technical configuration.
- The Configuration hub leads to Backup and restore.
- The Configuration hub leads to the re-read of the welcome text.
- The Configuration hub leads to the Manual.
- The Manual opens the rendered `Otis_Manual.html` in a new tab.
- The Manual is the one entry of the Configuration hub that leaves the app.
- The Configuration hub leads to the Diagnostics log.
- The technical configuration is per install and holds the API key field and its connection test.
- After a confirmed-invalid API key was removed, the technical configuration shows the removal notice under the empty field.
- After a successful test, a technical configuration page opened without a stored API key runs the preload and enters at the initial route.
- After a successful test, a technical configuration page opened with a stored API key returns to the Configuration hub.
- While no personal data is stored (`Terminology.md`, Personal data), the technical configuration also offers Restore a backup, so a fresh install can be restored before any API key is entered.
- A completed restore on the technical configuration reloads the page.
- The check for stored personal data is `is_any_personal_data_stored`, which looks for emptiness only.
- The technical configuration appears once `is_any_personal_data_stored` has answered.
- When `is_any_personal_data_stored` fails, the technical configuration is shown without the Restore a backup offer.
- `Ctrl+Shift+L` opens a hidden Model section on the technical configuration.
- The preload is a transient first-startup screen.
- The preload warms the bundled fonts before the initial route is entered.
- The preload decodes the visual representations' mugshots before the initial route is entered.

## Fixed actions and inline controls

- Every button is one of two kinds: a fixed action or an inline control.
- A fixed action appears at its one fixed viewport position on every page it applies to, never in the page flow.
- The option buttons, the shelf, the visual shelf, the flip controls, Send and Test are inline controls, which sit in the page flow.
- The positions of the fixed actions are viewport corners, not anchored to the reading column, so the same action is always in the same place.
- The scrollbar gutter is always reserved.
- When a page starts to scroll, neither the corners nor the centred reading column shift.
- A running thinking visual locks the document's scrolling.
- A running thinking visual takes the whole viewport, gutter included.
- The router mounts the fixed actions before each page renders.
- A page's own actions never outlive the page.
- The Home fixed action sits at the top-left on every page except Home, onboarding, preload and the technical configuration.
- On the technical configuration, the Home fixed action sits at the top-left only while the onboarding completion flag is set.
- A person inside onboarding reaches Home only through the meeting's forward step.
- From Conversation start and the Conversation, the Home fixed action also clears the active conversation's id.
- When the Home fixed action clears the active conversation's id, the unsent prompt stays with its conversation.
- The Configuration fixed action sits at the top-right on Home and on the configuration sub-pages, never on the Configuration hub itself.
- On the technical configuration, the Configuration fixed action sits at the top-right under the same condition as the Home fixed action: only while the onboarding completion flag is set.
- On the Conversation, the top-right corner holds Sort conversation instead of Configuration.
- On the Conversation, Sort conversation is shown while no turn is in flight, no reply waits behind Show me, and at least one complete turn exists.
- The forward step sits at the bottom-right, placed through `place_forward_step`.
- The forward step is the one action that moves the current page on.
- The forward step is labelled per page (Continue, Take a seat).
- On the Conversation, while a turn is thinking or ready, the state line sits at the bottom-centre.
- On the Conversation, Show me sits beneath the state line once the reply is ready.
- The Wide / Narrow fixed action, the column-width toggle, sits at the bottom-left on Conversation start and the Conversation.
- Home's shelf is wider than the reading column.
- The two-column Appearance layout is wider than the reading column.
- The conversation pages are wider than the reading column under the Wide preference.

## The prompt box

- The prompt box holds the unsent prompt.
- The prompt box holds Send.
- The prompt box starts the turn.
- The prompt box has its own size toggle.
- The prompt box takes PDF files for the next prompt, through Attach PDF.
- The chosen files are listed above the actions row.
- Each listed file is removable.
- The chosen files are kept in memory only.
- The chosen files are cleared when the turn starts.
- At Send, each chosen file is read as base64 and handed to the turn as a `Prompt_document`.
- When a chosen file cannot be read at Send, the text and the list stay as they were.
- When a chosen file cannot be read at Send, a line saying so is shown.
- Send is disabled while the textarea holds only whitespace (`send_button_disabled`).
- Send is disabled while a send runs (`send_button_disabled`).
- meet-Otis's Send is disabled by the same rule, `send_button_disabled`.
- The submit shortcut skips a disabled Send.
- Ctrl+Enter outside a text field presses the page's send button, the prompt box's or meet-Otis's, while it is visible and enabled and no dialog is open.
- The prompt box's send button and meet-Otis's send button are both marked `data-send-shortcut`.
- A focused text field keeps its own Ctrl+Enter.

## Conversation start

- The intent buttons are shown with none selected.
- The prompt box is hidden until an intent button is clicked.
- Clicking an intent button, with none selected, creates a new conversation in memory with the intent set, and the click itself persists nothing.
- Clicking an intent button then reveals the prompt box.
- Clicking an intent button then focuses the prompt box.
- Clicking another intent button switches the intent.
- The first non-whitespace input persists the conversation.
- The first non-whitespace input sets the active conversation's id.
- After the first non-whitespace input, a half-written new conversation is on the shelf.
- After the first non-whitespace input, a reload opens the conversation with its unsent prompt.
- After the first non-whitespace input, a switch of intent updates the stored conversation.
- On Send, the page starts the turn.
- On Send, the page hands over to the Conversation page.
- The Conversation page finds the running turn in the registry and owns the wait.
- The prompt box is hidden and revealed whole.

## Turn lifecycle

- When an intent button is clicked and the field is active, the lifecycle starts in `typing`.
- In `typing`, after 1s idle, the lifecycle moves to `unsent_prompt_saved`.
- In `typing`, on `pagehide`, the lifecycle moves to `unsent_prompt_saved`.
- In `unsent_prompt_saved`, further typing moves the lifecycle back to `typing`.
- When Send is pressed in `typing`, the lifecycle moves to `in_flight`.
- When Send is pressed in `unsent_prompt_saved`, the lifecycle moves to `in_flight`.
- On a failure in `in_flight`, the lifecycle moves to `unsent_prompt_saved`.
- On a reload in `in_flight`, the lifecycle moves to `unsent_prompt_saved`.
- On the reply in `in_flight`, the lifecycle moves to `ready_to_reveal`.
- On the reply, the turn and the staged writes are committed.
- On the reply, the commit of the turn that sent the unsent prompt removes it.
- When the person clicks "Show me" in `ready_to_reveal`, the lifecycle moves to `complete`.
- The unsent prompt belongs to its conversation.
- A saved unsent prompt is there again after navigation.
- A saved unsent prompt is there again after a reload.
- A saved unsent prompt is there again after a failed turn.
- A turn in flight is not stored.
- A failure shows transiently.
- A failure leaves the text in the prompt box.
- A reload in flight ends the turn, with nothing re-sent on load.
- A turn left in `ready_to_reveal` resumes straight to the Show-me gate.

## Conversation

- The page shows one turn at a time.
- The page shows Otis's reply, rendered through the markdown pipeline.
- The page owns the wait and the reveal (`experience/thinking_time.md`).
- From the top, the page holds the heading, the title and category, the flip controls, and the conversation view with the prompt and the reply.
- Beside the heading, the page shows Otis's presence, the chosen visual representation.
- Otis's presence is shown in the scene `turning_to_you` from the start and whenever a reply is shown.
- Otis's presence is shown in the scene `looking_into_the_distance` while a turn is thinking or ready.
- Both images are in the slot from the start.
- One image is visible at a time.
- A state change swaps the picture.
- A state change moves nothing around the picture.
- The slot's top edge is the heading's top edge.
- The conversation view clears below the slot.
- The presence is absent when the person chose no representation.
- Between the heading and the flip controls, the conversation's title and category are shown on two lines, the category above the title.
- Each of the two lines is kept to one line and cut with an ellipsis.
- The category line shows the category's name.
- The category line shows "Unsorted" for a conversation without a category, the rule the shelf applies.
- The category line shows "Unsorted" for a `category_id` that names no stored category, the rule the shelf applies.
- The title line shows the stored title.
- The title line is hidden while the conversation has no title.
- Each line's tooltip names the line, "Category" or "Title".
- Each line's tooltip carries the whole text.
- The title and category belong to the conversation, not to the turn.
- The title and category stay through every waiting state.
- Flipping does not change the title and category.
- The page writes the title and category on opening.
- The page writes the title and category after a reveal.
- The page writes the title and category after the conversation was taxonomized.
- `← N / M →` flips through past complete turns.
- The flip controls keep their space while they do not apply, so the reply beneath them stays in place.
- On every page, the prompt the reply answers is shown above the reply.
- The prompt is the turn's own `user_prompt`, verbatim.
- The prompt is shown as plain text.
- Above the prompt text, the names of the documents the prompt was sent with are shown, read from the turn's transcript (`document_titles_of_transcript`).
- The box that holds the prompt opens collapsed on every page.
- Collapsed, the whole prompt runs as one line, cut with an ellipsis where text is hidden.
- A chevron at the box's top-right corner toggles the box.
- The chevron is always shown, also for a prompt that fits on one line.
- Only the chevron toggles the box.
- Selecting text in the prompt leaves the box as it is.
- Expanded, the person's line breaks return.
- Expanded, the box grows with the prompt up to a fixed height.
- Expanded, the box scrolls beyond the fixed height.
- On the Conversation, the Home fixed action is the way out of the conversation.
- The page leaves for the technical configuration when no API key is stored once it has rendered a settled turn (`API_key_entry_needed`).
- Before it leaves for the technical configuration, the page deactivates a running thinking visual.
- When it leaves for the technical configuration, the page keeps the active conversation's id.
- After the page left for the technical configuration, a successful test reopens the conversation with its unsent prompt.
- A page the person has left is detached from the document.
- A reply that arrives after the person left the page changes nothing.
- Sort conversation opens the taxonomy dialog.

### Focus

- The page owns focus for its states (`apply_focus_target`).
- In the ready state with no thinking visual running, Show me holds focus on the latest page.
- Show me takes focus when it appears.
- Show me takes focus also when the person moved focus elsewhere during the wait.
- With Show me focused, Enter reveals the reply.
- In the idle state, the prompt box's textarea holds focus on the latest page, so typing goes into the box.
- In the failed state, the prompt box's textarea holds focus on the latest page, so typing goes into the box.
- The textarea is focused without scrolling (`focus_input_without_scrolling`), so reading starts at the top.
- In the thinking state, the page names no element to hold focus on the latest page.
- An older page names no element to hold focus.
- The focus target applies when a state begins (`render_waiting_area`).
- The focus target applies when the page opens idle.
- The focus target applies when flipping forward reaches the latest page.
- When a view change hides the element that holds focus (the prompt box at Send, the shelf when the reply is ready, Show me at the reveal, the prompt box on an older page), focus moves to the state's element.
- When a view change hides the element that holds focus and the state names none, focus is released with `blur()`.
- On the page, a blur without a new focus target puts focus back on Show me.
- In the thinking-visual overlay, a blur without a new focus target puts focus back on Show me.
- When the person moves focus to another control, focus stays on that control.
- Leaving a thinking visual hands the element focused before it opened to the page (the overlay's `return_focus`).
- When a thinking visual is left, the page returns focus to the element focused before it opened, while that element is shown.
- When a thinking visual is left, the page applies the state's element if the element focused before it opened is not shown.
- Escape after the reply is ready lands focus on the page's Show me.

## Column width and prompt box size

- `otis_dio_wide_column` is off by default.
- `otis_dio_prompt_box_maximized` is off by default.
- `otis_dio_wide_column` and `otis_dio_prompt_box_maximized` apply on Conversation start and the Conversation only.
- Every other page keeps the reading measure.
- Home's wide shelf and Appearance's wide layout are fixed page layouts, not preferences.
- The column-width toggle is labelled Wide while the column is narrow.
- The column-width toggle is labelled Narrow while the column is wide.
- The Wide preference sets a root attribute.
- The router applies the root attribute on every navigation.
- The column-width toggle toggles the root attribute live.
- Under the root attribute, the column grows to the wide width.
- Under the root attribute, the caps on paragraphs and the textarea lift with the column, so the reply and the prompt box widen together.
- Under the Wide preference, the page heading, the title and category, the flip controls and Otis's presence keep the reading column's width.
- Under the Wide preference, the page heading, the title and category, the flip controls and Otis's presence are centred on the same axis as the column.
- The column-width toggle renders both labels, the inactive one invisible.
- The column-width toggle keeps its width when it flips.
- The size toggle of the prompt box is a chevron at the box's bottom-right corner, below the textarea and apart from Send.
- Maximized, the box stays in the page flow and only grows tall.
- Maximized, the box's width is always the column's, so it never meets the corner actions.
- Escape in the textarea minimizes the box.
- Focus returns to the textarea after every toggle of the box's size.
- The prompt box size is remembered, so the box comes back the size the person left it, on both pages.
