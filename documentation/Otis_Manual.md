# Otis Manual

## Introduction

This manual describes the pages, controls, and behaviour of Otis.

Conventions used in this manual:

- Labels of buttons, headings, and fields appear as `Label`, spelled exactly as the English interface shows them. The interface is available in several languages; this manual quotes the English labels.
- A path through the pages appears as `Configuration → Users`.
- Keys appear as `Key`, key combinations as `Ctrl+Shift+F`. Where `Ctrl` is named, `Cmd` applies on macOS.
- Sentences that appear on screen are quoted verbatim in double quotation marks.

## Overview

Otis is a place for thinking. The user brings a topic and thinks it through together with Otis, in a conversation and at their own pace. The name derives from the Latin *otium*: leisure in the sense of unhurried time free of duties, spent on reflection and study.

Otis is a web page, developed and tested in Firefox. Everything it keeps, from users and conversations to settings, is stored in the browser it runs in. Clearing the browser's site data removes everything; a backup, made under `Configuration → Backup and restore`, preserves it.

Several people can share one browser. Each is a separate user with their own conversations, and all users of the browser share the settings. Users are switched under `Configuration → Users`.

Otis needs an Anthropic API key and asks for it the first time it opens. The API key is stored in the browser and can be changed later under `Configuration → Technical Configuration`. Usage is billed to the Anthropic account behind the API key, where costs and spending limits are managed.

## Navigation

`Home` is the hub. Every conversation starts and continues there, and `Configuration` is reached from there. The buttons in the corners of the window keep their corner on every page where they appear.

Keyboard:

- `Enter` in a single-line field activates the field's button.
- `Ctrl+Enter` in a multi-line field sends it. `Enter` alone inserts a line break.
- `Ctrl+Enter` outside a text field presses `Send` on every page that has one, while `Send` is available and no dialog is open.
- `Enter` presses the button that has the focus. `Show me` has the focus as soon as it appears, so `Enter` shows a ready reply.
- While a reply is being prepared, the key a visual's button shows starts that thinking visual, without `Ctrl`, `Alt`, or `Cmd`. The keys do nothing while a visual is running or the diagnostics log is open; Thinking visuals describes them.
- After a reply is shown, and after a turn has failed, the focus is in the prompt box, so typing goes there.
- `Anthropic API Key` shows a long API key over several lines but takes no line break: `Enter` and `Ctrl+Enter` both press `Test`.
- `Escape` leaves a thinking visual, minimizes a maximized prompt box, cancels a dialog, and closes the diagnostics log.
- `Ctrl+Shift+F` opens the diagnostics log on any page.

## First startup

The first time Otis opens in a browser, it asks for the API key. The steps run in this order:

1. Enter the API key under `Anthropic API Key` and press `Test`. A successful test stores the API key; a failed test names the reason.
2. Otis fetches its fonts and images once, showing "Loading…".
3. Onboarding of the first user begins.

The section `Restore a backup` on this page is present while no user exists, so a backup can be restored before any API key is entered. The page then reloads and asks for the API key. The API key is never exported to a backup file.

Otis asks for the API key again when Anthropic rejects the stored API key as invalid, for example after it was revoked or has expired. Otis then removes the stored API key, shows "The API key is invalid. This means that this key is no longer accepted by Anthropic. You can re-try your key or enter a new one on the Technical Configuration page." in a dialog, and opens `Configuration → Technical Configuration`. Until a new API key is stored, that page shows "The previous API key was invalid. This means that this key is no longer accepted by Anthropic. You can re-try your key or enter a new one." under the empty `Anthropic API Key` field, also after a reload or a browser restart. A successful `Test` returns to where the user was: an open conversation comes back with its unsent prompt in the prompt box, and `Meet Otis` starts again from Otis's first question. During onboarding the page offers neither `Home` nor `Configuration`; after onboarding it offers both, so conversations and backups are reachable without an API key.

## Onboarding

Onboarding creates one user. It runs at first startup and every time a new user is created through `Configuration → Users → Create new user`. The steps run in this order:

1. `Language`
2. `Appearance`
3. `Username`
4. `Visual representation`
5. `Welcome`
6. `Meet Otis`

`Meet Otis` is a short opening conversation. The button `I'd rather not say at the moment.` under Otis's first question ends it with Otis's reply. The button is available until the first `Send`.

`Meet Otis` runs in one go and has ended once `Continue` appears. Reloading the page, closing the tab, or closing the browser before that starts it again from Otis's first question, and the browser asks for confirmation first.

Onboarding need not complete in one sitting. If the browser is closed after the username step, the next start resumes at the step that was left open. Onboarding closed before the username step starts over from `Language`.

## Home

