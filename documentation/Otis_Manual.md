# Otis Manual

## Introduction

This manual describes the pages, controls, and behaviour of Otis.

Conventions used in this manual:

- Labels of buttons, headings, and fields appear as `Label`, spelled exactly as the English interface shows them. The interface is available in several languages. This manual quotes the English labels.
- A path through the pages (including groups) appears as `Configuration → Interface → Appearance`.
- Keys appear as `Key`, key combinations as `Ctrl+Shift+F`. Where `Ctrl` is named, `Cmd` applies on macOS.
- Sentences that appear on screen are quoted verbatim in double quotation marks.

## Overview

Otis is a place for thinking. The person brings a topic and thinks it through together with Otis, in a conversation and at their own pace. The name derives from the Latin *otium*: leisure in the sense of unhurried time free of duties, spent on reflection and study.

Otis is a web page. It is made for a desktop or laptop computer with a keyboard and a mouse, in a recent Firefox or Chrome. Safari works as well.

Otis runs in one tab at a time. A second tab opened in the same browser shows "Otis is open in another tab." and nothing else, until the first tab is closed and the second one reloaded. The pagemarks tab is an exception.

Everything Otis keeps, from conversations to settings, is stored in the browser it runs in. Clearing the browser's site data removes everything; a backup, made under `Configuration → Your data → Backup and restore`, preserves it.

Otis needs an Anthropic API key. It asks for the API key the first time it opens. The API key is stored in the browser. It can be changed later under `Configuration → Under the hood → Technical Configuration`. Usage is billed to the Anthropic account behind the API key. Costs and spending limits are managed in that account.

Beyond the app's own files, the browser talks to Anthropic alone: every request of a conversation goes from the browser directly to Anthropic, and the API key travels only there. Each prompt carries the time it was sent, in the computer's time zone, so Otis knows when it was written. A web search Otis makes runs on Anthropic's servers. Images a reply names are loaded by the browser from their addresses. A document or any other link opens only when the person clicks it.

## Navigation

`Library` is the hub: the page that holds every conversation. Every conversation starts and continues there. `Configuration` is reached from there.

The buttons in the corners of the window keep their corner on every page where they appear.

### Keyboard

- `Enter` in a single-line field, and `Ctrl+Enter` in a multi-line field, press the button that belongs to the field.
- `Enter` alone in a multi-line field inserts a line break.
- `Ctrl+Enter` outside a text field presses `Send` on every page that has one, while `Send` is available and no dialog is open.
- `Enter` presses the button that has the focus. `Show me` has the focus as soon as it appears, so `Enter` shows a ready reply.
- While a reply is being prepared, the key a visual's button shows starts that thinking visual, without `Ctrl`, `Alt`, or `Cmd`. Thinking visuals describes these keys.
- The keys of the visuals do nothing while:
  - a visual is running
  - a dialog is open
  - the diagnostics log is open
- After a reply is shown, and after a turn has failed, the focus is in the prompt box, so typing goes there.
- `Anthropic API Key` shows a long API key over several lines. It takes no line break: `Enter` and `Ctrl+Enter` both press `Test`.
- `Escape`:
  - leaves a thinking visual
  - minimizes the maximized prompt box while typing in it
  - cancels a dialog
  - closes the diagnostics log
- `Ctrl+Space` on the conversation page sets a pagemark on the page shown, or removes the one it has. On macOS, `Ctrl+Space` applies as well.
- `Ctrl+Shift+F` opens the diagnostics log. Diagnostics log describes it.

## First startup

### 1. Language selection

The first time Otis opens in a browser, it asks the person to choose the interface language. Every page after it is in that language. Language describes the interface languages.

### 2. Your API key

Enter the API key under `Anthropic API Key` and press `Test`. A successful test stores the API key. A failed test names the reason.

### 3. Asset loading

Otis then loads its fonts and images. It shows "Loading…" until they are loaded.

### 4. New or returning person

Two buttons are shown:

- `I'm new here` begins onboarding.
- `I have a backup` opens `Restore a backup`, with `Back` to return to this question. Backup and restore describes the restore.

### Reloading during first startup

A reload returns to the step that was open:

- the language page until a language is chosen
- the API key page until a key is stored
- the question until onboarding or a restore has begun

### When the API key becomes invalid

