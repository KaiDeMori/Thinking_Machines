# Welcome

What to read, where things are, what is open, as they stand on 2026-10-29. Wally opens the first things by hand, before any file; this page is for after that.

## What to read

1. `documentation/Terminology.md`: the terms as a table of chapters, two sentences each. Library, Shelf, Shelve, Shelved and Unshelved conversation, Page, Pagemark, Calm tools. "Sort" and "category" are out; some identifiers still carry them.
2. `otis/calm_tools.md`: how Otis uses `calm_md` and `calm_grep`, a man page in the app prompt. The one text Otis learns the tools from; the schemas teach nothing.
3. `scratchpad/claude_API_stric_cheat_sheet.md` and `scratchpad/api_research/programmatic_tool_calling_cheat_sheet.md`: the API facts the tools stand on. The claude-api skill stays out of the window; these exist so it can.
4. `anthropic_experiments/programmatic_tool_calling/README.md`: closed, four runs; a client tool called from the code execution sandbox works from a browser page, and the container id is the whole difference.
5. `notebook/pagemark_idea/pagemarks.md`: Wally's draft of the pagemarks, and the seven points settled from it in talk before a line was written.
6. The hallmark skills, all of the always-load list, calm-code among them: a source file by its functions, one to read. The Conversation page is one function of four hundred lines holding sixteen; read it that way.

## Where things are

- The calm tools: `src/otis/calm_line.ts` parses the raven's line; `src/otis/calm_text.ts` indexes a text by its headings and answers toc, read, find, write, replace and the grep's zooms; `src/otis/calm_text_tools.ts` names a text as `manual`, `person`, `notebook/<title>`, `conversation/<id>` or a URL, and reads it once per turn. Two tools, one string field each, both callers.
- The flow: `src/otis/self_flow_tools.ts`, the tools `self_flow` and `self_flow_mantra`; the prose is `otis/self_flow.md`.
- There is no recall message. Otis reads its read of the person and its notebook through the calm tools; `otis/notebook_stance.md` says so in Otis's voice. A turn's transcript is the prompt and Otis's rounds.
- The write set: `create_turn_write_set` in `src/otis/turn_write_set.ts` reads the notebook, the person information and the history snapshot once per turn and lays the staged writes over that reading. The one cache that stays.
- The tool loop: `drive_tool_loop` in `src/anthropic/anthropic_client_seam.ts` carries the container id to the next request and gives the turn its first round's request size and its round count.
- The context window bar: `src/ui/context_window_bar.ts` and its stylesheet, the artist's tab at the top edge, one span per page, the box on hover; the first child of the Conversation page, an expert element. The turn stores `request_tokens`, `first_round_request_tokens` and `round_count` for it.
- The pagemarks: `src/storage/pagemark_store.ts`, vaulted, keyed by conversation and turn; `src/ui/pagemark.ts`, `pagemark_dialog.ts`, `pagemark_shortcut.ts` (Ctrl+Space); the glyphs in `assets/icons/pagemark_*.svg`; the tab in `src/pagemark_tab/` and `pagemark_tab.html`, opened from the Configuration hub, read-only, fed by `BroadcastChannel`.
- The usage records: an object store, `usage_records`, one record per response; `src/storage/usage_records_store.ts`.
- The page selector: `src/styles/page_selector.css` holds every rule of it; the numbers are padded with figure spaces, the pagemark cell is always there.
- The dev pages: `src/dev/controls_gallery.html` for the small controls, `conversation_mockup.html`, `page_selector_mockup.html`, `pagemark_tab_mockup.html`; each a line in `vite.config.ts`.
- The hall: the seat `haven:/Hall/thing/Hrafnsmal/otis_builder/`, the group `otis_renovation`, the artist a few seats down. Rabenschnack 2.0: one channel per message, markers in the window.

## What is open

- The calm tools and the end of the recall message want real conversations in dev: whether Otis reads the person when a conversation opens, reads a page by its chapters, and writes a chapter instead of a page. The dev database is cleared first; old turns carry old recall messages.
- The library gets a sorting; postponed to the next window, Wally's words first.
- The context window bar's box is done: page total, messages, tools, rounds; the window's percent, used, left.
- The meeting turn carries neither the calm tools nor their layer; whether it should is Wally's call.
- The words still out by the terminology's table: `unsorted`, `category_id`, `unplaced` and their kin stand in about 145 lines of 24 source files, and in Otis-facing text, "Conversation to sort", "to sort now", "can be sorted", "Category: unsorted". A rename pass, with the Otis-facing lines by hand.
- The German and Spanish words I made up: the pagemark dialog and tab, the bar's box. Wally checks.
- The documents say little of the pagemarks, the calm tools and the bar beyond the prompt composition's layer list and the terminology; the manual says nothing. The minimum rule holds until the words settle.
- `Status.md` still says stored personal data exists outside the dev environment and a shape change needs its upgrade path. Installs on Otis 2 number zero; Otis 2.1 is a reboot.
- `next_first_task.md` and `Tasks/the_human_tests/otis_1_backup_restore/` still stand; both outlived their task.
- The calm tools' register: a man page in the technical voice under `otis/`, named as a question, decided by Wally.
- The focus call in the pagemark tab's jump: Chrome switches the page but does not bring Otis to the front; left as it is.
