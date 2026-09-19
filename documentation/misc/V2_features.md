# V2 features

Not for V1 — parked here so they shape the architecture without blocking it. (M8 is the last of V1; everything here is post-V1.)

## Device "Gnostic"

This webpage/app is strictly for use on a proper monitor, with mouse **and** keyboard.
A skilled person can of course use it with only keyboard 😉
This app will **never** support tablets and mobile-phones!
We actually want to implement a "device-warning-system".
On page-load, we would like to check, if we are running in such an "unwanted" device.
If so, we show an actual js alert and tell the user, that that's a stupid idea (we will find better words 😅)
I am fully aware that there is no guaranteed way to detect the device, but we should do our best.

## Title-Bar signal

document.title
scrolling `--- READY ---`
configurable, default on.

## Voice input/output

Kids are a primary audience, and this must not become "a 10-finger typing course." Most kids read fine but get stuck on the (ancient) keyboard. So:

- Add a **voice input mode** using a dedicated speech-to-text model; feed the transcribed text to Otis.
- **Tell Otis the input is auto-transcribed voice**, so it knows what's going on (and forgives transcription artefacts).

## Image generation

- Optionally give Otis a way to **create images** with `gpt-image-2` — one of the first models that reliably does infographics, posters, overviews, and handles text well.
- We already have a working, tested app using `gpt-image-2`, so this won't start from scratch.
- Anthropic has no image generation, so this would be an **isolated image-API call** exposed to Otis as a tool, separate from the conversation core.

## SFX toolkit

- A predefined set of **special effects** (fireworks, dancing letters, dissolving screen, …), exposed to Otis as **tools** with descriptions of what each looks like and when to use it.
- Note: keep this consistent with the calm/anti-stimulation philosophy — effects should punctuate, not pester.

## add **proper** aria support

I suspect this also involves some additional authoring (image descriptions, etc.) and some work on the navigation.
I might forget a few things here, but we need to make some decision first.

## PDF tooling

Deeper PDF handling (PDF → markdown conversion as a Otis tool, rendered-image fallback for vision models). The bring-your-own-docs baseline is in `model_providers.md`.

## Remove a user

Users can be **created** (onboarding) but there is currently **no in-app way to remove one**. A real removal has to clear that user's whole namespace — notebook, conversations, the user profile (IndexedDB) and the `session_state` blob (localStorage) keyed by `user_id` — so it's a small data-lifecycle feature, not just a list edit. Ties into backup/restore, which already mirrors the per-user schema. Surfaced while manually testing the per-user session-state fix (see `data_and_storage.md`). Out of scope for now; parked so it isn't lost.

## Away personalisation

The away visual is architected to draw a personal line from the notebook (via the quick Haiku call), but returns a static line from `src/thinking_visuals/prompts/away_hints.md`. Dropped from V1 to simplify toward a testable, finished app: the static line is the shipped behaviour, not a placeholder awaiting the notebook. See `experience/thinking_time.md`.

## Share a sky

A custom thinking-visual style is one self-contained wrapper JSON object plus a captured image (see `experience/thinking_visuals.md`), so exporting one from a user and importing it into another user or install is nearly free. It turns a saved style into a gift — "here, I made you a sky." Backup/restore (M8) already carries custom styles inside the per-user schema; this is the deliberate, single-style path between people.