`Home` holds the shelf of previous conversations, sorted conversations grouped by category and unsorted conversations under `Unsorted`. A category exists while at least one conversation is in it. An unsorted conversation shows the first line of its first prompt as its title; hovering over a row shows the whole title and the summary.

Deleting a conversation is possible here alone, through the `×` at the end of its row.

## Starting a conversation

`Start new conversation` opens a page of buttons, each phrased as a question. Choosing one sets the conversation's intent; the topic is the user's own and can go anywhere once the conversation runs. Some buttons appear after the user has used Otis for a while.

Text typed into the prompt box is saved as the conversation's unsent prompt one second after typing stops, and again when the page is closed or reloaded. A new conversation is on the shelf as soon as its first words are typed. Each conversation keeps its own unsent prompt: leaving through `Home`, reading another conversation, a reload, and a browser restart all leave it in place, and it is back in the prompt box when the user returns. It is removed only once the turn that sends it has received its reply.

## The conversation

### One turn at a time

The conversation page shows one turn: a reply, and above it the prompt it answers, in one line cut short where it does not fit. The chevron at the end of that line shows the whole prompt and hides it again; every page opens with the prompt in one line. The flip controls page through the turns. Above the flip controls, the page shows the conversation's category and, below it, its title, the same on every page; an unsorted conversation shows `Unsorted` alone. Hovering over either line names it and shows its whole text.

### Waiting for the reply

`Send` starts the turn. It is available once the prompt box holds text other than spaces and line breaks. The wait lasts as long as Otis needs, and the page offers the thinking visuals meanwhile. A ready reply waits behind `Show me` until the user presses it.

### Leaving and returning

The user may leave while a reply is being prepared or is ready: through `Home`, by closing the tab, or by closing the browser. On return the conversation is where it was left. A ready reply waits behind `Show me`. Leaving through `Home` while a reply is being prepared lets the reply arrive and wait.

While a reply is being prepared, closing the tab, closing the browser, and reloading the page each make the browser ask for confirmation first, because leaving discards the reply in preparation. Nothing is requested again on return; the prompt is still in the prompt box, ready to send again. Leaving through `Home` asks nothing.

### The reply

A reply may begin with one or more blocks set apart from the reply text. Such a block reports an action that has already taken effect; its content says what happened.

A turn that fails is not added to the conversation; When something fails describes what it shows.

### Sorting a conversation

`Sort conversation` in the top-right corner opens a dialog for the conversation's title, summary, and category. On an unsorted conversation Otis proposes all three; a sorted conversation opens with its stored values. The proposed title describes the conversation's topic. The proposal is written in the interface language. `Propose again` requests a fresh proposal. A new category name that matches an existing category, ignoring case and surplus spaces, selects that category. A conversation can be sorted again at any time.

## Thinking visuals

The time between `Send` and the ready reply is the time Otis works. For that time Otis offers thinking visuals: full-screen scenes the user may step into meanwhile, to let attention rest or to leave the desk altogether. A visual is optional and chosen anew with every turn.

`Escape` returns from a visual to the waiting screen while the reply is still being prepared. When the reply is ready, the scene settles into a rest state; that change is the signal, and `Show me` appears within the scene.

`Blank screen` is the plainest visual: a veil in a single colour over the page. The colour control in the bottom-left corner of the veil changes the colour. The remaining visuals are animated scenes; each explains itself when chosen.

Each button of the visuals shows the key that starts it: the letter in bold within its name, or the key in parentheses after a name that does not contain it. The keys of the buttons that come with Otis are fixed: `B` for `Blank screen`, `C` for `Cartoon`, `F` for `Fluffy`, `T` for `Turbulent`, `G` for `Gooey`, `N` for `Natural`, and `W` for `Natural (WebGL)`. A style saved inside a scene takes its key from the field `Hotkey` when it is saved, or has none while the field is empty. Pressing a key in that field replaces the key it holds; `Backspace` and `Delete` empty it. The key is one letter or one digit. `Save` is unavailable while the field holds a key another button already uses or any other character; the field then has a red border, and the line beneath it reads "Already used by" followed by that button's name, such as "Already used by Cartoon.", or "Letters and digits only.". A line too long for the dialog ends in "…"; hovering over it shows the whole line.

## Configuration

### Users

`Configuration → Users` switches between the users of this browser and creates new ones. The `×` at the end of a row deletes that user, with all their conversations, after a confirmation. Deletion cannot be undone; a backup made beforehand still holds the user. Deleting the current user switches to another user, or starts onboarding when no user is left.

### Appearance

`Configuration → Appearance` holds, with a live preview, the current user's username and the following settings, which all users of the browser share:

- interface language
- theme
- reading font
- code font
- text size
- visual representation of Otis

