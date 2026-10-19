# The language page

The language leaves Appearance and gets a page of its own in the Configuration hub: the three language buttons, each in its own tongue, and nothing else to choose. Appearance keeps theme, visual representation, fonts and text size.

Why: language is the one setting a person has to find when they cannot read the interface. Inside Appearance it sits behind a word that is itself in the wrong language. A page of three buttons, English, Deutsch, Español, reads from any starting point. One page, one job, as the first startup has it.

## Decided

- The Configuration hub gets a Language entry beside Appearance.
- The language page composes the language buttons the onboarding language step has, so one control chooses the language everywhere it is chosen.
- The page holds the heading in the interface language, as every configuration sub-page does, then the three buttons, each labelled in its own language. Nothing else.
- Choosing a language applies at once, and the page renders again in the chosen language, so the heading and the fixed actions become readable on the spot. The person stays on the page.
- The fixed actions are those of every configuration sub-page: Home top-left, Configuration top-right.
- Appearance loses its language control and keeps its fixed two-column layout with the four settings that remain.
- The language preference, its default, its storage key and its one way of being written are unchanged. No stored shape changes.

## Steps

1. [ ] **The language page.** One `render_*` function in its own file: the heading, the shared language buttons, the re-render on choice.
2. [ ] **The hub entry and the route.** The Language entry in the Configuration hub, the route in the router, the fixed actions of a configuration sub-page.
3. [ ] **Appearance without the language.** The control leaves the page; the layout keeps its shape.
4. [ ] **Documentation.** `documentation/experience/application_flow.md`: the Configuration hub line, the pages list, the routes. `documentation/platform/internationalisation.md`: where the interface language is chosen. `documentation/onboarding/onboarding.md` only if the shared control gets a name there. `documentation/Otis_Manual.md`: the person's lines, in Wally's words.
5. [ ] **Tests.** The application flow pair and the internationalisation pair: the behaviours the documents state.

## Open

- The hub entry's word, "Language", in the three interface languages, if it does not already exist in the catalogs. Wally.
- The manual's lines. Wally.

## Out of scope

- The first startup and its three pages.
- The onboarding language step's behaviour.
- Appearance beyond the removal of the language control.
