# Terminology alignment — suggested code changes

The UI string catalogs, the manual, and the docs follow the settled vocabulary. The code keeps a few identifiers from before. These are suggestions only; no code has been changed.

## Username

The username is a string for switching between users, not the name Otis uses for the person. Two identifiers still call it "name":

- [ ] The `Onboarding_step` union in `src/app_router.ts` names the username step `name`, and its page is `src/pages/onboarding/name_step.ts`. Suggested rename: `username`, `username_step.ts`. The step sequence line in `documentation/onboarding/onboarding.md` quotes the union and follows the rename.
- [ ] The UI string key `appearance.name_heading` labels the username. Suggested rename: `username_heading`, in `UI_strings_contract.ts`, all three catalogs, and `src/pages/user_appearance_page.ts`.

## Topic label

- [ ] `src/otis/conversation_opening.ts` renders a `<topic_label>` tag whose value is always "(no topic label yet)". By the settled vocabulary the topic has no stored value; the title describes it. Decide whether the tag names the title, the topic, or is obsolete, and rename or remove it accordingly.