Otis asks for the API key again when Anthropic rejects the stored API key as invalid, for example after it was revoked or has expired. Otis then:

1. removes the stored API key
2. shows "The API key is invalid. This means that this key is no longer accepted by Anthropic. You can re-try your key or enter a new one on the Technical Configuration page." in a dialog
3. opens `Configuration → Under the hood → Technical Configuration`

Until a new API key is stored, that page shows "The previous API key was invalid. This means that this key is no longer accepted by Anthropic. You can re-try your key or enter a new one." under the empty `Anthropic API Key` field, also after a reload or a browser restart.

A successful `Test` shows "Loading…" again. It then returns to where the person was:

- An open conversation comes back with its unsent prompt in the prompt box.
- `Meet Otis` starts again from Otis's first question.

`Library` and `Configuration` appear on this page once onboarding is complete. Through them, conversations and backups are reachable without an API key.

A browser that had Otis before the language page existed and loses its API key sees the language page once, before the API key page.

When the prompt box appears or a reply fails, and Anthropic no longer accepts the stored API key, but Otis cannot confirm that the key is invalid, Otis keeps the API key. It shows "Anthropic no longer accepts the API key stored in Otis. Otis now opens the Technical Configuration page, where you can enter a new API key." in a dialog, once per page load, and opens `Configuration → Under the hood → Technical Configuration`. While that key stays, every failed reply opens the page again. A successful `Test` there returns to `Configuration`.

## Onboarding

Onboarding runs once, at first startup, after `I'm new here`. The steps run in this order:

1. The appearance, under "Hello fellow being!": theme, fonts, and text size, with a live preview.
2. `Visual representation`: the image that stands for Otis, or `None`. A choice moves on at once.
3. The welcome, under "All the time in the world.", left through `Take a seat`.
4. `Meet Otis`.

Onboarding need not complete in one sitting. If the browser is closed during it, the next start resumes at the step that was left open.

### Meet Otis

`Meet Otis` is a short opening conversation. It runs in one go. It has ended once `Continue` appears.

Before that, each of these starts it again from Otis's first question:

- reloading the page
- closing the tab
- closing the browser

The browser asks for confirmation first.

The button `I'd rather not say at the moment.` under Otis's first question ends the meeting with Otis's reply. The button is available until the first `Send`. A first `Send` that fails leaves it gone. A reload brings it back.

At the end of the meeting, Otis writes the person information for the first time. What Otis keeps describes it.

## The library

`Library` holds every previous conversation, on shelves. A shelf exists while at least one conversation is on it, and the conversations without a shelf stand on the shelf `No shelf yet`.

The line `Sorted by` under the heading holds two choices: the key, `last turn` or `start`, and the direction, `newest first` or `oldest first`. One rule orders the whole page: the conversations are sorted inside each shelf, and each shelf takes the place of its first conversation. The date of a row is the moment the key names. The choice is kept.

A click on a shelf's header folds its conversations away and shows their count. `Fold all` beside the heading folds every shelf and reads `Unfold all` once every shelf is folded; a click on a header with `Alt` held does the same. The folds are kept.

A conversation without a title shows the first line of its first prompt as its title, cut short when it is long. Hovering over a row shows the whole title and the summary.

### Deleting a conversation

Deleting a conversation is possible in the library alone. The `×` at the end of its row deletes it, after a confirmation. Its pagemarks are deleted with it. Deleting the last conversation of a shelf deletes the shelf.

## Start a new conversation

`Start new conversation` opens a page of buttons, each phrased as a question. Choosing one sets the conversation's intent. The topic is the person's own. It can go anywhere once the conversation runs.

The prompt box appears once a question is chosen. The button `What have we talked about?` appears once a first conversation is stored.

`Send` without a stored API key shows "No API key stored — open Configuration first." It sends nothing.

The column width chosen with `Wide` and `Narrow` in the bottom-left corner, and the prompt box height chosen with the chevron beneath the box, are remembered. They apply here and on the conversation page.

### The unsent prompt

Text typed into the prompt box is saved as the conversation's unsent prompt:

- one second after typing stops
- again when the page is closed or reloaded

A new conversation is in the library as soon as its first words are typed.

Each conversation keeps its own unsent prompt. Each of these leaves it in place:

- leaving through `Library`
- reading another conversation
- a reload
- a browser restart

