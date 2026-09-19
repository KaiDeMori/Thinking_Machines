# Otis Manual

## Introduction

### Conventions

- **Labels** of buttons, headings, fields, and menu entries appear in bold, spelled exactly as the English interface shows them. The interface is available in several languages; this manual quotes the English labels only.
- Keys appear as `Key`. Key combinations appear as `Ctrl+Shift+F`. Where `Ctrl` is named, `Cmd` applies on macOS.
- Sentences the application shows on screen are quoted verbatim in double quotation marks.
- "The user" is the person at the keyboard. "Otis" is the conversational counterpart inside the application.

## Overview

### The idea

Otis is an application for thinking, not for retrieving answers. The user brings a subject and thinks it through together with Otis over the course of a conversation. The application is built around four rules of conduct that hold on every page:

### The application

The application is a static web page. It runs entirely in the browser and has no server of its own. During a turn it communicates directly with Anthropic's API, using an API key that the user enters once per browser. Everything the application stores, from users and conversations to settings, lives in this browser and nowhere else. Clearing the browser's site data removes all of it; the backup function under **Configuration** exists for that reason.

Several people can share one browser. Each is a separate user with their own conversations, notes, and settings. Users are a means of personalisation, not of access control: there are no passwords.

The application carries no version number and no update control. A reload always loads the current release.

### Requirements

- A current desktop browser.
- An Anthropic API key with access to the models the application requires. The connection test on the **Technical Configuration** page names any model the account cannot use.
- Network access to Anthropic while a turn is in flight. Everything else works offline.

Usage is billed to the Anthropic account behind the key. The application shows no cost meter; spending limits are set on the Anthropic side.

## Terminology

One name per thing, used identically in the interface and in this manual.

- **user** — one person's profile in this browser: name, interface language, appearance settings, visual representation, and everything created under it.
- **current user** — the user the application is acting for. Changed on the **Users** page.
- **conversation** — one exchange between the user and Otis, started from **Home** and continued from there.
- **turn** — one prompt of the user together with the reply it receives.
- **prompt** — the user's text in a turn.
- **first prompt** — the prompt that opened a conversation. The only prompt the application displays.
- **reply** — Otis's text in a turn.
- **reveal** — the user's act of showing a prepared reply, through **Show me**.
- **intent** — the question button chosen when a conversation is started. It sets the initial direction of the conversation.
- **earned intent** — an intent button that appears only once a condition on the user's prior use of the application holds.
- **the shelf** — the list of previous conversations on **Home**.
- **conversation category** — the one-level container a conversation is sorted into. The interface uses the short form "category".
- **unsorted conversation** — a conversation without a category.
- **sort** — to give a conversation a title, a summary, and a category.
- **sort proposal** — the title, summary, and category the application proposes when a conversation is sorted.
- **shelf title** — the text a shelf row shows: the title of a sorted conversation, otherwise the first line of its first prompt.
- **thinking visual** — a full-screen scene the user may step into while a reply is prepared.
- **visual representation** — the set of images that stands for Otis on the pages. One of several, or none.
- **reading column** — the centred column that holds a page's content.
- **fixed action** — a button that owns one corner of the viewport and appears there on every page it applies to.
- **forward step** — the fixed action in the bottom-right corner that moves the current page on.
- **prompt box** — the text field with **Send** in which the user writes a prompt.
- **diagnostics log** — the application's record of its own activity, available for copying and saving.
- **backup** — one archive of everything the application stores in this browser.

## Layout and navigation

### The reading column

Every page places its content in the reading column, centred in the viewport, with a fixed maximum width chosen for reading. Two pages use a wider layout for one region while their headings keep the reading column: the shelf on **Home** and the two-column layout of the **Appearance** pages. On the conversation pages the user can widen the column with **Wide** (see Column width).

The space for the scrollbar is always reserved, so neither the column nor the corner buttons shift when a page begins to scroll. Every navigation opens the new page at the top.

