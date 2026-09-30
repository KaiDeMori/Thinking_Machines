# Documentation rewrite — code phase

The differences between the rewritten documentation and the code, decided during the rewrite. The documentation states the target, and the code follows it in the code phase of `prompts/Code_to_documentation_workflow.blueprint.md`.

## Realms

Every realm is reachable on every conversation turn.

- `otis/realms/dynamic/clouds_in_the_sky.realm.md` moves into `otis/realms/`.
- `dynamic_realm_files`, `dynamic_realm_registry`, and `clouds_realm_tool_bundle` in `src/otis/realm_tools.ts` are deleted, with their comment.
- `realm_bundle_for_turn` in `src/otis/conversation_turn.ts` is deleted; every conversation turn composes `realm_tool_bundle`.

## The meeting turn

The meeting turn composes the realm bundle without the online realm, so it carries neither `web_search` nor `web_fetch`. `src/pages/onboarding/meet_otis_step.ts` composes `realm_tool_bundle`, which includes both.

## The watch-time counter

Deleted, with everything it feeds:

- `src/storage/watch_time_by_world_store.ts` and its key `otis_dio_watch_time_by_world`.
- `on_visual_watched` and `Visual_watched_event` in `src/thinking_visuals/thinking_visual_overlay.ts`, and their wiring in `src/pages/conversation_page.ts`.

## The clouds intent

Deleted:

- `otis/intents/clouds_in_the_sky.intent.md`.
- `clouds_in_the_sky_intent` and the member `"clouds_in_the_sky"` of `Intent_id` in `src/otis/otis_prose_layers.ts`.
- Its entry in `dynamic_intents`, with `cloud_world_ids` and `cloud_watch_threshold_ms`, in `src/otis/dynamic_intents.ts`.
- `intent_questions.clouds_in_the_sky` in the catalogs under `src/localisation/`.

## Renames

- `shipped_cloud_modes` and `Cloud_mode_preset` in `src/thinking_visuals/visuals/clouds_in_the_sky.ts` become `shipped_cloud_styles` and `Cloud_style_preset`, like `shipped_fractal_styles`.
- `apply_mode` in `src/thinking_visuals/panels/world_panels.ts`, and the comment "Every world opens in friendly mode by default" in `src/storage/preference_store.ts`, are named after the expert controls. The names are open.
- `author_mode_active` and `on_author_mode_change`, in `world_panels.ts` and the cloud worlds, are named after the state while a settings panel is open and the person can edit the Settings. The names are open.
- `dynamic_intents`, `Dynamic_intent`, and `earned_intents_to_show` in `src/otis/dynamic_intents.ts` leave "dynamic" and "earned" behind; the one conditional intent is `talked_about`. The names are open.
- The image `Mode_placeholder` of the shelf leaves "Mode" behind. The name is open.

## Comments

- The comment above `placeholder_image_name` in `src/thinking_visuals/thinking_visual_shelf.ts` says that every shipped button shares the placeholder. Every shipped style has its own image, and the placeholder stands in for a missing one.

## The online side-call

`request_side_call` has no `online` option, so no side-call carries `online_native_tools`.

Deleted:

- The `online` member of `Side_call_options` and its `Online_model_id` branch, in `src/anthropic/side_call.ts`.
- The `online_native_tools` branch of `build_side_call_request`, and the use of `online` in the log line of `request_side_call`.

The comment above `online_native_tools` in `src/anthropic/anthropic_models.ts` names the paths that carry them: the conversation turn with the online realm, and the ruse_generator's audit steps through `call_model`.

## Adaptive thinking

Every call on the Otis model thinks adaptively, and no code path can send a disabled thinking configuration.

Deleted:

- `Otis_thinking_type` and `otis_thinking_type` in `src/anthropic/anthropic_models.ts`, with every parameter, option, and log field that carries them: the conversation turn, meet-Otis, the ruse_generator steps, and the `thinking=` field of the turn's log line.
- The `"disabled"` branch of `otis_thinking_config`, and the adaptive check in `otis_conversation_thinking_config`.

## The online switch

The online realm and the online tools are composed into every conversation turn.

Deleted:

- `enable_online_mode` in `src/anthropic/anthropic_models.ts`, with its comment, and its checks in `src/otis/realm_tools.ts`: `gated_online_realm` and the `enabled=` field of the online-coupling log line.
