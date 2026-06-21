# New-user onboarding

The first-run intro. It gets a new user from nothing to ready-to-think, and sets up the few things Soki needs. Keep it calm and in-world — onboarding is the user's first taste of the app's spirit (see [philosophy.md](philosophy.md)).

## What onboarding sets up

1. **Technical setup (once per install).** The welcome page explains the idea, then asks for API keys and technical config, with a test-connection check before anything can start. This is separate from the nickname. Detail lives in [model_providers.md](model_providers.md).
2. **Nickname (per user).** A freely chosen nickname for personalisation (not security), so friends/family can share one browser. Detail in [data_and_storage.md](data_and_storage.md).
3. **`user_situation` presets (per user).** Explained as a game mechanic, below.

## The `user_situation` game mechanic  [decided]

Onboarding **explains the mechanic** and has the user **create at least one `user_situation` preset** (one is required; more are optional).

- Frame it in-world as choosing reusable **"scenes"** so Soki knows the user's real-world setting without interrogating them every time. This makes the model's reasoning easier and the user's own situation tangible — a low-friction pick instead of a free-text answer.
- **At least one preset is required.** The "always in my room" user makes a single preset and is done. The "home + cafe + train" user adds several.
- **Each preset** captures the *situation* — noise level, who's around, focus, whether audio/music is possible — with **location as an important attribute, not the identity** (the same room can be a calm morning or a chaotic evening). See the data shape in [data_and_storage.md](data_and_storage.md).

## How presets are used later

At Topic start, the active `user_situation` **defaults to the most-recent/most-likely preset, shown prominently, changeable in one tap.** Users with a single preset just ignore it. We never re-ask from scratch; Soki may *refine within* a preset if something changed. See the flow in [interaction_loop.md](interaction_loop.md) and soundscape use in [soundscapes.md](soundscapes.md).
