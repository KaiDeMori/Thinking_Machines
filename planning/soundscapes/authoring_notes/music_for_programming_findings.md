# Research findings — musicforprogramming.net

Sources are live-web fetches performed 2026-07-17. The site is a client-rendered single-page app (Svelte); a plain WebFetch of any page returns only navigation, no body text. Getting the actual text required a raw HTML fetch (`curl`) of each route, which exposes the page content as embedded JSON in a `__SAPPER__` preload script — that JSON is the primary source for the quotes and facts below.

## Identity & access

- Canonical URL: `https://musicforprogramming.net/`. The root immediately client-redirects (`window.location.href = "/latest"`) to whichever episode is newest. — [musicforprogramming.net](https://musicforprogramming.net/)
- Plays directly in the browser, no account required: every page fetched (home → `/latest` redirect, `/about`, `/credits`, episodes `/one` and `/seventyeight`) returned its content and, for episodes, a directly playable/downloadable audio-file URL with no login, paywall, or auth gate encountered anywhere. — [musicforprogramming.net/latest](https://musicforprogramming.net/latest), [musicforprogramming.net/seventyeight](https://musicforprogramming.net/seventyeight)

## Curator & history

- Maintained by a single pseudonymous curator, **Datassette** (linked site `datassette.net`, Mastodon `@datassette@home.social`), who also personally curates a recurring share of episodes (01, 03, 09, 31, 42, 67, 75, 78, and others). — [musicforprogramming.net/credits](https://musicforprogramming.net/credits)
- Self-reported founding, verbatim from the Credits page: *"Music For Programming is maintained by Datassette, the first episode was released in 2009."* — [musicforprogramming.net/credits](https://musicforprogramming.net/credits)
- **Discrepancy, flagged rather than resolved:** Episode 01's own page metadata carries a timestamp of `2011-02-22`, not 2009. Both facts come from the site itself; I have not been able to reconcile them (the 2009 claim may describe an earlier incarnation, or the episode-1 timestamp may reflect a later re-publish). — [musicforprogramming.net/credits](https://musicforprogramming.net/credits), [musicforprogramming.net/one](https://musicforprogramming.net/one)
- Self-description of intent, verbatim from the About page: *"Through years of trial and error — skipping around radio streams, playing entire collections on shuffle, or repeating certain tracks over and over — we have found that the most compelling music for sustained concentration tends to contain a mixture of the following: Noise, Drones, Arpeggios, Atmospheres, Field Recordings, Arrhythmic Textures, Vagueness (Hypnagogia), Microtones / Dissonance, Detail / Finery / Patterns, Awesome / Daunting / Foreboding, Vast / Transcendental / Meditative."* — [musicforprogramming.net/about](https://musicforprogramming.net/about)
- Stated goal, verbatim: *"the goal of this series is **not** to present music as disposable background noise to be mostly ignored or tuned out, but the complete opposite — the goal is to present music that can **engulf** the listener, carefully selected works that can be fully appreciated (perhaps even enhanced) despite sometimes only having peripheral attention paid to them."* — [musicforprogramming.net/about](https://musicforprogramming.net/about)
- Sign-off, verbatim (their spelling): *"Your experience may be different / your milage may vary."* — [musicforprogramming.net/about](https://musicforprogramming.net/about)

## What an episode is

- 78 episodes exist as of this research (numbered 01–78; the newest at the time of fetching is episode 78, dated 2026-04-20). — [musicforprogramming.net/seventyeight](https://musicforprogramming.net/seventyeight)
- Length varies by episode rather than following a fixed runtime. Observed durations range from about one hour (episode 01: `1:02:16`) up to over three hours (episode 74: `3:20:06`); the five most recent episodes run `1:30:00`, `2:00:00`, `2:14:02`, `1:32:53`, and `3:20:06`. — [musicforprogramming.net/one](https://musicforprogramming.net/one), [musicforprogramming.net/rss.xml](https://musicforprogramming.net/rss.xml)
- New episodes appear irregularly, not on a stated schedule. Going by the release timestamps of the five most recent episodes (74–78), gaps have run roughly two to four months apart (2025-04-14, 2025-07-16, 2025-11-14, 2026-01-14, 2026-04-20). — [musicforprogramming.net/rss.xml](https://musicforprogramming.net/rss.xml)
- Each episode is typically curated/mixed by a different artist (e.g. Com Truise, Hainbach, Lackluster, Sunjammer, Konx Om Pax), with its own tracklist and, often, a link out to the curating artist's site. — [musicforprogramming.net/one](https://musicforprogramming.net/one), [musicforprogramming.net/seventyeight](https://musicforprogramming.net/seventyeight)

## Musical character

In the site's own terms (About page): built from a mixture of noise, drones, arpeggios, atmospheres, field recordings, arrhythmic textures, "vagueness (hypnagogia)," microtones/dissonance, detail/finery/patterns, and material described as "awesome / daunting / foreboding" or "vast / transcendental / meditative." The intent, per the same page, is music with enough "cognitive load" to occupy the mind without demanding full attention — deliberately not intended as ignorable background noise. — [musicforprogramming.net/about](https://musicforprogramming.net/about)

## Cost model

- Free, ad-free, and non-commercial by explicit policy. Verbatim: *"Music For Programming does not make any profit, nor do any of the episode contributors. The series does not carry any advertising or sponsorship, and never will."* — [musicforprogramming.net/credits](https://musicforprogramming.net/credits)
- Hosting is funded voluntarily: the Credits page links out to a Patreon (`patreon.com/musicforprogramming/about`) "to contribute towards hosting costs," and separately urges listeners to buy featured artists' music directly via Bandcamp or other retailers, since, verbatim, *"the episodes should be considered promotional samples for the artists' work contained within them."* — [musicforprogramming.net/credits](https://musicforprogramming.net/credits)
- The Patreon page itself returned HTTP 403 on fetch, so its tier structure/pricing is UNVERIFIED — only its existence and stated purpose (hosting costs) are confirmed from the site's own Credits page. — [patreon.com/musicforprogramming](https://www.patreon.com/musicforprogramming) (403)

## Listening options (high level)

In-browser streaming player (the default; root URL redirects straight into the newest episode), a direct downloadable audio file per episode, and an RSS feed (`/rss.xml`) for feed/podcast-app based listening. — [musicforprogramming.net](https://musicforprogramming.net/), [musicforprogramming.net/rss.xml](https://musicforprogramming.net/rss.xml)

## Notable / charming (max 3)

1. Fifteen-plus years, one pseudonymous curator: by the site's own account the project has run since 2009 (see founding discrepancy above) to 78 episodes as of 2026, maintained the whole time by the same person, "Datassette," who also mixes a recurring share of the episodes personally. — [musicforprogramming.net/credits](https://musicforprogramming.net/credits)
2. It frames itself as advertising *for the artists*, not a product in its own right — explicitly non-profit, ad-free "and never will" be otherwise, with episodes positioned as "promotional samples" meant to send listeners back to buy the featured artists' work. — [musicforprogramming.net/credits](https://musicforprogramming.net/credits)
3. Dry sense of humor in the details: the Credits page ends in a hand-drawn ASCII-art logo block signed *"Giant polyhedrons of thanks to all artists and contributors!"* with a version number baked directly into the art (`v3.0.0`); separately, episode 68's curator is credited simply as "no data available." — [musicforprogramming.net/credits](https://musicforprogramming.net/credits), [musicforprogramming.net](https://musicforprogramming.net/)

## Fetch notes

- Plain `WebFetch` against `/`, `/about/`, and `/credits/` returned empty or nav-only content — the site is a Sapper/Svelte SPA whose body text loads from a JS-embedded JSON payload, not static HTML. Switching to a raw `curl` fetch of the same routes exposed that payload directly and is the source for all quotes above.
- `r.jina.ai` proxy fetches of the same pages produced paraphrased/summarized (and at points inaccurate — e.g. claiming Apple Podcasts/YouTube links that don't appear in the site's own markup) reconstructions rather than exact text, so they were not used as sources; raw HTML/JSON was used instead wherever a quote or specific number appears above.
- `web.archive.org` was not reachable via WebFetch in this environment (fetch blocked at the tool level) — no Wayback Machine cross-check was possible.
- `patreon.com/musicforprogramming`: HTTP 403 on direct fetch — donation tier details are UNVERIFIED.
- Secondary sources (a fan write-up at `cogimator.net` naming a curator "Tim Heck," and Internet Archive's `archive.org/details/music_for_programming` collection page) were checked but are **not** used above where they conflict with or go beyond what the site itself states — e.g. "Tim Heck" as curator name does not appear anywhere on `musicforprogramming.net` and is treated as unverified/likely erroneous rather than reported as fact.
