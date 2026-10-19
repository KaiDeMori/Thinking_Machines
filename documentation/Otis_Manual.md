# Otis Manual

## Introduction

This manual describes the pages, controls, and behaviour of Otis.

Conventions used in this manual:

- Labels of buttons, headings, and fields appear as `Label`, spelled exactly as the English interface shows them. The interface is available in several languages; this manual quotes the English labels.
- A path through the pages appears as `Configuration → Appearance`.
- Keys appear as `Key`, key combinations as `Ctrl+Shift+F`. Where `Ctrl` is named, `Cmd` applies on macOS.
- Sentences that appear on screen are quoted verbatim in double quotation marks.

## Overview

Otis is a place for thinking. The person brings a topic and thinks it through together with Otis, in a conversation and at their own pace. The name derives from the Latin *otium*: leisure in the sense of unhurried time free of duties, spent on reflection and study.

Otis is a web page, made for a desktop or laptop computer with a keyboard and a mouse, in a recent Firefox or Chrome; Safari works as well. It runs in one tab at a time: a second tab opened in the same browser shows "Otis is open in another tab." and nothing else, until the first tab is closed and the second one reloaded. Everything it keeps, from conversations to settings, is stored in the browser it runs in. Clearing the browser's site data removes everything; a backup, made under `Configuration → Backup and restore`, preserves it.

Otis needs an Anthropic API key and asks for it the first time it opens. The API key is stored in the browser and can be changed later under `Configuration → Technical Configuration`. Usage is billed to the Anthropic account behind the API key, where costs and spending limits are managed.

Beyond the app's own files, the browser talks to Anthropic alone: every request of a conversation goes from the browser directly to Anthropic, and the API key travels only there. Each prompt carries the time it was sent, in the computer's time zone, so Otis knows when it was written. A web search Otis makes runs on Anthropic's servers. Images a reply names are loaded by the browser from their addresses. A document or any other link opens only when the person clicks it.

## Navigation

`Home` is the hub. Every conversation starts and continues there, and `Configuration` is reached from there. The buttons in the corners of the window keep their corner on every page where they appear.

Keyboard:

- `Enter` in a single-line field, and `Ctrl+Enter` in a multi-line field, press the button that belongs to the field. `Enter` alone in a multi-line field inserts a line break.
- `Ctrl+Enter` outside a text field presses `Send` on every page that has one, while `Send` is available and no dialog is open.
- `Enter` presses the button that has the focus. `Show me` has the focus as soon as it appears, so `Enter` shows a ready reply.
- While a reply is being prepared, the key a visual's button shows starts that thinking visual, without `Ctrl`, `Alt`, or `Cmd`. The keys do nothing while a visual is running, a dialog is open, or the diagnostics log is open; Thinking visuals describes them.
- After a reply is shown, and after a turn has failed, the focus is in the prompt box, so typing goes there.
- `Anthropic API Key` shows a long API key over several lines but takes no line break: `Enter` and `Ctrl+Enter` both press `Test`.
- `Escape` leaves a thinking visual, minimizes the maximized prompt box while typing in it, cancels a dialog, and closes the diagnostics log.
- `Ctrl+Shift+F` opens the diagnostics log on any page.

## First startup

### 1. Language selection

The first time Otis opens in a browser, it asks the person to choose the interface language. Every page after it is in that language.

The interface languages:

* `English`
* `Deutsch`
* `Español`


### 2. Your API key

Enter the API key under `Anthropic API Key` and press `Test`. A successful test stores the API key; a failed test names the reason.

### 3. Asset loading

Otis then loads its fonts and images, showing "Loading…" until they are loaded.

### 4. New or returning person

Two buttons are shown:

* `I'm new here` begins onboarding.
* `I have a backup` opens `Restore a backup`, with `Back` to return to this question. Backup and restore describes the restore.

### Reloading during first startup

A reload returns to the step that was open: the language page until a language is chosen, the API key page until a key is stored, and the question until onboarding or a restore has begun.

### When the API key becomes invalid

Otis asks for the API key again when Anthropic rejects the stored API key as invalid, for example after it was revoked or has expired. Otis then removes the stored API key, shows "The API key is invalid. This means that this key is no longer accepted by Anthropic. You can re-try your key or enter a new one on the Technical Configuration page." in a dialog, and opens `Configuration → Technical Configuration`. Until a new API key is stored, that page shows "The previous API key was invalid. This means that this key is no longer accepted by Anthropic. You can re-try your key or enter a new one." under the empty `Anthropic API Key` field, also after a reload or a browser restart. A successful `Test` shows "Loading…" again and returns to where the person was: an open conversation comes back with its unsent prompt in the prompt box, and `Meet Otis` starts again from Otis's first question. `Home` and `Configuration` appear on this page once onboarding is complete, so conversations and backups are reachable without an API key. A browser that had Otis before the language page existed and loses its API key sees the language page once, before the API key page.