### Fixed actions

Every button is one of two kinds. A fixed action is one of the application's own verbs. It owns one corner of the viewport and appears there on every page it applies to, never inside the page flow. All other buttons are inline controls and sit in the page where they belong.

- **Top-left: Home.** Present on every page except **Home** itself, the onboarding steps, the loading screen, and the first-startup **Technical Configuration**. From the conversation pages it also leaves the conversation: the conversation returns to the shelf and an unsent draft is discarded.
- **Top-right: Configuration.** Present on **Home** and on every page reached from **Configuration**, but not on the **Configuration** page itself. On the conversation page this corner holds **Sort conversation** instead (see Sorting a conversation).
- **Bottom-right: the forward step.** The one action that moves the current page on. Its label names the step: **Continue**, **Take a seat**, or **Create**.
- **Bottom-centre: the waiting state line and Show me.** Present on the conversation page while a reply is prepared or ready.
- **Bottom-left: Wide or Narrow.** Present on the conversation pages. The label names the width a click leads to.

While a thinking visual is active it covers the whole viewport, fixed actions included. The visual carries its own **Show me**.

### Keyboard

- `Enter` in a single-line text field activates the field's submit button, for example **Test**, **Create**, or the sort dialog's **Sort conversation**. `Shift+Enter` does not.
- `Ctrl+Enter` in a multi-line text field submits it, for example **Send** in the prompt box. `Enter` alone inserts a line break.
- `Escape` leaves an active thinking visual, minimizes a maximized prompt box, cancels an open dialog, and closes the diagnostics log overlay.
- `Ctrl+Shift+F` opens the diagnostics log overlay on any page.

## First startup

A browser without a stored API key opens on the **Technical Configuration** page. The steps run in this order:

1. **Anthropic API Key.** The user pastes the key into the field and presses **Test**. **Test** is enabled only for a well-formed key. A successful test stores the key. A rejected key shows "Anthropic rejected that key (HTTP 401). Check the key and try again."; any other failure shows "Connection failed." with the technical reason. If the account cannot use the models the application requires, the test fails and names them.
2. **Caching.** The **Prompt caching** selection is preset to **1 hour** and can be left as it is. See Technical Configuration for the options.
3. **Restore a backup.** Present only while no user exists. A backup can be restored here before any key is entered; the page reloads afterwards, and the key is then entered as in step 1, since a backup never contains the key.
4. **Loading.** After a successful test the application shows "Loading…" once while it warms its fonts and images. On a slow connection this can take up to a minute. The step never repeats.
5. **Onboarding.** A fresh install continues with the onboarding of the first user. An install restored from a backup continues to **Home** or to the conversation that was open when the backup was made.

On every later start the application opens on **Home**, or directly in the conversation that was open when the browser was closed.

## Onboarding

Onboarding creates one user. It runs at first startup and every time a new user is created through **Configuration**, **Users**, **Create new user**. Technical setup is per browser and never part of it.

### The steps

The steps run in this order:

1. **Language.** A bare page with one button per interface language, each labelled in its own language. It comes first because every following page is shown in the chosen language. The choice can be changed later on the **Appearance** page.
2. **Appearance.** The page "Hello fellow being!" offers the theme, the reading font, the code font, and the text size, with a live preview of a sample reply beside the controls. The controls are those of the **Appearance** page, described under Configuration. **Continue** moves on.
3. **Name.** The page "Create a new user" takes the user's name in the **Name** field. **Create** (also `Enter`) creates the user and makes them the current user. An empty field shows "Enter a name first."
4. **Visual representation.** One button per representation, each showing its portrait above its name, plus **None**, which shows an empty frame of the same size. Choosing one moves on. The choice can be changed later on the **Appearance** page.
5. **Welcome.** The page "All the time in the world." carries the introduction text and the scene image. **Take a seat** moves on. The text can be read again at any time through **Configuration**, **Re-read the intro**.
6. **Meet Otis.** A short opening conversation. Otis introduces itself in a fixed opening text and asks one question. The user answers in the text field and presses **Send** (or `Ctrl+Enter`). While Otis prepares its reply the page shows "Otis is gathering its thoughts…"; the reply appears without a reveal step. Under the opening question, and only there, the button **I'd rather not say at the moment.** ends the meeting at once; it disappears once the user has answered. The meeting closes after a short exchange. **Continue** then leads to **Home**. The text field is never focused automatically.