The unsent prompt is back in the prompt box when the person returns. It is removed only once the turn that sends it has received its reply.

## The conversation

### One turn at a time

The conversation page shows one turn: a reply, and above it the prompt it answers. The prompt shows in one line, cut short where it does not fit. The chevron at the end of that line shows the whole prompt and hides it again. Every page opens with the prompt in one line.

The arrows and the page number in the top-left corner, under `Library`, page through the turns: the arrows one page at a time, the number opens a list of every page.

In that list, a page with a pagemark shows the pagemark beside the page number. Hovering over such a page shows the pagemark's label, if it has one.

Above the prompt, the page shows the conversation's shelf and, below it, its title. Both are the same on every page. A conversation without a shelf shows `No shelf yet` alone. Hovering over either line names it and shows its whole text.

### Waiting for the reply

`Send` starts the turn. It is available once the prompt box holds text other than spaces and line breaks.

The wait lasts as long as Otis needs. Thinking visuals describes what the page offers meanwhile.

A ready reply waits behind `Show me` until the person presses it.

### Leaving and returning

The person may leave while a reply is being prepared or is ready:

- through `Library`
- by closing the tab
- by closing the browser

On return, the conversation is where it was left. Waiting for the reply describes the ready reply. Leaving through `Library` while a reply is being prepared lets the reply arrive and wait.

While a reply is being prepared, each of these makes the browser ask for confirmation first:

- closing the tab
- closing the browser
- reloading the page

The browser asks because leaving this way discards the reply in preparation. Nothing is requested again on return. The prompt stays in the prompt box, ready to send again.

Leaving through `Library` asks nothing.

### The reply

A reply may begin with one or more blocks set apart from the reply text. Such a block is one of these:

- a report of something that has taken effect
- a text put before the person to look at

Its content says which.

When something fails describes a turn that fails.

### Read aloud

While an OpenAI API key is stored, `Read aloud` stands beneath the reply. A press prepares a reading of the shown reply in the chosen voice: the button waits while the reading is prepared, and the browser's own audio player takes its place when the reading is ready. Nothing plays until you press the player's play control. The player's menu saves the reading as a file.

The voice is generated by OpenAI's speech model; no person spoke it.

Flipping to another turn or leaving the page ends the reading, and Otis keeps no audio. A reading that could not be prepared says so under the button.

### Pagemarking a page

A pagemark is the person's bookmark on a page: a glyph in a colour, and an optional label. A page has at most one pagemark.

`Ctrl+Space` on a page without a pagemark opens the dialog `Pagemark this page`. The arrow keys or the mouse pick a glyph in a colour, and `Enter` or a click moves on to the label field. `Enter` there sets the pagemark, with a short label or with none.

`Ctrl+Space` on a page with a pagemark removes it, without asking. A pagemark cannot be changed: it is removed and set anew.

### Shelving a conversation

`Shelve` in the bottom-left corner, the book above `Wide` and `Narrow`, opens a dialog for the conversation's title, summary, and shelf. The book is tilted and coloured while the conversation has no shelf, and upright once it has one.

It is offered while:

- the conversation has at least one turn whose reply has been shown
- no turn is being prepared or waiting behind `Show me`

On a conversation without a shelf, Otis proposes all three. A shelved conversation opens with its stored values. The proposed title describes the conversation's topic. The proposal is written in the interface language. `Propose again` requests a fresh proposal.

A new shelf name that matches an existing shelf, ignoring case and surplus spaces, selects that shelf.

A conversation can be shelved again at any time.

## What Otis keeps

Otis keeps two things about the person:

- the notebook, a set of named pages
- the person information, Otis's description of the person

Otis writes both itself. Meet Otis describes when Otis first writes the person information. Both are before Otis in every conversation. They are stored in the browser with everything else. Backup and restore describes what a backup includes.

`Configuration → Your data → What Otis keeps` shows both, to read and not to change:

- The notebook's pages stand folded, one per title. A click on a title opens the page.
- The person information stands folded under `What Otis thinks of you`. A click opens it on "This is how Otis describes you to itself. Are you sure you want to read it?" `Show me` then shows the text.

Every fold is closed again after a reload. Changing either is a matter of asking Otis.

## Thinking visuals

