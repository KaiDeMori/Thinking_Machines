# Otis Manual

## Introduction

This manual describes the pages, controls, and behaviour of Otis.

Conventions used in this manual:

- Labels of buttons, headings, and fields appear in bold, spelled exactly as the English interface shows them. The interface is available in several languages; this manual quotes the English labels.
- Keys appear as `Key`, key combinations as `Ctrl+Shift+F`. Where `Ctrl` is named, `Cmd` applies on macOS.
- Sentences that appear on screen are quoted verbatim in double quotation marks.

## Overview

Otis is a place for thinking. The user brings a subject and thinks it through together with Otis, in a conversation and at their own pace. The name derives from the Latin *otium*: leisure in the sense of unhurried time free of duties, spent on reflection and study.

Otis is a web page. Everything it keeps, from users and conversations to settings, is stored in the browser it runs in. Clearing the browser's site data removes everything; a backup, made under **Configuration**, preserves it.

Several people can share one browser. Each is a separate user with their own conversations and settings, and switching between users is a single click.

Otis needs an Anthropic API key, entered once per browser on the **Technical Configuration** page. Usage is billed to the Anthropic account behind the key, where costs and spending limits are managed.

## Navigation

The buttons that move between pages sit in the corners of the window and keep their corner on every page where they appear:

- **Home**, top-left, returns to **Home** from every page. Leaving a conversation through it discards an unsent draft.
- **Configuration**, top-right, opens the configuration pages from **Home**. On the conversation page this corner holds **Sort conversation** instead.
- The step that moves a page on sits bottom-right, labelled per page: **Continue**, **Take a seat**, or **Create**.
- **Show me** sits bottom-centre on the conversation page while a reply is being prepared or is ready.
- **Wide** or **Narrow**, bottom-left, changes the width of the conversation pages.

Keyboard:

- `Enter` in a single-line field activates the field's button, for example **Test**, **Create**, or **Sort conversation** in the sort dialog.
- `Ctrl+Enter` in a multi-line field sends it, for example the prompt box. `Enter` alone inserts a line break.
- `Escape` leaves a thinking visual, minimizes a maximized prompt box, cancels a dialog, and closes the diagnostics log.
- `Ctrl+Shift+F` opens the diagnostics log on any page.

## First startup

A browser without a stored API key opens on the **Technical Configuration** page. The steps run in this order:

1. Paste the key into the **Anthropic API Key** field and press **Test**. **Test** becomes available once the field holds a key of the right shape. A successful test stores the key. A rejected key shows "Anthropic rejected that key (HTTP 401). Check the key and try again."; any other failure shows "Connection failed." with the reason. If the account lacks access to the models Otis requires, the test fails and names them.
2. Leave **Prompt caching** as it is, or see Technical Configuration for the options.
3. The page shows "Loading…" once while Otis fetches its fonts and images. On a slow connection this can take up to a minute.
4. Onboarding of the first user begins.

The section **Restore a backup** on this page is present while no user exists. A backup can be restored here before any key is entered; afterwards the page reloads and asks for the key. After the key is tested, Otis continues to **Home**, or to the conversation that was open when the backup was made.

On every later start Otis opens on **Home**, or directly in the conversation that was open when the browser was closed.

## Onboarding

Onboarding creates one user. It runs at first startup and every time a new user is created through **Configuration**, **Users**, **Create new user**.

### The steps

The steps run in this order:

1. **Language**. One button per interface language, each labelled in its own language. Every following page appears in the chosen language.
2. **Appearance**. The page "Hello fellow being!" offers the theme, the reading font, the code font, and the text size, with a live preview beside the controls. The controls are described under Configuration, Appearance. **Continue** moves on.
3. **Name**. The page "Create a new user" takes the user's name in the **Name** field. **Create**, or `Enter`, creates the user. An empty field shows "Enter a name first."
4. **Visual representation**. One button per representation, each showing its portrait above its name, and **None**, which shows an empty frame. Choosing one moves on.
5. **Welcome**. The page "All the time in the world." carries the introduction text and the scene image. **Take a seat** moves on.
6. **Meet Otis**. A short opening conversation. Otis introduces itself and asks one question; the user answers in the text field and presses **Send** or `Ctrl+Enter`. While Otis prepares its reply the page shows "Otis is gathering its thoughts…". Under the opening question the button **I'd rather not say at the moment.** ends the meeting at once; it disappears once the user has answered. After a short exchange the meeting closes and **Continue** leads to **Home**.