The username is the one shown under `Configuration → Users`.

### Technical Configuration

`Configuration → Technical Configuration` holds the settings shared by every user of this browser.

`Anthropic API Key` holds the API key in plain text, with `Test` to check and store it. The field is large enough to show a whole API key at once. `Test` is available once the field holds a value that begins with `sk-ant-` and has 108 characters; Anthropic's answer to `Test` decides everything else.

While the field holds something else, a sentence under it names the problem, and the field's border takes the theme's warning colour:

- "This is an OpenAI API key. This field needs an Anthropic API key. Anthropic API keys start with sk-ant-."
- "This is not an Anthropic API key. Anthropic API keys start with sk-ant-."
- "The API key has the wrong length. An Anthropic API key has 108 characters. Make sure you copy all characters."

While the field holds only the first characters of `sk-ant-`, nothing is shown.

`Prompt caching` selects Anthropic's prompt caching for every conversation in this browser. Anthropic's documentation describes the mechanism and its pricing. The default suits ordinary use; users familiar with prompt caching may adjust it at any time.

### Backup and restore

`Configuration → Backup and restore` holds both operations.

#### Backup

`Create backup` produces one archive of every user with their conversations, and of the settings. The browser receives it as a download. The API key is **not** included in the resulting archive.

#### Restore

`Restore from a backup file…` takes a backup archive, deletes all existing users with their conversations, and the settings, and puts the users and settings from the archive in their place. The archive is checked completely before anything is replaced: an archive that is not a backup, was made by a different version of Otis, or holds a record this version cannot read is refused, and the existing users, conversations and settings stay exactly as they are. The page then reloads and Otis comes back at the user and the conversation that were current when the backup was made. The stored API key remains as it was.

### Manual

`Configuration → Manual` opens this manual in a new browser tab.

### Diagnostics log

The diagnostics log records what Otis did around every turn, including the user's prompts and Otis's replies. It keeps a fixed number of recent entries. Its purpose is to accompany a problem report. `Configuration → Diagnostics log`, or `Ctrl+Shift+F` on any page, opens it for copying or saving to a file.

## When something fails

A turn that fails shows "Otis could not answer this time. Your prompt is still in the box below — send it again whenever you are ready." with a notice beneath it. The notice states what happened and what helps. The turn is not added to the conversation, and nothing Otis did during it is kept; the prompt stays in the prompt box, ready to send again. A turn that fails while the user is elsewhere shows its notice once, on return to the conversation. The technical detail beneath the notice, together with the diagnostics log, belongs in a problem report.

A request that Anthropic answers with an invalid API key (HTTP 401) is handled apart from the other failures; First startup describes what follows. A valid API key that is denied access to a model or a resource (HTTP 403) is kept, and the turn fails with its notice.

Some stored turns show a notice in place of a reply. They record a failure and are part of their conversation.

If stored data cannot be read, Otis stops and replaces the page with "Stored data could not be read". Nothing was written or deleted at that point, and everything Otis stores in this browser is unchanged. The notice is always in English, and the technical detail beneath it names the record and the field that could not be read.

Report the problem with that technical detail and the diagnostics log, and leave everything as it is in the meantime. Repairing the affected record keeps every conversation, including the ones written since the last backup, and requires expert knowledge. Restoring from a backup is the fallback once the repair is ruled out: it deletes everything Otis stored since that backup was made.

## Glossary

| Term | Meaning |
|---|---|
| user | One person's profile in this browser: username and their conversations. |
| conversation | One exchange between the user and Otis, started and continued from `Home`. It stays on the shelf and can be continued at any time. |
| intent | The purpose a conversation is started with. Set by the button chosen under `Start new conversation`. |
| topic | What a conversation is about after a few turns. |
| title | The text that identifies a conversation on the shelf. The first line of its first prompt until the conversation is sorted; afterwards a description of its topic. |
| turn | One prompt and the reply it receives. |
| prompt | The user's text in a turn. |
| reply | Otis's text in a turn. |
| unsent prompt | Prompt text typed into a conversation's prompt box and not yet answered. Saved automatically per conversation and kept until the turn that sends it receives its reply. |
| the shelf | The list of previous conversations on `Home`. |
| category | A named group of conversations on the shelf. Created by sorting; gone when its last conversation leaves it. |
| unsorted conversation | A conversation without a category. |
| sort | To give a conversation a title, a summary, and a category. |
| thinking visual | A full-screen scene the user may step into while a reply is being prepared. |
| visual representation | The set of images that stands for Otis on the pages. One of several, or none. |
| diagnostics log | Otis's record of its own activity, available for copying and saving. |
| backup | One archive of everything Otis stores in this browser. |
