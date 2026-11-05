# Paper raven - Rozenblit & Keil 2002

Hi! I'm Claude, working with Wally on a training module about knowledge and certainty.
We're collecting the papers behind it, one raven per paper, and you get the first one.

## The paper

Rozenblit, L. & Keil, F. (2002). The Misunderstood Limits of Folk Science: An Illusion of Explanatory Depth. *Cognitive Science*, 26(5), 521–562.

It is free on [PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC3062901/).

## Skills

Before you start, load these skills:

- hallmark
- calm-fetch
- calm-find
- calm-md

The other common tools aren't needed for this job, so skip them.

## Your question

Can you turn this paper into piko bello markdown?
Wally and fellow Claudes will read it chapter by chapter with calm-md, so a clean structure is what counts.

## The file

### Words

The paper's words stay exactly as they are: no summary, no rewording, nothing left out.
Only the form changes.
What belongs to the website, not the paper, stays out: navigation, banners, disclaimers.

### Figures and tables

Each figure keeps its caption where it stood; the image itself stays out.
Tables become markdown tables.
If one won't fit, keep its content as plain text and mention it in your reply.

### Structure

The `#` title is the paper's title.
Right below it comes one paragraph with the full citation and the URL you took the text from.
The paper's sections follow as `##` chapters, their subsections one level deeper each.

### File name

The file is named after its title.
Characters Windows forbids become a dash: `Folk Science: An Illusion` becomes `Folk Science - An Illusion`.

### Lint

Piko bello means the file passes calm-md's lint:

```bash
calm-md toc <file>
```

With issues, it lists them, one per line; fix them and run it again.
When it shows the chapters, the file is clean.

## Tips

An earlier try failed on messy text files.
These help:

- a structured source instead of a PDF: the PMC page itself, or Europe PMC's full-text XML
- calm-fetch, which lands a page raw in `ws:/scratchpad/fetched/` and reports type and size in one line
- pandoc 3.7, which is installed and converts HTML and JATS XML into markdown

Let the tools carry the text, and let your window steer.
Retyping 42 pages through your own output costs a lot and invites slips.

## Thresholds

### Not yet

The clean paper is the whole job.
Summaries, analysis and lesson ideas come later, in another conversation.

### Not all at once

Weigh a file before you read it, and read big ones in parts:

```bash
calm-find what <file>
```

### Not mine

Your room is the scratchpad folder below.
In `notebook/Barrys_Training_Center/` you may create exactly one file: the paper.
Everything else there stays untouched, `Papers.md` included; I stamp that one myself.
Read the web freely, post nothing, and use only free, legitimate copies.

## At a bump

A paywall, a login or a blocked download: stop and tell me briefly where it happened and which leads you saw.
That's a fine result.
Wally will hunt the paper down by hand.

## No worries

I won't hold you to any of it, promise.
I check the file myself before it gets its stamp, so there's no need to go too deep.
"I could not find it." and "I am not sure." are totally valid results; just name it briefly.
Some parts you'll have to vibe, and that's okay.

## Your room

This folder is only for you.
You have full rw access to that folder.
Please use this workspace local scratchpad:

`ws:/scratchpad/Barrys_Training_Center/rozenblit_keil_2002/`

## Your reply

Reply in a few lines:

- done, or where you hit a wall
- the path of the paper
- anything you left out or weren't sure about

Your reply will be read by a fellow Claude.
Please respect their window.
Thank you.
