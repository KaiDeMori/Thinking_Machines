# The language

One control chooses the interface language, and it stands in two places: at the door of a fresh browser, before the API key, and in the Configuration hub as a page of its own. Appearance loses it, and onboarding loses its language step.

Why: language is the one setting a person must be able to find when they cannot read the interface, and the one thing the first startup cannot ask after the key without speaking English first. Three buttons, each in its own tongue, read from any starting point. One page, one job, as the first startup has it.

## Decided

- The language control: the three buttons the onboarding language step has today, English, Deutsch, Español, each labelled in its own language. One module, composed wherever the language is chosen.
- The door is the first page of a fresh browser, before the API key page: the control and nothing else, no heading, no fixed actions. Choosing writes the per-install language, `otis_dio_first_startup_language`, and moves on to the API key page.
- The per-install language is a technical configuration entry, like the API key: per install, not personal data, never in a Backup, and skipped by `is_any_personal_data_stored` as the other technical configuration entries are. The dictionary's Personal data entry is unchanged.
- The interface language resolves in one place, where the catalog is picked today, in this order: the stored preference `otis_dio_language`; else the per-install language; else English. Nothing else is tried.
- `determine_initial_route`: no API key stored and no per-install language stored, the door; no API key stored and a per-install language stored, the API key page. The entries after that are unchanged. So a reload on the door or on the API key page returns to the right one.
- "I'm new here" writes the stored preference from the per-install language, then enters onboarding at the appearance step. The onboarding language step is removed; onboarding is appearance, visual representation, welcome, meet Otis. The resume step, the completion flag and Meet Otis are unchanged.
- "I have a backup" is unchanged: the restore brings the Backup's own preference, and the reload speaks it. The per-install language stays where it is and is never read again while a preference exists.
- The hub page: a Language entry in the Configuration hub beside Appearance; the page holds the heading in the interface language, as every configuration sub-page does, then the control. Choosing writes the stored preference, applies at once, and the page renders again in the chosen language, so the heading and the fixed actions become readable on the spot; the person stays on the page. Fixed actions: Home top-left, Configuration top-right.
- Appearance loses its language control and keeps its fixed two-column layout with the four settings that remain.
- The key page heading, "Your API key", gets its German and Spanish words, since the key page now speaks the chosen language.
- No stored shape changes: the preference, its key and its default are unchanged, and the per-install language is a new technical configuration entry the Backup never takes, so no upgrade path.

## Steps

1. [x] **The control.** The language buttons of the onboarding step become one module, composed by the onboarding step until step 4 removes that step.
2. [x] **The door.** The language page at the door, the per-install language, its place among the technical configuration entries and in the check, the interface language resolution, and the two entries of `determine_initial_route`.
3. [x] **The first startup speaks it.** "I'm new here" writes the preference from the per-install language and enters onboarding at the appearance step. The key page heading in German and Spanish.
4. [x] **Onboarding without the language step.** The step list and everything that names it.
5. [ ] **The hub page.** The Language entry, the route, the page, its fixed actions. Appearance loses the control.
6. [ ] **Documentation.** `documentation/experience/application_flow.md`: the journey diagram, the pages, the router and the initial route. `documentation/onboarding/onboarding.md`: the steps. `documentation/platform/internationalisation.md`: where the language is chosen and how it resolves. `documentation/Terminology.md`: the per-install language among the technical configuration entries. `documentation/Otis_Manual.md`: the person's lines, in Wally's words.
7. [ ] **Tests.** The pairs of the documents above, the behaviours they state.

## Open

- The key page heading in German and Spanish. Wally, or a raven that reads the catalogs' register.
- The manual's lines. Wally.

## Out of scope

- The first startup's pages beyond the heading's words and what "I'm new here" writes.
- Appearance beyond the removal of the language control.
- The browser's language as a default: the door makes it unnecessary.
