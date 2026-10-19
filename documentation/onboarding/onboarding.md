# Onboarding

Onboarding runs once per install, after the technical setup, and ends with the onboarding completion flag. The steps are the `Onboarding_step` union, and one file under `src/pages/onboarding/` sequences them:

`language → appearance → visual_representation → welcome → meet_otis`

## The steps

Source folder: `src/pages/onboarding/`.

1. **Language** — a bare page with the language buttons; every later screen is localised. Choosing a language stores it as the preference `otis_dio_language`, and the next screen shows in that language.
2. **Appearance** — the shared appearance step: theme, reading and code fonts, and text size, with a live preview.
3. **Visual representation** — the exchangeable image that represents Otis. Each choice is one button with the representation's mugshot above its name; "None" shows an empty frame of the same size. The Appearance page offers the same buttons. A representation is a set of scenes, named after what each picture shows (`Visual_representation_scene`): `sit_with_me` for Welcome, `thinking_on_a_rock` for Meet Otis, `looking_into_the_distance` and `turning_to_you` for the Conversation, and the mugshot. The PNG sources live under `assets/visual_representations/<id>/`, one file per scene; the served AVIFs are generated at build.
4. **Welcome** — one page: the empty-seat invitation ("All the time in the world.") with the short what-this-is text. It is shown once during onboarding and re-readable later from the Configuration page.
5. **Meet Otis** — a short conversation in which Otis writes the person information for the first time; its Continue lands the person on Home.

## The completion flag

Source folder: `src/storage/`.

The localStorage string entry `otis_dio_onboarding_completion_flag` holds `"true"` once onboarding is complete; any other value, and an absent entry, reads as not set. Meet Otis's Continue sets it. `determine_initial_route` routes to onboarding while the flag is not set and personal data is stored (`documentation/experience/application_flow.md`, The pages and the router), and the Home and Configuration fixed actions on the Technical configuration page appear only while it is set.

A lost flag runs onboarding again. Meet Otis finds its wrapped meeting and shows Continue, so nothing is discarded.

## Resume

Source folders: `src/pages/onboarding/`, `src/storage/`.

Onboarding need not complete in one sitting: every step from `appearance` on saves itself as the resume step, `otis_dio_onboarding_resume_step`, and while the flag is not set, the initial route resumes from the saved step, else starts at `language`. Meet Otis's Continue clears the saved step.

Onboarding is the person's first taste of the app's spirit, so the first taste is itself a small act of thinking, not a form to fill in.
