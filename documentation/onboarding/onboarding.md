# New-user onboarding

Per-user, not per-install: onboarding runs each time a new user is created. It is strictly separate from technical setup (API key), which is per-install. The steps are the `Onboarding_step` union in `src/app_router.ts`, sequenced by `src/pages/onboarding/onboarding.ts`:

`language → appearance → name → visual_representation → welcome → meet_otis`

## The steps

1. **Language** — a deliberately bare page (just the language buttons), because it must come before any localised text. Choosing a language creates the new user's record up front, without a username, and sets the language on it. The record is parked per-tab (`sessionStorage` `onboarding_user_id`) and not made current, so an in-progress or abandoned flow never disturbs whoever is currently chosen. Both the catalog and the theme resolve through `read_effective_current_user()`, so the new user sees their own language immediately.
2. **Appearance** — the shared appearance step: theme, reading and code fonts, and text size, with a live preview.
3. **Username** — the last thing the record was missing; saving it promotes the parked record to the chosen user. The username is the label on the Users page and never enters a prompt; Otis learns the person's name from the person, in the meeting.
4. **Visual representation** — the exchangeable image used to represent Otis. Each choice is one button with the representation's mugshot above its name; "None" shows an empty frame of the same size. The Appearance page uses the same buttons (`src/pages/visual_representation_choice.ts`). A representation is a set of scenes, named after what each picture shows (`Visual_representation_scene` in `src/visual_representation/visual_representation_scene_image.ts`): `sit_with_me` (Welcome), `thinking_on_a_rock` (Meet Otis), `looking_into_the_distance` and `turning_to_you` (the Conversation), and the mugshot. The PNG sources live under `assets/visual_representations/<id>/`, one file per scene; the served AVIFs are generated at build.
5. **Welcome** — one page: the empty-seat invitation ("All the time in the world.") carrying the short what-this-is text. Static, shown once per new user, and re-readable later via a link on the config page. There is no separate "What this is" page, so the copy cannot drift.
6. **Meet Otis** — a short conversation that seeds the person read; its Continue lands the user on Home. Detailed in `meet_otis.md`.

## Resume

Onboarding need not complete in one sitting: for steps after the username step (`visual_representation`, `welcome`, `meet_otis`), `onboarding.ts` saves an `onboarding_resume_step` in session state, and `initial_route.ts` resumes from it on the next boot. Steps up to the username step are not resumed — `main.ts` drops the per-tab pointer on every boot, so an abandoned flow never leaks into a later session. The parked record without a username stays in the roster, invisible to the Users page, which lists only users with a username.

Onboarding is the user's first taste of the app's spirit, so the first taste is itself a small act of thinking, not a form to fill in.
