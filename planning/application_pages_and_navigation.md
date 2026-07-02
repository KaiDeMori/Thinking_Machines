# Application pages & navigation

The top-level screens and how the user moves between them. The guiding rule: **technical setup (per-install) is strictly separate from new-user onboarding (per-user).**

## Pages  [leaning]

- **Home page** — the landing once everything is set up. Shows previous **Topics** (see [data_and_storage.md](data_and_storage.md)) and a **config button**. Starting or continuing a Topic happens from here (flow in [interaction_loop.md](interaction_loop.md)).
- **Config page** — a hub that leads to two pages:
  - **Users page** — switch between users and create a new user (a freely chosen name; data in [data_and_storage.md](data_and_storage.md)). Creating a user triggers [new_user_onboarding.md](new_user_onboarding.md).
  - **Technical config page** — change technical details like API keys/endpoints, with a test-connection check. This is the *same* page used at first startup. Its content is described in [model_providers.md](model_providers.md).
  - A **link to re-read the intro** — the welcome page from onboarding, the invitation and the idea in short (static; some users will want it more than once). See [new_user_onboarding.md](new_user_onboarding.md).
- **Preload screen** — a brief, transient threshold shown on first startup, between the technical config page and onboarding. Not a hub and not somewhere the user navigates to: it warms the bundled fonts into the browser cache so the appearance step and the rest of onboarding render without a font-swap flash. It runs *after* the connection test, so the "testing connection" wait never silently covers the font download. See [technology.md](technology.md) (fonts & asset preloading).

## First startup vs. returning  [leaning]

- **First startup** (no keys yet): technical config page (required) → on completion, a brief **preload screen** warms the bundled fonts → *create-new-user* state → onboarding → home page.
- **Returning**: straight to the home page — or, if the **active-Topic pointer** is set, resume that Topic's conversation directly (see [data_and_storage.md](data_and_storage.md)). The technical config page and user management are reachable any time via the config button.

The only structural difference between first startup and later use is that first startup chains technical setup — through a brief font-preload screen — into create-new-user. Everything else is reached through the home page's config button.

The end-to-end journey — this navigation plus onboarding and the session flow, joined at Home — is drawn in [application_flow.md](application_flow.md).