Every choice made during onboarding can be changed later on the **Appearance** page, and the welcome text can be read again through **Re-read the intro**.

### Interruption

Onboarding need not complete in one sitting. If the browser is closed after the name step, the next start resumes at the step that was left open. Onboarding closed before the name step starts over from **Language**.

## Home

**Home** is the landing page. It carries the heading **Otis**, the button **Start new conversation**, and the shelf under the heading **Previous conversations**. Conversations are started and continued here.

### The shelf

The shelf lists every conversation of the current user in two regions. Each region appears once it holds a conversation.

The categories come first. Each category is one group, in the order the categories were created. The group header shows a fold marker, the category name, and, while the group is folded, the number of conversations in it. A click on the header folds or unfolds the group; groups are open by default and the state is remembered. Inside a group the conversations stand oldest first, so a category reads as a timeline. A category exists while at least one conversation is in it.

The unsorted conversations follow under the heading **Unsorted**, newest first.

Positions on the shelf are stable: a conversation moves when the user sorts it, and categories keep the order of their creation.

Each row shows the date and time the conversation was started, then its title, cut with an ellipsis where the row is too narrow. An unsorted conversation shows the first line of its first prompt as its title. Hovering over a row shows the whole title and the summary. A click on the row continues the conversation.

### Deleting a conversation

Every row ends in the delete control **×**. A click asks "Delete “<title>”? This cannot be undone." On confirmation the conversation is removed. A category left empty disappears with it. Deletion is possible here alone.

## Starting a conversation

**Start new conversation** opens the page "Start a new conversation".

### The question buttons

The page shows a set of buttons, each phrased as a question. Choosing one sets what the conversation is for; the subject is the user's own and can go anywhere once the conversation runs. The prompt box appears once a button is chosen, and clicking a different button switches the choice.

Some buttons appear after the user has used Otis for a while.

### The prompt box

The prompt box is a multi-line text field with **Send** beneath it. It works the same here and on the conversation page.

- The empty field of a new conversation shows "Type your first words."
- **Send**, or `Ctrl+Enter`, sends the prompt. Sending an empty field shows "Type something first."; sending before a button is chosen shows "Choose a question first."; sending without a stored API key shows "No API key stored — open Configuration first."
- The text is saved as a draft one second after the user stops typing. A draft survives a reload and a browser restart and is restored when the user returns. Sending clears it; leaving through **Home** discards it.
- The chevron at the bottom-right corner of the box toggles between **Maximize** and **Minimize**. A maximized box is taller; `Escape` in the field minimizes it. The size is remembered.

Sending the first prompt opens the conversation page.

## The conversation

### The page

The page carries the heading **Otis**. When a visual representation was chosen, its image stands beside the heading: Otis looks into the distance while a reply is being prepared or waits to be revealed, and turns towards the user while a reply is shown.

Under the heading sit the flip controls **←** and **→** with the position between them, for example "3 / 7". They page through the turns of the conversation. Below them stands the turn currently viewed: on the first page, the user's first prompt above the reply; on every other page, the reply alone. The prompt box is available while the latest turn is viewed.

### Waiting for the reply

**Send** starts the turn and the page changes to the waiting screen. The bottom centre shows "Let me think about that…" and the page offers the thinking visuals. The wait lasts as long as Otis needs.

When the reply is ready the line changes to "Your thought is ready when you are." and **Show me** appears beneath it. The reply appears when the user presses **Show me**, and it waits as long as the user likes.

If a thinking visual is active when the reply becomes ready, the visual settles into its rest state and its own **Show me** appears.

### Leaving and returning

The user may leave while a reply is being prepared or is ready: through **Home**, by closing the tab, or by closing the browser. On return the conversation is where it was left. A ready reply waits behind **Show me**; a reply that was still being prepared is requested again and the wait resumes; a draft is restored.

### The reply

Replies show headings, lists, emphasis, tables, links, code, and mathematical formulas. Links open in a new tab.

A reply may begin with one or more blocks set apart from the reply text. Such a block reports an action that has already taken effect; its content says what happened.

A turn that fails shows a notice in place of the reply. The notices are listed under When something fails.

