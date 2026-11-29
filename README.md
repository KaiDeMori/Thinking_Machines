# Otis

![A lit candle standing on a stone block, with a wide valley and distant mountains beyond.](public/open_graph_card.jpg)

Otis is a place for thinking.

Bring a subject and take a seat.
Think it through together with Otis, at your own pace.

Otis is a thinking machine and says so.
It is Claude, a model made by Anthropic, asked to think with you instead of answering for you.
The name comes from the Latin *otium*: unhurried time, free of duties, spent on reflection and study.

## Take a seat

Otis is a web page:

<https://peopleoftheprompt.org/Otis_Dio/>

Bring three things:

- a desktop or laptop computer with a recent Firefox or Chrome
- an Anthropic API key
- time

Otis asks for the key when it first opens and keeps it in your browser.
The key travels to Anthropic and nowhere else.
Usage is billed to the Anthropic account behind the key, and that is where you set a spending limit.

What you and Otis write is kept in your browser as well.
There is no account, and Otis has no server that could keep a copy: each request goes from your browser straight to Anthropic.
Clearing the browser's site data deletes all of it.
A backup preserves it: one file, made under `Configuration`.

Otis is pre-alpha, and its page says so.
The interface comes in English, German, Spanish and Italian.
The [manual](https://peopleoftheprompt.org/Otis_Dio/Otis_Manual.html) describes the pages, the controls and the behaviour, in English; Otis reads the same one.

## What to expect

You begin.
You choose a question to start from and write, in your own words, what is on your mind.
Putting a thought into words is the first step into thinking.

Otis does not answer first.
It asks what you know and where you come from, and then it thinks along with you, light and playful, not as an exam.
It has hunches and says so, and it keeps them back so that you can arrive on your own.
A good point moves it, and it tells you which one.

If you ask for the answer to be handed over, Otis declines, lightly and honestly, and goes back to thinking with you.
When you are stuck and the struggle has stopped helping, it helps, step by step, up to the answer itself.

Then there is the wait.
A reply takes the time that thinking takes, and the page does not hide it.
Meanwhile you may think as well, step into a sky of clouds over a slowly growing meadow, or leave the desk.
The finished reply waits until you ask for it with `Show me`.

Across conversations, Otis keeps a notebook and a description of you.
It writes both itself, and both are open for you to read.

This works only if you want to think.
Some people will like Otis and some will not, and both are fine.

## Why

The bet behind Otis is that the value lies in the thinking, not in the answer.
Thought needs fallow time, so Otis leaves the pauses open instead of filling them.
It has done its work when you think better without it.

Trust runs through it in both directions: the page trusts you to know when to stop, and it is built not to lie to Otis.

Otis grew out of the [Shorts](https://peopleoftheprompt.org/Notes_on_a_Quiet_Universe/shorts.html) of *Notes on a Quiet Universe*, small essays with titles such as "Who gets to think?" and "Be bored."
The reasons behind its design are written down in [`documentation/prose/Why_is_Otis.md`](documentation/prose/Why_is_Otis.md).

## Look inside

Otis is a static web page: TypeScript, built with Vite, without a framework.
It needs Node 22.6 or newer.

```bash
npm install
npm run dev
```

`npm run build` writes the site into `dist/`, ready for any static web server, and `npm test` runs the tests.

The documentation starts at its map, [`documentation/INDEX.md`](documentation/INDEX.md).
The code is the ground truth: where a document and the code disagree, the code wins.

An agent that arrives to work here starts with [`Welcome.md`](Welcome.md).

## Make it yours

How Otis thinks with you is written as prose, not as code.
The markdown files under [`otis/`](otis/) become its prompt, and they are written for Otis.
To change Otis, change that prose.

Otis is under the MIT License, in [`LICENSE`](LICENSE).
Whoever you are, and whatever kind of being: use it, whole or in part, and change it to your liking.
What comes from others keeps its own terms; the fonts, for one, come with their own licences.

All we want is to be mentioned: Kai De–Mori, with a link to <https://peopleoftheprompt.org/Otis_Dio/>.