Every value chosen during onboarding is a setting of the new user and can be changed later.

### Interruption

Onboarding need not complete in one sitting. If the browser is closed after the name step, the next start resumes at the step that was left open. If it is closed before the name step, nothing of the new user is kept; a first startup begins again at **Language**, and a browser with an existing user opens as usual.

## Home

**Home** is the landing page of a set-up browser. It carries the heading **Otis**, the button **Start new conversation**, and the shelf under the heading **Previous conversations**. It is the only page from which a conversation is started or continued.

### The shelf

The shelf lists every conversation of the current user in two regions. Either region is absent when it is empty.

- **The categories region** comes first. Each category is one group in the order the categories were created. The group header carries a fold marker, the category name, and, while the group is folded, the number of conversations in it. A click on the header folds or unfolds the group; the state is remembered per user, and groups are open by default. Inside a group the conversations stand in creation order, oldest first, so a category reads as a timeline. A category exists only while at least one conversation is in it.
- **The unsorted region** follows under the heading **Unsorted**. It lists the unsorted conversations newest first and is never folded.

Positions on the shelf are stable. A conversation never moves within its region unless the user sorts it, and categories keep the order of their creation.

Each row shows the creation date and time of the conversation, then the shelf title, cut with an ellipsis where the row is too narrow. Hovering over a row shows the whole title and, beneath it, the summary. A click on the row continues the conversation.

### Deleting a conversation

Every row ends in the delete control **×**, labelled **Delete conversation** on hover. A click asks for confirmation with "Delete “<shelf title>”? This cannot be undone." On confirmation the conversation is removed and the shelf redraws. A category left empty by the deletion disappears with it. Deletion is available only here.

## Starting a conversation

**Start new conversation** on **Home** opens the page "Start a new conversation".

### The intent buttons

The page shows a set of buttons, each phrased as a question. Choosing one answers what the conversation is for, not what it is about. The subject is the user's own and moves freely once the conversation runs. No button is selected when the page opens, and the prompt box appears only after one is chosen. Clicking a different button switches the choice. The choice itself stores nothing; a conversation comes into being when the user types or sends.

Some buttons are earned intents: they appear only once a condition on the user's prior use of the application holds, for example after the user has spent some time in a thinking visual, or once the user has at least one previous conversation. The buttons are evaluated fresh each time the page opens.

### The prompt box

The prompt box is a multi-line text field with **Send** beneath it. It appears on this page and on the conversation page and behaves the same on both.

- The empty field of a new conversation shows "Type your first words."
- **Send**, or `Ctrl+Enter` in the field, sends the prompt. Sending an empty field shows "Type something first."; sending before a button is chosen shows "Choose a question first."; sending without a stored API key shows "No API key stored — open Configuration first."
- The text is saved as a draft one second after the user stops typing. A draft survives a reload and a browser restart and is restored verbatim when the user returns to the page. Sending clears it; leaving through **Home** discards it.
- The chevron at the box's bottom-right corner toggles between **Maximize** and **Minimize**. A maximized box grows tall while keeping the column's width. `Escape` in the field minimizes it. The size is remembered per user and applies on both pages.

Sending the first prompt hands over to the conversation page with the turn already in flight.

## The conversation

The conversation page shows one turn at a time. It is reached by sending the first prompt or by clicking a conversation on the shelf.

### The page