### Sorting a conversation

**Sort conversation** in the top-right corner is available while the conversation is at rest and holds at least one reply. It opens the dialog "Sort this conversation" with the fields **Title**, **Summary**, and **Category**, and the buttons **Cancel**, **Propose again**, and **Sort conversation**.

- On an unsorted conversation the dialog opens with "Asking for a proposal…" and fills in the fields when the proposal arrives. If the proposal fails, the fields stay empty with "No proposal came. Fill in the fields yourself."
- On a sorted conversation the dialog opens with the stored title, summary, and category.
- **Propose again** requests a fresh proposal and overwrites the fields.
- **Category** lists the existing categories followed by **New category…**, which reveals the **Name** field. A new name that matches an existing category, ignoring case and surplus spaces, selects that category.
- A title and a category are required: "A title is needed." and "Choose a category, or name a new one." The summary may stay empty.
- `Enter` in **Title** or **Name** and `Ctrl+Enter` in **Summary** submit the dialog. `Escape` or a click outside it cancels.

On **Sort conversation** the conversation takes the title, the summary, and the category, and moves into that category on the shelf. A conversation can be sorted again at any time.

### Column width

**Wide** and **Narrow** in the bottom-left corner change the width of the conversation pages. The label names the width a click leads to. The choice is remembered.

## Thinking visuals

### Purpose

The time between **Send** and the ready reply is the time Otis works. For that time Otis offers thinking visuals: full-screen scenes the user may step into meanwhile, to let attention rest or to leave the desk altogether. A visual is optional and chosen anew with every turn.

### Choosing a visual

While a reply is being prepared, the waiting screen shows the thinking visuals as a row of buttons. Each button shows an image with a caption beneath it and a small icon that names the kind of scene on hover. A click opens the scene across the whole window.

### While a visual is active

- The scene covers the page, corner buttons included.
- `Escape` closes the scene and returns to the waiting screen. The reply is still being prepared.
- When the reply is ready, the scene settles into a rest state. That change is the signal.
- **Show me** appears at the bottom centre of the scene. It shows the reply and closes the scene.

### Blank screen

**Blank screen** is the plainest visual. A veil in a single colour fades in over the page within a few seconds and hides everything; when the reply is ready, it fades out again. A colour control in the bottom-left corner of the veil, labelled **Change the colour** on hover, changes the colour. The colour is remembered, and the button on the waiting screen shows a swatch of it.

The remaining visuals are animated scenes. Each explains itself when chosen.

## Configuration

**Configuration** in the top-right corner of **Home** opens the page **Configuration** with the entries **Users**, **Appearance**, **Technical Configuration**, **Backup and restore**, **Re-read the intro**, and **Diagnostics log**.

### Users

The page **Users** lists every user as a button, the current user marked. A click switches to that user and returns to **Home**. **Create new user** starts onboarding for a new user.

### Appearance

The page **Appearance** shows a live preview of a sample reply on the left and the controls on the right. Every change applies at once and is remembered for the current user.

- **Language** offers one button per interface language.
- **Theme** offers the soft themes **light (positive-bias)**, **dark (negative-bias)**, and **pastel (cute-bias 😊)** on the first line, and the pure themes **black on white** and **white on black** on the second. The pure themes use black and white alone for background, text, and buttons.
- **Reading font** offers a category first, **Serif**, **Sans-serif**, or **Legibility**, then the fonts of that category, each button drawn in its own face. **Browser default** leaves the choice to the browser; the other entries are fonts that come with Otis.
- **Code font** offers **Browser default** or a monospace font that comes with Otis, used for code within replies.
- **Text size** offers **Small**, **Medium**, **Large**, and **Jumbo**.
- **Visual representation** offers the portraits and **None**, as in onboarding.

### Technical Configuration

The page **Technical Configuration** holds the two settings that belong to the browser rather than to a user. They are shared by every user in this browser.

- **Anthropic API Key** shows the stored key, masked, with **Test**. **Test** checks the key and stores it on success. The failure messages are those of First startup.
- **Caching** holds the **Prompt caching** selection: **5 minutes**, **1 hour**, or **No caching**. Prompt caching lets Anthropic reuse the unchanged part of a conversation from one turn to the next, which lowers the cost of a turn. The duration is how long that part is kept between turns. Change the setting between conversations.

