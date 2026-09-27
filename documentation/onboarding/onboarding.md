# Onboarding

Onboarding runs once per install and ends with the onboarding completion flag. It is strictly separate from technical setup (API key), which comes first. The steps are the `Onboarding_step` union in `src/app_router.ts`, sequenced by `src/pages/onboarding/onboarding.ts`:

`language → appearance → visual_representation → welcome → meet_otis`

## The steps

1. **Language** — a deliberately bare page (just the language buttons), because it must come before any localised text. Choosing a language stores it as the preference `otis_dio_language`. The catalog reads the language preference, so the chosen language shows on the next screen.
2. **Appearance** — the shared appearance step: theme, reading and code fonts, and text size, with a live preview.
3. **Visual representation** — the exchangeable image used to represent Otis. Each choice is one button with the representation's mugshot above its name; "None" shows an empty frame of the same size. The Appearance page uses the same buttons (`src/pages/visual_representation_choice.ts`). A representation is a set of scenes, named after what each picture shows (`Visual_representation_scene` in `src/visual_representation/visual_representation_scene_image.ts`): `sit_with_me` (Welcome), `thinking_on_a_rock` (Meet Otis), `looking_into_the_distance` and `turning_to_you` (the Conversation), and the mugshot. The PNG sources live under `assets/visual_representations/<id>/`, one file per scene; the served AVIFs are generated at build.
4. **Welcome** — one page: the empty-seat invitation ("All the time in the world.") carrying the short what-this-is text. Static, shown once during onboarding, and re-readable later via a link on the config page. There is no separate "What this is" page, so the copy cannot drift.
5. **Meet Otis** — a short conversation that seeds the person read; its Continue lands the person on Home. Detailed in `meet_otis.md`.

## The completion flag

The localStorage string entry `otis_dio_onboarding_completion_flag` (`src/storage/onboarding_completion_flag_store.ts`) holds `"true"` once onboarding is complete. Any other value, and an absent entry, reads as not set. Meet Otis's Continue sets it, and nothing clears it. `determine_initial_route` (`src/initial_route.ts`) routes to onboarding while the flag is not set, and the Home and Configuration fixed actions on the Technical configuration page appear only while it is set.

A lost flag runs onboarding again. Meet Otis finds its wrapped meeting and shows Continue, so nothing is discarded.

## Resume

Onboarding need not complete in one sitting: every step from `appearance` on saves itself in `otis_dio_onboarding_resume_step` (`src/pages/onboarding/onboarding.ts`), and while the flag is not set, `initial_route.ts` resumes from the saved step, else starts at `language`. Meet Otis's Continue clears the saved step. While the flag is set, a saved step is not read.

Onboarding is the person's first taste of the app's spirit, so the first taste is itself a small act of thinking, not a form to fill in.
