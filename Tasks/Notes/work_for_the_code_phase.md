# Work for the code phase

The differences between the user's answers and the code, found while the documentation was rewritten by `prompts/Code_to_documentation_workflow.blueprint.md`. The documents state the answers; the code follows them in the code phase. Each line names the document whose rewrite decided it.

## Behaviour

- One file under `src/pages/onboarding/` sequences the onboarding steps; today each step module navigates to the next one itself. — `documentation/onboarding/onboarding.md`
- The re-read welcome page gets a way back to the Configuration page; decided together with the sequencing above. — `documentation/onboarding/onboarding.md`
- The usage ledger `otis_dio_usage_records` resets when a different API key is stored, since usage is billed per key. — `documentation/onboarding/meet_otis.md`
- The restore rejects an archive whose onboarding is unfinished; for an Otis 1 archive holding several persons the check applies to the selected person. — `documentation/onboarding/meet_otis.md`
- The unvaulted JSON entries `otis_dio_expert_world_ids` and `otis_dio_folded_categories` fall back to their defaults when malformed; today `read_JSON_entry` halts on them, and the seam has no unvaulted read for JSON entries. — `Tasks/Notes/data_vaulting_map.md`
- The meeting turn composes the realm bundle without the online realm and its tools; today it composes `realm_tool_bundle`, which carries them. — `documentation/otis/prompt_composition.md`, `documentation/otis/realms/realms.md`
- `usage_report` and `list_conversations` read stored data directly, like the dump helpers, and reach neither the seam nor the halt handler. — `documentation/platform/technology.md`
- The conversation turn writes its log outcome after the commit, and writes one on the early return for a missing conversation and on the caught failure. — `documentation/platform/technology.md`
- `fill_template` leaves a placeholder untouched when the values object has no own property of that name; today `name in values` also matches inherited members. — `documentation/otis/string_templating.md`
- `world_has_thumbnail` is deleted; it has no caller. — `documentation/experience/cloud_worlds.md`
- The read-tool caps of the conversation history are tuned in the browser. — `documentation/experience/conversation_history.md`

## Renames, when their lines are touched anyway

- `sort_conversation`, `sorted_at`, `conversation_history_sort`, `sort_proposal`: the act is taxonomizing. — `documentation/Terminology.md`
- `shipped_cloud_modes` beside `shipped_fractal_styles`: the word is style. — `documentation/experience/cloud_worlds.md`