## Onboarding

Onboarding runs once, at first startup, after `I'm new here`. The steps run in this order:

1. The appearance, under "Hello fellow being!": theme, fonts, and text size, with a live preview.
2. `Visual representation`: the image that stands for Otis, or `None`. A choice moves on at once.
3. The welcome, under "All the time in the world.", left through `Take a seat`.
4. `Meet Otis`.

`Meet Otis` is a short opening conversation. The button `I'd rather not say at the moment.` under Otis's first question ends it with Otis's reply. The button is available until the first `Send`; a first `Send` that fails leaves it gone, and a reload brings the meeting back to its first question with the button. At the end of the meeting Otis writes the person information for the first time; What Otis keeps describes it.

`Meet Otis` runs in one go and has ended once `Continue` appears. Reloading the page, closing the tab, or closing the browser before that starts it again from Otis's first question, and the browser asks for confirmation first.

Onboarding need not complete in one sitting. If the browser is closed during it, the next start resumes at the step that was left open.

## Home

`Home` holds the shelf of previous conversations: sorted conversations grouped by category, oldest first within a category, and unsorted conversations under `Unsorted`, newest first. Positions follow the order of creation; nothing reorders a conversation by activity. A category exists while at least one conversation is in it. A click on a category's header folds its conversations away and shows their count, and the fold is remembered. An unsorted conversation shows the first line of its first prompt as its title, cut short when it is long; hovering over a row shows the whole title and the summary.

Deleting a conversation is possible here alone, through the `×` at the end of its row, after a confirmation. Deleting the last conversation of a category deletes the category.

## Starting a conversation

`Start new conversation` opens a page of buttons, each phrased as a question. Choosing one sets the conversation's intent; the topic is the person's own and can go anywhere once the conversation runs. The prompt box appears once a question is chosen. The button `What have we talked about?` appears once a first conversation is stored.

Text typed into the prompt box is saved as the conversation's unsent prompt one second after typing stops, and again when the page is closed or reloaded. A new conversation is on the shelf as soon as its first words are typed. Each conversation keeps its own unsent prompt: leaving through `Home`, reading another conversation, a reload, and a browser restart all leave it in place, and it is back in the prompt box when the person returns. It is removed only once the turn that sends it has received its reply. `Send` without a stored API key shows "No API key stored — open Configuration first." and sends nothing.

The column width chosen with `Wide` and `Narrow` in the bottom-left corner, and the prompt box height chosen with the chevron beneath the box, are remembered and apply here and on the conversation page.

## The conversation

### One turn at a time

The conversation page shows one turn: a reply, and above it the prompt it answers, in one line cut short where it does not fit. The chevron at the end of that line shows the whole prompt and hides it again; every page opens with the prompt in one line. The flip controls page through the turns. Above the flip controls, the page shows the conversation's category and, below it, its title, the same on every page; an unsorted conversation shows `Unsorted` alone. Hovering over either line names it and shows its whole text.

### Waiting for the reply

`Send` starts the turn. It is available once the prompt box holds text other than spaces and line breaks. The wait lasts as long as Otis needs, and the page offers the thinking visuals meanwhile. A ready reply waits behind `Show me` until the person presses it.

### Leaving and returning

The person may leave while a reply is being prepared or is ready: through `Home`, by closing the tab, or by closing the browser. On return the conversation is where it was left. A ready reply waits behind `Show me`. Leaving through `Home` while a reply is being prepared lets the reply arrive and wait.

While a reply is being prepared, closing the tab, closing the browser, and reloading the page each make the browser ask for confirmation first, because leaving discards the reply in preparation. Nothing is requested again on return; the prompt is still in the prompt box, ready to send again. Leaving through `Home` asks nothing.

### The reply

A reply may begin with one or more blocks set apart from the reply text. Such a block is either a report of something that has already taken effect or a text put before the person to look at, and its content says which.

A turn that fails is not added to the conversation; When something fails describes what it shows.

### Sorting a conversation

`Sort conversation` in the top-right corner opens a dialog for the conversation's title, summary, and category. It is offered while the conversation has at least one turn whose reply has been shown and no turn is being prepared or waiting behind `Show me`. On an unsorted conversation Otis proposes all three; a sorted conversation opens with its stored values. The proposed title describes the conversation's topic. The proposal is written in the interface language. `Propose again` requests a fresh proposal. A new category name that matches an existing category, ignoring case and surplus spaces, selects that category. A conversation can be sorted again at any time.