The time between `Send` and the ready reply is the time Otis works. For that time Otis offers thinking visuals: full-screen scenes the person may step into meanwhile, to let attention rest or to leave the desk altogether. A visual is optional and chosen anew with every turn.

`Escape` returns from a visual to the waiting screen. The reply goes on being prepared.

When the reply is ready, the scene settles into a rest state. That change is the signal. `Show me` appears within the scene.

### Blank screen

`Blank screen` is the plainest visual: a veil in a single colour over the page. The colour control in the bottom-left corner of the veil changes the colour. The colour is remembered.

### Cloud scenes

The other visuals are cloud scenes over a meadow that grows while the scene runs.

Inside a cloud scene:

- `M` opens and closes the `Meadow` panel.
- `C` opens and closes the `Clouds` panel.

The keys act while no text field has the focus.

While a panel is open:

- the scene stands complete and motionless
- every control applies at once

The meadow returns to its growth when the last panel closes.

`E` shows and hides the expert controls of the panels. The choice is remembered per scene.

The `Clouds` panel carries:

- `Animate 🎬`, which lets the clouds move while a panel is open
- `Respawn 🎲`, which replaces the sky's clouds from the current settings

A 🥵 badge appears in the top-right corner while the scene runs slowly. A click on it explains.

`Natural (WebGL)` needs WebGL. Without it, the scene runs without clouds, under a sentence that says so.

### Keys

Each button of the visuals shows the key that starts it: the letter in bold within its name, or the key in parentheses after a name that does not contain it.

The keys of the buttons that come with Otis are fixed:

- `B` for `Blank screen`
- `C` for `Cartoon`
- `F` for `Fluffy`
- `T` for `Turbulent`
- `G` for `Gooey`
- `N` for `Natural`
- `W` for `Natural (WebGL)`

Saving a style describes the key of a saved style.

### Saving a style

While a panel is open, a panel at the top edge offers `New 🌟`, which saves the current settings as a new style with its own button on the shelf, and `Update 💾`, which appears while the scene runs a saved style and saves the changes to it; its dialog also deletes the style.

A style saved inside a scene takes its key from the field `Hotkey` when it is saved. It has none while the field is empty.

Pressing a key in that field replaces the key it holds; `Backspace` and `Delete` empty it.

The key is one letter or one digit.

`Save` needs a name. It is unavailable while the field holds:

- a key another button uses: the line beneath the field then reads "Already used by" followed by that button's name, such as "Already used by Cartoon."
- any other character: the line then reads "Letters and digits only."

A line too long for the dialog ends in "…". Hovering over it shows the whole line.

The button's image is painted from the settings. `Reroll 🎲` paints it anew.

`Delete` asks for a second press, `Confirm delete`.

## Configuration

`Configuration` is a map of four groups:

- `Interface`: Appearance, Language
- `Help`: Manual, Re-read the intro
- `Your data`: Backup and restore, What Otis keeps, Pagemarks
- `Under the hood`: Technical Configuration, Diagnostics log, and the expert switch

### Appearance

`Configuration → Interface → Appearance` holds, with a live preview, the following settings:

- theme
- reading font
- code font
- text size
- visual representation of Otis

While an OpenAI API key is stored, the page ends with `Voice`: the voice Otis reads aloud in, and `Play a sample` to hear it. In expert mode, `Voice tone prompt` beneath it holds the instructions that shape the delivery; `Reset` brings the authored ones back, and an empty field sends none.

### Language

`Configuration → Interface → Language` holds the interface language:

- `English`
- `Deutsch`
- `Español`

Each button is in its own language. The current one is marked.

A choice applies at once. The page, `Library`, and `Configuration` show in the chosen language. Otis is told the language as well.

### Re-read the intro

`Configuration → Help → Re-read the intro` shows the welcome text of onboarding again.

### Technical Configuration

`Configuration → Under the hood → Technical Configuration` holds the Anthropic API key and, behind a line at the end, the optional OpenAI API key. Its last line names the version of Otis: "Otis version" followed by the number. The version belongs in a problem report.

#### Anthropic API Key

`Anthropic API Key` holds the API key in plain text. `Test` checks and stores it. The field is large enough to show a whole API key at once.

`Test` is available once the field holds a value that begins with `sk-ant-`. Anthropic's answer to `Test` decides everything else.

While the field holds something else, a sentence under it names the problem:

- "This is an OpenAI API key. This field needs an Anthropic API key. Anthropic API keys start with sk-ant-."
- "This is not an Anthropic API key. Anthropic API keys start with sk-ant-."

While the field holds only the first characters of `sk-ant-`, nothing is shown.

#### OpenAI API key

`OpenAI API key` is optional; it makes `Read aloud` available. `Test` checks and stores it, and the page stays. A field emptied and left removes the key. While the field holds an Anthropic API key or a value that is no OpenAI API key, a sentence under it says so.

### Backup and restore

`Configuration → Your data → Backup and restore` holds both operations.

#### Backup

`Create backup` produces one archive of everything Otis stores in this browser except the API key and the diagnostics log: the conversations with their shelves and their pagemarks, the notebook, the person information, the `Meet Otis` conversation, the custom styles, the settings, and Otis's record of its token usage.

The browser receives it as a download.

The archive is a zip of JSON files, one per kind of record. The images of the custom styles are beside them. The archive can therefore be opened and read with ordinary tools.

#### Restore

`Restore from a backup file…` takes a backup archive, deletes everything Otis stores in this browser, and puts the contents of the archive in its place.

The archive is checked completely before anything is replaced. An archive is refused if it:

- is not a backup
- holds a record this version cannot read

On a refusal, everything stored stays exactly as it is.

A backup made by an earlier version of Otis is brought into the shape of this version before it is checked.

After a restore, the page reloads. Otis continues with the restored contents.

The stored API keys remain as they were.

##### Restore a backup

At first startup, the same operation has a page of its own, `Restore a backup`. First startup describes how it is reached. After the restore, Otis continues in the language the backup holds. The API key entered before it stays.

### Pagemarks tab

The pagemarks tab is a second browser tab, opened from `Configuration → Your data → Pagemarks`. On the left, it lists every pagemark under the title of its conversation, with its page number and its label. On the right, it shows the page of the selected pagemark.

`↩` beside a pagemark loads its page in the main Otis tab.

The pagemarks tab changes no pagemark. Setting and removing one is possible on the conversation page alone.

### Manual

`Configuration → Help → Manual` opens this manual in a new browser tab.

### Diagnostics log

The diagnostics log records what Otis did around every turn, without the person's prompts and Otis's replies. It keeps a fixed number of recent entries. Its purpose is to accompany a problem report.

It opens for copying or saving to a file:

- through `Configuration → Under the hood → Diagnostics log`
- with `Ctrl+Shift+F`, on any page and on a halt notice

## Expert mode

Expert mode shows additional controls and readings.
These require pre-existing knowledge about general AI terms and a deeper understanding of how the technology works.

Expert mode is enabled by clicking on `Configuration → Under the hood → I'm an Otis expert` and clicking `I'm an Otis expert` in the following confirmation dialog.
While expert mode is on, the button reads `Just talking`, and a press turns expert mode off without asking.

### The library

A conversation's row shows the cache clock while its cache is warm, and a yellow `⚠` while its `keep-warm` is ticked.

### The conversation

#### Context window bar

The context window bar touches the upper edge of the conversation page, centered.
It holds one segment per page.

Hovering over a segment highlights it and shows the info box of its page, with the page's number and size, `messages`, `tools` and `requests`.

Hovering over an empty space in the bar shows the info box of the context window, with `Window`, `used` and `remaining`.

#### Cache TTL

Beneath the prompt box, beside `Send`, the cache TTL shows as `5m` or `1h`.
A click switches between the two, and `Send` uses the value shown.
It is the same setting as `Configuration → Under the hood → Technical Configuration → Prompt caching`, for every conversation.

#### Cache clock

While the conversation's cache is warm, the cache clock beside the cache TTL shows how much of the TTL is left.

#### Cache keep-warm

The checkbox `keep-warm` beneath the prompt box is set per conversation.
While it is ticked, Otis sends a 0-token request before the cache would go cold.
A yellow `⚠` appears next to `keep-warm` while active.

#### Model

Beneath the prompt box, the conversation's model shows by its name.
Before the first `Send`, it is a dropdown, preset to `Configuration → Under the hood → Technical Configuration → Otis model`.
From the first `Send` on, the model is fixed and shows as a plain label.

### Appearance

#### Cache clock

`Configuration → Interface → Appearance → Cache clock` picks the face of the cache clock:

