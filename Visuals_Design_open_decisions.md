# Thinking visuals — open design decisions

A temporary working file. The locked-decision list keeps the context in one place; each open decision below ends with a `Decision:` line to edit directly. Once every decision is locked, this file dissolves into `planning/experience/thinking_visuals.md` plus the satellite edits (`thinking_time.md`, `AGENTS.md`, `roadmap_and_milestones.md`, `future_ideas.md`) and is deleted.

## Locked so far

Terminology: a **world** is an engine/scene with one settings vocabulary (Clouds in the sky, Fractal Clouds, Animated typography, Away, later Starfield). A **style** is a named settings object of a world, shipped or user-saved. A **mode** is a style we shipped (cartoon, fluffy, turbulent, gooey). Every mode is a style; not every style is a mode.

The shelf is the picker. Every selectable visual is one button — image plus caption beneath — on the waiting screen. Buttons cluster by world; built-ins keep a fixed order; custom styles append in creation order; custom styles are per-user.

Visuals are UI-less by default. `G` toggles the friendly panel; the expert controls open through a door nested inside the panel, not a second hotkey. Time control is a Play/Pause button only: pause halts all automatic animation for tuning, play resumes where it left off.

The pace invariant: ramp-up, ramp-down, and growth timing are module constants and never fields of the style object. Save cannot capture them; no custom style can change how a world breathes.

Save mints a shelf button: the user names the style, the app captures an image from the live scene at save time (downscale + crop), and the button appears in the world's cluster.

The meadow: the scene starts at an empty hill; grass grows almost imperceptibly; flowers start later and grow slower; both cap into a stable, complete scene that outlasts the clearing sky. Integrated with the cloud styles, not a separate visual.

The earned topic: a per-user, per-world `world_selection_counter` counts visual selections. Crossing the threshold makes a topic button appear at the next topic start — a deterministic offer, never in-conversation behavior. Otis is transparent about the counter when asked.

Realm gating: the world manuals live in realm files listed only in the earned topic's tool bundle (via `compose_tool_bundles`); regular conversations never see them in the roster. The Fractal Clouds manual carries the fractal doorway (self-similarity, why `fractalNoise` is named that), not just sliders.

"Fractal Clouds" is the enhanced cloud world's name. "Share a sky" (style JSON export/import between users) goes to `future_ideas.md`.

## D1 — Driver-owned sliders while playing

Context: with the scene playing, a slider whose value the animation driver also writes (growth height, ramp-driven counts) glitches — the user's value flashes and is overwritten. Purely look-driven sliders apply live and are unaffected.

Options: (a) keep the glitch — honest behind-the-scenes behavior, a discovery in itself; (b) gate writes on pause — moving such a slider while playing silently does nothing; (c) disable driver-owned sliders while playing, with a hint ("pause to change"), so the relationship is visible without glitch or silent failure.

Recommendation: (c). A control that visibly fights back reads as "broken" to a kid faster than it reads as "deep"; the honest lesson about the driver is better delivered by Otis in the earned topic. (a) is defensible if the glitch is judged charming by eye.

Decision: (a) — I follow your reasoning completely.

## D2 — Shape of the earned invitation

Context: `world_selection_counter` is per-world (locked). Open is what crossing the threshold produces at topic start, given several worlds can cross it over time, and what the threshold is.

Options: (a) each world earns its own button, buttons persist — could accumulate several extra buttons over weeks; (b) one invitation slot, serial: it shows the top not-yet-visited world past threshold; after that conversation happens, the slot may later offer the next world. Threshold suggestion in both: 3 selections.

Recommendation: (b) with threshold 3. Invitations arrive one at a time, topic start stays calm, and every world still gets its moment eventually.

Decision:
Hold on. what do you mean? i thought we already established:
UI is categorized by "World" (eg: animated typography) and each World has multiple buttons (Settings).
We would accumulate over Worlds. So select cartoon clouds once and later gooey clouds would count be counted as +2 for the "Clouds in the Sky World".
But i actually want to pivot completely 🙈
more about that later.

## D3 — Classic clouds

Context: the current simple `clouds_in_the_sky` (five CSS clouds) stays alive. Open is where it lives long-term.

Options: (a) its own tiny world — zero work, no settings, no panel; (b) re-expressed as a shipped mode ("classic") of the puff-engine world once the look matches by eye, retiring the 27-line implementation only after that parity — it then inherits the meadow, the panel, and Save.

Recommendation: (b), with (a) as the free interim state. No urgency; parity is judged by eye in the lab.

Decision:
There is no "classic".
Sorry. I should have clarified earlier.
That was a placeholder we can gladly remove.

## D4 — Meadow scope

Context: the meadow is locked into the puff-engine cloud world. Open is whether it also grounds Fractal Clouds.

Options: (a) puff world only; (b) both cloud worlds — the meadow is canvas and engine-agnostic, but a photoreal sky over a stylized meadow may clash.

Recommendation: decide (b) vs (a) by eye in the lab once Fractal Clouds has a scene to look at; record no preference now.

