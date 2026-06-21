# New-user onboarding

**Per-user, not per-install.** Onboarding runs **each time a new user is created** (after the nickname is set on the users page — see [application_pages_and_navigation.md](application_pages_and_navigation.md)). It is **strictly separate** from technical setup (API keys/endpoints), which is per-install and lives on the technical config page — see [model_providers.md](model_providers.md).

Onboarding is the user's first taste of the app's spirit — keep it calm and in-world (see [philosophy.md](philosophy.md)).

## What onboarding does

1. **Explain the idea.** Shown **once per new user**. Planned to be **detailed and possibly multi-step**, so some users (especially younger ones) may want to read it more than once — so it stays **re-readable later via a link on the config page** (see [application_pages_and_navigation.md](application_pages_and_navigation.md)). **V1: static content.** Exact wording [open].
2. **Create `user_situation` presets** — the game mechanic, below.

## The `user_situation` game mechanic  [decided]

Onboarding **explains the mechanic** and has the user **create at least one `user_situation` preset** (one required; more optional).

- Frame it in-world as choosing reusable **"scenes"** so Soki knows the user's real-world setting without interrogating them every time. This makes the model's reasoning easier and the user's own situation tangible — a low-friction pick instead of a free-text answer.
- **At least one preset is required.** The "always in my room" user makes a single preset and is done. The "home + cafe + train" user adds several.
- **Preset shape (for now): `{ location, description }`** — a location plus a short description of the situation (calm, noisy, …). Richer fields can come later. Location is an important attribute, not the identity (the same room can be a calm morning or a chaotic evening). See [data_and_storage.md](data_and_storage.md).

## How presets are used later

At Topic start, the active `user_situation` **defaults to the most-likely preset, shown prominently, changeable in one tap.** Users with a single preset just ignore it. We never re-ask from scratch; Soki may *refine within* a preset if something changed. See the flow in [interaction_loop.md](interaction_loop.md) and soundscape use in [soundscapes.md](soundscapes.md).
