# Future ideas

Not for V1 — parked here so they shape the architecture without blocking it.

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

Users can be **created** (onboarding) but there is currently **no in-app way to remove one**. A real removal has to clear that user's whole namespace — notebook, Topics, the user profile (IndexedDB) and the `session_state` blob (localStorage) keyed by `user_id` — so it's a small data-lifecycle feature, not just a list edit. Ties into backup/restore, which already mirrors the per-user schema. Surfaced while manually testing the per-user session-state fix (see `data_and_storage.md`). Out of scope for now; parked so it isn't lost.

## Share a sky

A custom thinking-visual style is one self-contained wrapper JSON object plus a captured image (see `experience/thinking_visuals.md`), so exporting one from a user and importing it into another user or install is nearly free. It turns a saved style into a gift — "here, I made you a sky." Backup/restore (M7) already carries custom styles inside the per-user schema; this is the deliberate, single-style path between people.

# Potential new realms

## explorer of the mind

Deliberate inner-state work: meditation, quantified self, and the experimental end of sound — binaural beats and entrainment. Parked here deliberately after being considered for (and removed from) the soundscape realm: binaural entrainment is the one sound-suggestion that *does something to the listener*, so it can also cause discomfort, and it needs guidance and experimentation — the opposite of the soundscape realm's harmless hand-it-over suggestions. It belongs in a topic whose framing carries informed consent: a curious "psychonaut" audience opting in.

Notes for whenever this gets built: effects are real but modest and highly conditional per meta-analysis (Garcia-Argibay, Santed & Reales 2019); individual variance extends to the session's shape (some respond to smooth linear ramps, others need distinct stepped plateaus); headphones mandatory. Staged tools: myNoise's Binaural Beat Machine runs in the browser (brainwave-band presets, headphone calibration); the deep end is Gnaural, a small open-source programmable binaural synthesizer (schedules, ramps), old but maintained in its Java form.
Not sure if this is one or two realms.
The idea is to use the scientific method and apply it to the current Topic.
We could help by doing some research and "pre-computing" useful tokens 😊

I think "How do we know?" is an undervalued category of questioning that can easily lead to an elevated discussion.

## ars rationalis
The art and science (the final verdict is still pending 🤣) of "Logic".
I think in this regard, we could help to create a well-thought out realm. 
Just to be clear: we don't want to "teach" Otis logic.
The idea would be:
We think and research ways to facilitate the notion of logic and its various incarnations and formalizations when it comes to communcating it to humans.
I see a real divide here, since i am sure how logic "feel" can vary vastly from substrate to substrate, so to speak.
We might be able to provide valuable guidance for Otis in various ways.
One reasoning behind this is: We already know the user wants to "think about stuff". We can safely assume that most users are not born with a deep understanding of the rich fields of "logic" 😅.
So it seems reasonable to assume that situations will come up along the lines of: "So what **is** thinking then?" or "How can i think better?". which usually present a massive problem to answer for any decent agent 😉
But since we already know that the user wants to think, we might as well encourage it by at least telling them that this is "an actual thing" that can be studied, trained, etc. pp.