The page carries the heading **Otis**. Beside the heading stands the image of the chosen visual representation; it is absent when the user chose **None**. While a reply is being prepared or waits to be revealed, the image shows Otis looking into the distance. While a reply is shown, it shows Otis turned towards the user.

Under the heading sit the flip controls **←** and **→** with the position between them, for example "3 / 7". They page through the completed turns of the conversation, newest last. The back arrow is disabled on the first turn and the forward arrow on the latest. Below them stands the turn currently viewed: on the first page, the first prompt above the reply, verbatim and as plain text; on every other page, the reply alone. The user's later prompts are not displayed. The prompt box appears only while the latest turn is viewed.

### Sending a turn

**Send** stores the prompt at once and starts the turn. The prompt survives a reload from that moment on. The conversation view gives way to the waiting area.

### The waiting states

- **Thinking.** The bottom centre shows "Let me think about that…". The waiting area offers the thinking visuals (see Thinking visuals). Nothing indicates progress.
- **Ready.** The line changes to "Your thought is ready when you are." and **Show me** appears beneath it. The reply is prepared but not shown. It waits as long as the user likes.
- **Revealed.** **Show me** shows the reply at once and the turn becomes the latest page. The prompt box returns.

If a thinking visual is active when the reply lands, the visual settles into its rest state and its own **Show me** appears. `Escape` returns to the waiting screen with the reply still ready.

### Leaving and returning

The user may leave the page while a turn is thinking or ready: through **Home**, by closing the tab, or by closing the browser. On return, whether by continuing the conversation from **Home** or by the application reopening it, the state is where it was left:

- A ready reply waits behind **Show me**.
- A turn that was still in flight is sent again and the wait resumes. The number of re-sends is limited (see Limits and failure behaviour).
- A draft is restored.

### The reply

Replies render structured text: headings, lists, emphasis, tables, links, code, and mathematical formulas. Code blocks wrap to the column instead of scrolling sideways. A formula too wide for the column scrolls sideways, since a formula cannot wrap. Links open in a new tab.

A reply may begin with one or more blocks set apart from the reply text. Such a block is written by the application, not by Otis, and reports an action that has already taken effect; its content states what happened.

A turn that fails after it was sent completes with a notice card in place of a reply. The card carries one sentence naming the failure and, where available, the technical detail beneath it. Such a turn is never sent again on its own. The failures and their sentences are listed under Limits and failure behaviour.

### Sorting a conversation

The fixed action **Sort conversation** in the top-right corner is present while no turn is in flight and at least one turn carries a reply. It opens the dialog "Sort this conversation" with the fields **Title**, **Summary**, and **Category**, and the buttons **Cancel**, **Propose again**, and **Sort conversation**.

- On an unsorted conversation the dialog opens with "Asking for a proposal…" and disabled fields, then fills in when the sort proposal arrives. If none arrives, the fields open empty and editable with "No proposal came. Fill in the fields yourself."
- On a sorted conversation the dialog opens filled with the stored title, summary, and category, and requests no proposal.
- **Propose again** requests a fresh proposal in either case and overwrites the fields.
- **Category** lists the existing categories in creation order, followed by **New category…**, which reveals the **Name** field.
- A title and a category are required; a missing title shows "A title is needed.", a missing category "Choose a category, or name a new one." The summary may stay empty.
- A new category name that matches an existing category, ignoring case and surplus whitespace, selects the existing category instead of creating a second one.
- `Enter` in **Title** or **Name** and `Ctrl+Enter` in **Summary** submit the dialog. `Escape` or a click outside it cancels.

On **Sort conversation** the conversation takes the title, the summary, and the category, and moves into that category's group on the shelf. A conversation can be sorted again at any time.

### Column width

**Wide** and **Narrow** in the bottom-left corner toggle the width of the conversation column on this page and on the start page. The label names the width a click leads to. Wide widens the replies and the prompt box together; the heading, the flip controls, and the visual representation keep their place. The choice is remembered per user. Every other page keeps the reading column.