## What Otis keeps

Otis keeps two things about the person: the notebook, a set of named pages, and the person information, Otis's description of the person. Otis writes both itself, the person information for the first time at the end of `Meet Otis`, and both are before Otis in every conversation. They are stored in the browser with everything else, and a backup includes them.

`Configuration → What Otis keeps` shows both, to read and not to change. The notebook's pages stand folded, one per title; a click on a title opens the page. The person information stands folded under `What Otis thinks of you`; a click opens it on "This is how Otis describes you to itself. Are you sure you want to read it?" and `Show me` shows the text. Every fold is closed again after a reload. Changing either is a matter of asking Otis.

## Thinking visuals

The time between `Send` and the ready reply is the time Otis works. For that time Otis offers thinking visuals: full-screen scenes the person may step into meanwhile, to let attention rest or to leave the desk altogether. A visual is optional and chosen anew with every turn.

`Escape` returns from a visual to the waiting screen, and the reply goes on being prepared. When the reply is ready, the scene settles into a rest state; that change is the signal, and `Show me` appears within the scene.

`Blank screen` is the plainest visual: a veil in a single colour over the page. The colour control in the bottom-left corner of the veil changes the colour, and the colour is remembered.

The other visuals are cloud scenes over a meadow that grows while the scene runs. Inside a cloud scene, `M` opens and closes the `Meadow` panel and `C` the `Clouds` panel; the keys act while no text field has the focus. While a panel is open, the scene stands complete and still, every control applies at once, and the meadow returns to its growth when the last panel closes. `E` shows and hides the expert controls of the panels; the choice is remembered per scene. The `Clouds` panel carries `Animate 🎬`, which lets the clouds move while a panel is open, and `Respawn 🎲`, which replaces the sky's clouds from the current settings. While a panel is open, a panel at the top edge offers `New 🌟`, which saves the current settings as a new style with its own button on the shelf, and `Update 💾`, which appears while the scene runs a saved style and saves the changes to it; its dialog also deletes the style. A 🥵 badge in the top-right corner appears while the scene runs slowly, and a click on it explains. `Natural (WebGL)` needs WebGL; without it the scene runs without clouds, under a sentence that says so.

Each button of the visuals shows the key that starts it: the letter in bold within its name, or the key in parentheses after a name that does not contain it. The keys of the buttons that come with Otis are fixed: `B` for `Blank screen`, `C` for `Cartoon`, `F` for `Fluffy`, `T` for `Turbulent`, `G` for `Gooey`, `N` for `Natural`, and `W` for `Natural (WebGL)`. A style saved inside a scene takes its key from the field `Hotkey` when it is saved, or has none while the field is empty. Pressing a key in that field replaces the key it holds; `Backspace` and `Delete` empty it. The key is one letter or one digit. `Save` needs a name and is unavailable while the field holds a key another button already uses or any other character; the line beneath the field then reads "Already used by" followed by that button's name, such as "Already used by Cartoon.", or "Letters and digits only.". A line too long for the dialog ends in "…"; hovering over it shows the whole line. The button's image is painted from the settings, and `Reroll 🎲` paints it anew. `Delete` asks for a second press, `Confirm delete`.

## Configuration

### Appearance

`Configuration → Appearance` holds, with a live preview, the following settings:

- theme
- reading font
- code font
- text size
- visual representation of Otis

### Language

`Configuration → Language` holds the interface language: `English`, `Deutsch`, or `Español`, each button in its own language, with the current one marked. A choice applies at once: the page, `Home`, and `Configuration` show in the chosen language, and Otis is told the language as well.

### Re-read the intro

`Configuration → Re-read the intro` shows the welcome text of onboarding again.

### Technical Configuration

`Configuration → Technical Configuration` holds the API key and the prompt caching setting. Its last line names the version of Otis, "Otis version" followed by the number, which belongs in a problem report.

`Anthropic API Key` holds the API key in plain text, with `Test` to check and store it. The field is large enough to show a whole API key at once. `Test` is available once the field holds a value that begins with `sk-ant-`; Anthropic's answer to `Test` decides everything else.

While the field holds something else, a sentence under it names the problem:

- "This is an OpenAI API key. This field needs an Anthropic API key. Anthropic API keys start with sk-ant-."
- "This is not an Anthropic API key. Anthropic API keys start with sk-ant-."

While the field holds only the first characters of `sk-ant-`, nothing is shown.

`Prompt caching` selects Anthropic's prompt caching for every conversation in this browser: `5 minutes`, `1 hour`, or `No caching`. A change applies from the next turn on. Anthropic's documentation describes the mechanism and its pricing.