- the hourglass, whose sand drains as the TTL runs out
- the ring, whose arc grows clockwise as the TTL runs out
- the text, which shows the minutes left

### Technical Configuration

#### Caching

`Prompt caching` holds the cache TTL: `5m` or `1h`.

#### Model

`Otis model` holds the model a new conversation starts with, and `Effort` the reasoning effort.

### Usage

`Configuration → Your data → Usage` appears in expert mode alone.
Its page shows the estimated cost of Otis's token usage, in $: `Total spent`, `Cache savings`, `Relative` and `Requests sent`.
`Without pricing information` counts the requests Otis has no price for, and shows only when there are any.

Beneath, `By conversation` lists the cost of each conversation, the costliest first.
A conversation deleted since shows as `A deleted conversation`.

Until a request is recorded, the page shows "No data yet." instead of the numbers.

## When something fails

### A turn that fails

A turn that fails shows "Otis could not answer this time. Your prompt is still in the box below — send it again whenever you are ready." with a notice beneath it. The notice states what happened and what helps.

The turn is not added to the conversation. Nothing Otis did during it is kept. The prompt stays in the prompt box, ready to send again.

A turn that fails while the person is elsewhere shows its notice once, on return to the conversation.

The technical detail beneath the notice, together with the diagnostics log, belongs in a problem report.

A request that Anthropic answers with an invalid API key (HTTP 401) is handled apart from the other failures. First startup describes what follows.

A valid API key that is denied access to a model or a resource (HTTP 403) is kept. The turn fails with its notice.

### Stored data could not be read

If stored data cannot be read, Otis stops. It replaces the page with "Stored data could not be read". Nothing was written or deleted at that point. Everything Otis stores in this browser is unchanged.

The notice is always in English. The technical detail beneath it names the record and the field that could not be read.

Stored data written under a different database version than this version of Otis uses is not opened: the page is replaced with a notice that names both versions, and nothing is changed.

Report the problem with that technical detail and the diagnostics log, and leave everything as it is in the meantime. Repairing the affected record keeps every conversation, including the ones written since the last backup. The repair requires expert knowledge. Restoring from a backup is the fallback once the repair is ruled out. It deletes everything Otis stored since that backup was made.

## Glossary

| Term | Meaning |
|---|---|
| conversation | One exchange between the person and Otis, started and continued from `Library`. It stays in the library and can be continued at any time. |
| intent | The purpose a conversation is started with. Set by the button chosen under `Start new conversation`. |
| topic | What a conversation is about after a few turns. |
| title | The text that identifies a conversation in the library. The first line of its first prompt until the conversation is shelved; afterwards a description of its topic. |
| turn | One prompt and the reply it receives: one page of the conversation. |
| prompt | The person's text in a turn. |
| reply | Otis's text in a turn. |
| unsent prompt | Prompt text typed into a conversation's prompt box and not yet answered. Saved automatically per conversation and kept until the turn that sends it receives its reply. |
| the library | The list of every previous conversation, under `Library`. |
| sorting | The order of the library: by last turn or by start, newest or oldest first, inside each shelf and across the shelves. |
| notebook | A set of named pages that Otis writes and reads. |
| person information | Otis's description of the person, written by Otis. |
| shelf | A named group of conversations in the library. Created by shelving; gone when its last conversation leaves it. |
| no shelf yet | A conversation without a shelf. |
| shelve | To give a conversation a title, a summary, and a shelf. |
| pagemark | The person's bookmark on a page: a glyph in a colour, and an optional label. |
| pagemarks tab | A second browser tab with every pagemark, by conversation, and the page of the selected one. |
| read aloud | A reading of the shown reply, spoken by a generated voice through the browser's audio player. |
| voice | The voice a reading is spoken in, one of the speech model's, chosen under `Appearance`. |
| thinking visual | A full-screen scene the person may step into while a reply is being prepared. |
| visual representation | The set of images that stands for Otis on the pages. One of several, or none. |
| diagnostics log | Otis's record of its own activity, available for copying and saving. |
| backup | One archive of everything Otis stores in this browser, except the API keys and the diagnostics log. |
| expert mode | A switch under `Configuration` that shows the controls and readings a person who pays for their own API key wants in view. Off by default. |
| `KT` | Kilotokens |