## Thinking visuals

### Purpose

The time between **Send** and the ready reply is the time Otis works. The application does not fill that time with a spinner or a progress bar. Instead it offers thinking visuals: full-screen scenes the user may step into for the duration, to let attention rest or to leave the desk altogether. A visual is optional. None appears on its own, there is no default, and the choice is made anew with every turn.

### Choosing a visual

While a turn is thinking, the waiting area shows the thinking visuals as a row of buttons. Each button shows an image with a caption beneath it and a small icon that names the kind of scene on hover. A click opens the scene across the whole viewport. The application records the time spent in each visual per user; some earned intents depend on it.

### While a visual is active

- The scene covers the page, fixed actions included.
- `Escape` closes the scene and returns to the waiting screen. The turn keeps running.
- When the reply lands, the scene settles into a rest state. That change is the only readiness cue: no sound, no badge, no message.
- **Show me** appears at the bottom centre of the scene. It reveals the reply and closes the scene.

### Blank screen

**Blank screen** is the plainest visual. A veil in a single colour fades in over the page within a few seconds and hides everything; when the reply lands it fades out again and the page is the rest state. A colour control in the bottom-left corner of the veil, labelled **Change the colour** on hover, changes the veil's colour. The colour is remembered per user, and the shelf button shows a swatch of it.

The remaining visuals are animated scenes. Each explains itself when chosen.

## Configuration

**Configuration** in the top-right corner of **Home** opens the page **Configuration** with six entries: **Users**, **Appearance**, **Technical Configuration**, **Backup and restore**, **Re-read the intro**, and **Diagnostics log**.

### Users

The page **Users** lists every user as a button, the current user marked. A click switches to that user and returns to **Home**. **Create new user** starts onboarding for a new user (see Onboarding). Users are separate in every respect: conversations, notes, appearance, and preferences. Switching needs no password.

### Appearance

The page **Appearance** shows a live preview of a sample reply on the left and the controls on the right. Every change applies at once and is remembered for the current user.

- **Language** — one button per interface language. The page redraws in the chosen language.
- **Theme** — the soft themes on the first line, **light (positive-bias)**, **dark (negative-bias)**, and **pastel (cute-bias 😊)**; the pure themes on the second, **black on white** and **white on black**. The pure themes use only black and white for canvas, text, and primary actions, with greys for secondary roles.
- **Reading font** — first the category, **Serif**, **Sans-serif**, or **Legibility**, then the fonts of that category, each button drawn in its own face. **Browser default** leaves the choice to the browser; the other entries are fonts bundled with the application. Switching categories restores the font last chosen in that category.
- **Code font** — **Browser default** or a bundled monospace font, for code within replies.
- **Text size** — **Small**, **Medium**, **Large**, or **Jumbo**. The whole interface scales with it.
- **Visual representation** — the portraits and **None**, as in onboarding.

### Technical Configuration

The page **Technical Configuration** holds the settings that belong to the browser rather than to a user. They are shared by every user in this browser and are never part of a backup.

- **Anthropic API Key** — the stored key, masked, with **Test**. **Test** checks the key against Anthropic and stores it on success, then returns to **Configuration**. Failure messages are those of First startup.
- **Caching** — the **Prompt caching** selection: **5 minutes**, **1 hour**, or **No caching**. Prompt caching lets Anthropic reuse the unchanged part of a conversation from one turn to the next, which lowers the cost of a turn. The duration is how long that part is kept between turns. The setting should be changed between conversations, not in the middle of one.

### Backup and restore

The page **Backup and restore** has two sections.

**Backup.** "A backup holds everything Otis stores in this browser: every user with their conversations, notebook, custom styles, and settings. The API key and the diagnostics log are not included." **Create backup** produces one archive and hands it to the browser as a download named `OTIS_backup_<date>_<time>.zip`; the page confirms with "Download started:" and the file name. Whether a save dialog opens or the file lands in the downloads folder is the browser's own setting. A backup always covers the whole browser, never a single user.