### Backup and restore

`Configuration → Backup and restore` holds both operations.

#### Backup

`Create backup` produces one archive of everything Otis stores in this browser except the API key and the diagnostics log: the conversations with their categories, the notebook, the person information, the `Meet Otis` conversation, the custom styles, the settings, and Otis's record of its token usage. The browser receives it as a download. The archive is a zip of JSON files, one per kind of record, with the images of the custom styles beside them, so it can be opened and read with ordinary tools.

#### Restore

`Restore from a backup file…` takes a backup archive, deletes everything Otis stores in this browser, and puts the contents of the archive in its place. The archive is checked completely before anything is replaced: an archive that is not a backup, was made by a different version of Otis, or holds a record this version cannot read is refused, and everything stored stays exactly as it is. The page then reloads and Otis continues with the restored contents. The stored API key remains as it was.

At first startup, `I have a backup` opens the same operation on a page of its own, `Restore a backup`, with `Back` to return to the question. After the restore, Otis continues in the language the backup holds, and the API key entered before it stays.

A backup made with the earlier Otis, the one with names, is restored the same way. When it holds several people, the page asks whose data to restore. Before the overwrite question, the page lists what is not carried over: the name, since Otis keeps none; everything of the other people; a prompt typed and never sent; and, per conversation, the turns that never received a reply or ended in a failure. A conversation whose starting question no longer exists continues from `What do you want to discuss?`. Everything else crosses whole: the conversations with their categories, the notebook, the person information, the `Meet Otis` conversation, the custom styles, the settings, and the record of token usage.

### Manual

`Configuration → Manual` opens this manual in a new browser tab.

### Diagnostics log

The diagnostics log records what Otis did around every turn, without the person's prompts and Otis's replies. It keeps a fixed number of recent entries. Its purpose is to accompany a problem report. `Configuration → Diagnostics log`, or `Ctrl+Shift+F` on any page and on a halt notice, opens it for copying or saving to a file.

## When something fails

A turn that fails shows "Otis could not answer this time. Your prompt is still in the box below — send it again whenever you are ready." with a notice beneath it. The notice states what happened and what helps. The turn is not added to the conversation, and nothing Otis did during it is kept; the prompt stays in the prompt box, ready to send again. A turn that fails while the person is elsewhere shows its notice once, on return to the conversation. The technical detail beneath the notice, together with the diagnostics log, belongs in a problem report.

A request that Anthropic answers with an invalid API key (HTTP 401) is handled apart from the other failures; First startup describes what follows. A valid API key that is denied access to a model or a resource (HTTP 403) is kept, and the turn fails with its notice.

If stored data cannot be read, Otis stops and replaces the page with "Stored data could not be read". Nothing was written or deleted at that point, and everything Otis stores in this browser is unchanged. The notice is always in English, and the technical detail beneath it names the record and the field that could not be read. Stored data written under a different database version than this version of Otis uses is not opened: the page is replaced with a notice that names both versions, and nothing is changed.

Report the problem with that technical detail and the diagnostics log, and leave everything as it is in the meantime. Repairing the affected record keeps every conversation, including the ones written since the last backup, and requires expert knowledge. Restoring from a backup is the fallback once the repair is ruled out: it deletes everything Otis stored since that backup was made.

## Glossary

| Term | Meaning |
|---|---|
| conversation | One exchange between the person and Otis, started and continued from `Home`. It stays on the shelf and can be continued at any time. |
| intent | The purpose a conversation is started with. Set by the button chosen under `Start new conversation`. |
| topic | What a conversation is about after a few turns. |
| title | The text that identifies a conversation on the shelf. The first line of its first prompt until the conversation is sorted; afterwards a description of its topic. |
| turn | One prompt and the reply it receives. |
| prompt | The person's text in a turn. |
| reply | Otis's text in a turn. |
| unsent prompt | Prompt text typed into a conversation's prompt box and not yet answered. Saved automatically per conversation and kept until the turn that sends it receives its reply. |
| the shelf | The list of previous conversations on `Home`. |
| notebook | A set of named pages that Otis writes and reads. |
| person information | Otis's description of the person, written by Otis. |
| category | A named group of conversations on the shelf. Created by sorting; gone when its last conversation leaves it. |
| unsorted conversation | A conversation without a category. |
| sort | To give a conversation a title, a summary, and a category. |
| thinking visual | A full-screen scene the person may step into while a reply is being prepared. |
| visual representation | The set of images that stands for Otis on the pages. One of several, or none. |
| diagnostics log | Otis's record of its own activity, available for copying and saving. |
| backup | One archive of everything Otis stores in this browser, except the API key and the diagnostics log. |