Note: there is no "puff world". please be more precise in the words you choose to describe semantically settled things. thx.

Decision:
One Meadow to rule them all! Once you had a look at our new and moste awesomest [sic] `src/dev/lab/enhanced_hills.html` you will know what i meant.
We will have to find a way to use the same "hills" (incl grass & flowers) in both Worlds:
* clouds_in_the_sky
* fractal_clouds

## D5 — Realm granularity

Context: the manuals are bundle-gated (locked). Open is one realm or several.

Options: (a) one shared thinking-visuals realm with per-world sections; (b) one realm per world, the earned topic's bundle carrying the earned world's realm (or all of them, since the bundle is per-turn anyway).

Recommendation: (b). Manuals differ per world, per-world files keep each realm small, and the registry makes a realm one authored file either way.

Decision:
One Realm per World.
All World-Realms are made available when any future "What about <World>?" topic button is clicked, and only the corresponding Realm is fully pre-attached.
Makes sense? 🤔

## D6 — Custom style storage

Context: the engine's settings object (`Cloud_mode`) currently carries `id` and `label` inside it. Custom styles need identity, ownership, and an image. Shipped modes live in code; only user styles live in a store.

Proposal (confirm or edit): identity moves to a wrapper and the engine object stays pure settings. User styles live in a per-user store (IndexedDB, alongside notebooks); the captured image is stored as a blob in the same namespace, referenced by key — localStorage is wrong for images. See the JSON shapes below.

Decision:
yes. of course you are right: images go to IndexedDB.
And that wrapper is necessary.
I think it is necessary for a good architecture to have only one shape, as you suggest and the real difference is only where they are stored / come from.
Modes -> "pre-everything"; hard-coded
Custom Style -> IndexDB


## D7 — Milestone placement and slicing

Context: none of this blocks M5 (music), which is planned next and already touches topic start with the fifth button.

Proposal: land after M5, as two slices — first worlds/shelf/panel/Save/meadow (pure experience layer, no new Otis machinery), then earned topic + realms (rides on M5's settled topic-start surface). Fractal Clouds ships as its own world whenever the lab work ripens, independent of both.

Recommendation: as proposed, but the ordering is yours.

Decision:
Lab work is **over ripe** 😁
Our scientists worked day and night and all experiments are done. jk. no scientists were harmed during the production of this app. 🤣
There is still a massive "Integration Hell" step ahead, but that got a lot less scary since we know now that we split the two cloudy Worlds (ha, now i did it too, invented "invalid" wording 🙈).
I would prefer to postpone "Music" since it comes from a different direction, conceptually and would built on infrastructure from before.

## D8 — Friendly panel contents

Context: which few sliders the first `G` panel shows (per world) before the expert door.

Proposal: this is lab taste, not a design decision — pick by feel per world and record the outcome in the planning doc, the way mode values are tuned and exported today.

Decision:
idk. you are right. We'll have to see. I guess that means it would be opportune to get an architecture that allows us to easily "switch level" for individual controls. Or maybe not and i am overthinking this.

## Example JSON shapes (illustrative values)

The settings object — exactly today's `Cloud_mode` minus identity (see D6). Note what is absent: no ramp or growth fields anywhere — the pace invariant, visible:

```json
{
  "silhouette": "symmetric",
  "turbulence": false,
  "goo": false,
  "blend": "normal",
  "target_cloud_count": 9,
  "scale_min": 0.55,
  "scale_max": 1.45,
  "birth_scale_percent": 50,
  "speed_scale": 0.4,
  "blur_pixels": 0,
  "layer_opacity": 0.9,
  "bob_min_pixels": 4,
  "bob_max_pixels": 14,
  "churn_pixels": 3,
  "fade_in_seconds": 6,
  "fade_out_seconds": 6,
  "lifespan_min_seconds": 30,
  "lifespan_max_seconds": 120
}
```

It looks good, but to be honest: I have no idea anymore what `"silhouette": "symmetric"` means. I don't want to look it up to keep in the spirit of this document, but i remember we had a horizontal "flip" at some point but I thought we got rid of that. not sure. ignore.

A saved custom style — the wrapper owns identity and provenance; `settings` is the object above; `image_key` points at the blob in the per-user store:

```json
{
  "style_id": "style_7f3a",
  "world_id": "clouds_in_the_sky",
  "name": "Flowery hill",
  "origin": "user",
  "image_key": "style_image_7f3a",
  "settings": { "…": "the settings object above" }
}
```
Looks perfect! 👍

The selection counter — one per-user record:

*where is it gone?!*

…

## The Big Pivot

Forget the integer counter. What we really want is "watch time".
Simple timestamp when the Scene is shown and when it is dipsosed.
We take the diff and add it to the "watch_time" in seconds.

```json
{
  "clouds_in_the_sky": 234,
  "fractal_clouds": 5486553,
  "animated_typography": 2451,
  "away": 58
}
```
(yes, fractal_clouds really is **that** good 🤣, jk, fictional values, obviously)