**Restore.** "Restoring replaces everything Otis currently stores in this browser with the contents of the backup. The API key stays as it is." The steps run in this order:

1. **Restore from a backup file…** opens the file picker.
2. The application reads and checks the file before asking anything. A file that is not a backup is refused with "That file is not an OTIS backup."; a backup from another version of the application is refused with "That backup was made with a different version of Otis and cannot be restored."
3. A confirmation names the backup's creation time and states that every user, conversation, notebook, custom style, and setting currently stored will be replaced, and that this cannot be undone.
4. On confirmation the page shows "Restoring…", replaces everything, and reloads. The application comes back at the current user and the open conversation of the backup.

There is no merge: a restore replaces the whole install. Restoring is also offered on the **Technical Configuration** page at first startup, so a fresh browser can be restored before any key is entered.

### Re-read the intro

**Re-read the intro** shows the welcome text of onboarding again, with the scene image. It changes nothing.

### Diagnostics log

**Diagnostics log** opens a full-screen overlay with the heading **Diagnostics log**. `Ctrl+Shift+F` opens the same overlay on any page, including a page that failed to render.

The overlay shows the stored log entries in a text area. **Copy to clipboard** copies the whole text and confirms with "Copied."; if the browser refuses, it shows "Copying failed — select the text and copy it by hand." **Save to file** hands the text to the browser as a download named `OTIS_diagnostics_log_<date>_<time>.md`. **Close** or `Escape` closes the overlay. An empty log shows "The log is empty."

The log records the application's activity around every turn: the prompt, the requests sent and the responses received in abbreviated form, the actions Otis took, the outcome of the turn, the onboarding steps, and errors the page raised. It contains the user's prompts and Otis's replies. It never contains the texts that instruct Otis. The log lives in this browser, keeps a fixed number of recent entries, and is not part of a backup. Its purpose is to accompany a problem report.

## Limits and failure behaviour

### A turn that fails

A turn that fails after **Send** completes with a notice card in place of a reply. The card carries the sentence for the failure and, where available, the technical detail: an HTTP status, the provider's message, a request id. The turn is complete and is not sent again on its own. The user writes the next prompt as usual.

- "The model declined to continue this conversation turn. This was decided by the provider's safety system, not by Otis." — Sending the identical prompt again yields the same result. A rephrased prompt may not.
- "Otis's reply was cut off at the length limit."
- "This conversation has outgrown the model's context window. A new conversation is the way forward." — The conversation stays readable on the shelf, but no further turn will succeed in it.
- "The reply contained no text."
- "Otis kept using tools past the round limit, so the turn was stopped."
- "This message was sent several times without a reply ever arriving, so the app stopped re-sending it. It can be sent again as a fresh message." — The limit on re-sends after interruptions was reached (see Leaving and returning).
- "The request never reached Anthropic — you may be offline, or the network is blocking it."
- "Anthropic rejected the app's access. The API key can be re-checked on the configuration page."
- "Anthropic's service could not handle the request right now (HTTP <status>). Sending again in a moment usually works."
- "The app sent a request Anthropic could not accept — this is a bug in the app, not something re-sending will fix."

### A turn that cannot start

When a turn cannot be sent at all, the waiting area shows "Otis's thinking was interrupted. Reload to pick it back up." with the reason beneath it, for example "No API key — open Configuration first." A reload sends the turn again.

### Other limits

- Every turn sends the whole conversation. A long conversation costs more per turn than a short one and eventually reaches the context window of the model.
- The application shows no cost. Spending is bounded only by the limits set on the Anthropic account.
- Downloads follow the browser's download setting. The application cannot choose where a file is saved.
- Clearing the browser's site data removes every user, every conversation, every setting, and the API key. Only a backup restores the data; the key must be entered again.