### Backup and restore

The page **Backup and restore** has two sections.

**Backup**. A backup is one archive of everything Otis stores in this browser: every user with their conversations and settings. **Create backup** hands the archive to the browser as a download named `OTIS_backup_<date>_<time>.zip` and confirms with "Download started:" and the file name. Whether a save dialog opens or the file lands in the downloads folder is the browser's own setting. The API key belongs to the browser and stays as it is through backup and restore.

**Restore**. Restoring replaces everything Otis currently stores in this browser with the contents of a backup. The steps run in this order:

1. **Restore from a backup file…** opens the file picker.
2. The file is checked before anything is asked. A file of another kind is refused with "That file is not an OTIS backup."; a backup made with another version of Otis is refused with "That backup was made with a different version of Otis and cannot be restored."
3. A confirmation names the backup's creation time and states that everything currently stored will be replaced, and that this cannot be undone.
4. On confirmation the page shows "Restoring…", replaces everything, and reloads. Otis comes back at the user and the conversation that were current when the backup was made.

Restoring is also offered at first startup, so a fresh browser can be restored before any key is entered.

### Re-read the intro

**Re-read the intro** shows the welcome text of onboarding again.

### Diagnostics log

**Diagnostics log** opens a full-screen overlay with the heading **Diagnostics log**. `Ctrl+Shift+F` opens the same overlay on any page, even one that failed to display.

The overlay shows the log in a text area. **Copy to clipboard** copies the whole text and confirms with "Copied."; if the browser refuses, it shows "Copying failed — select the text and copy it by hand." **Save to file** hands the text to the browser as a download named `OTIS_diagnostics_log_<date>_<time>.md`. **Close** or `Escape` closes the overlay. An empty log shows "The log is empty."

The log records what Otis did around every turn, including the user's prompts and Otis's replies. It keeps a fixed number of recent entries. Its purpose is to accompany a problem report.

## When something fails

### A failed turn

A turn that fails after **Send** shows a notice in place of the reply, with technical detail beneath it where available. The turn is over; the user writes the next prompt as usual.

- "The model declined to continue this conversation turn. This was decided by the provider's safety system, not by Otis." Sending the identical prompt again yields the same result.
- "Otis's reply was cut off at the length limit."
- "This conversation has outgrown the model's context window. A new conversation is the way forward." The conversation stays readable on the shelf.
- "The reply contained no text."
- "Otis kept using tools past the round limit, so the turn was stopped."
- "This message was sent several times without a reply ever arriving, so the app stopped re-sending it. It can be sent again as a fresh message." This happens when a reply was interrupted several times in a row, for example by repeated reloads while it was being prepared.
- "The request never reached Anthropic — you may be offline, or the network is blocking it."
- "Anthropic rejected the app's access. The API key can be re-checked on the configuration page."
- "Anthropic's service could not handle the request right now (HTTP <status>). Sending again in a moment usually works."
- "The app sent a request Anthropic could not accept — this is a bug in the app, not something re-sending will fix."

### A turn that cannot start

When a turn cannot be sent at all, the waiting screen shows "Otis's thinking was interrupted. Reload to pick it back up." with the reason beneath it, for example "No API key — open Configuration first." A reload sends the turn again.

## Glossary

| Term | Meaning |
|---|---|
| user | One person's profile in this browser: name, language, appearance, visual representation, and their conversations. |
| conversation | One exchange between the user and Otis, started and continued from **Home**. It stays on the shelf and can be continued at any time. |
| turn | One prompt and the reply it receives. |
| prompt | The user's text in a turn. |
| reply | Otis's text in a turn. |
| draft | Prompt text typed but still unsent. Saved automatically and restored on return. |
| the shelf | The list of previous conversations on **Home**. |
| category | A named group of conversations on the shelf. Created by sorting; gone when its last conversation leaves it. |
| unsorted conversation | A conversation without a category. |
| sort | To give a conversation a title, a summary, and a category. |
| thinking visual | A full-screen scene the user may step into while a reply is being prepared. |
| visual representation | The set of images that stands for Otis on the pages. One of several, or none. |
| prompt box | The text field with **Send** in which the user writes a prompt. |
| diagnostics log | Otis's record of its own activity, available for copying and saving. |
| backup | One archive of everything Otis stores in this browser. |
