# Welcome

The doors, in order, as they stand on 2026-11-01. Wally opens the first things by hand, before any file; this page is for after that.

## What to read

1. `documentation/INDEX.md`, then `documentation/experience/application_flow.md`: the map, and the shape every rewritten page follows, decisions with their reasons, one line each.
2. `documentation/Terminology.md`: one word for one thing. "Sort" is the library's order; a shelf is a `category` in the code; "pagemark" is an Eigenwort.
3. `Tasks/Notes/Feature_pile/read_aloud.md`: Read aloud as built, on one page.
4. `documentation/re-doc_file_list.md`: which pages are rewritten, which are not, and who holds which.
5. The hallmark skills, all of the always-load list, before the first file of the day.

## Where things are

- Read aloud: `src/openai/` is the speech provider, `src/read_aloud/` the spoken text, the halving, the reading, the slot; `src/feature_availability.ts` the one map; the tone prompt's default in `otis/read_aloud/voice_tone_prompt.md`.
- The library's sorting: `src/conversation_history/library_sort.ts` and `sort_library` in `shelf.ts`; the preferences in `src/storage/preference_store.ts`.
- The hub's groups: `src/pages/config_hub_page.ts`; the hub goes wide through the router.
- The hall: the seat `haven:/Hall/thing/Hrafnsmal/otis_builder/`, the group `otis_art` for art, the artist and the hallmaster a few seats down. Implementation is talked in the pane, not in the hall.

## What is open

- The manual, `documentation/Otis_Manual.md`: the library's order, Read aloud with the sentence that the voice is generated, the OpenAI key, the voice and the tone prompt on Appearance, the hub's groups. Wally's words.
- The German and Spanish strings of this window, Wally checks.
- L may have answered the message about OctOpus; the message and who she is are in `message_to_L.md`, beside this page.
