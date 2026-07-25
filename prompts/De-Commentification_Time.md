# De-Commentification Time

It's that time of the year again 😅.
I know you love it, we both do.

Going through what other agents and humans have written and deleting it is fun! 🥳

Let's please not forget that there is still a quite serious part of this: Writing the actually *better* ones when necessary 😉.

And of course: telling which is which.

Almost ZEN ☸

Apart from our "Better Comments" rules, ther might be some necessary and project specific reading material attached too 😊.

There are also a lot of comments that violate the "no hard line-breaks" rule and have line breaks mid-sentence all over them. As we both know that is unacceptable and becomes comical when a modern editor breaks those lines *again*.

We always divide our "playing field" into manageable areas before we start with the edits.

Create a new file `De-Commentification_plan.md` that details the shenanigans we have ahead of us 🤭

And remember: foul language and some cursin' can be fun, but morbid metahphors are a no-go.

## Per-file process

For every comment found clasify first:
- **Delete** — restates the code, decorative XML/JSDoc that only repeats the function name, or otherwise adds nothing.
- **Rewrite** — worth keeping but violates a rule as stated (a stray date, a project name, a concrete value that isn't needed, a "what" instead of a "why").
- **Rename** — the name (method, property, etc.) is bad. This is a code change and not part of this task. Resolution: Remove the bad comment and replace with `// RENAME_NEEDED`. Reason: We do a targeted sparate session to find better names (which is really hard btw and therefore out-of-scope here).
- **Keep** — already compliant, leave it.

**reflow** (only removing the line-breaks) only makes sense for "Keep" cases.

## Comments — the checklist

* Say why/how. Never what.
* No dates, no versions, no history ("previously", "used to").
* No project/feature names unless truly needed.
* No concrete values unless truly needed to understand the code.
* Delete anything that just restates the code, or a doc block that just * restates the function name.
* Prefer a longer name over a comment at all.
  
## The golden questions
  
### What code change would be needed to make this comment wrong?

Only very little -> bad comment
Massive structural change -> might be ok

### Does the comment contain information that clearly is in the documentation (API, npm, online, etc)?

Yes -> bad comment

### Does the comment contain the word "not" or a negation?

It contains negative pharsing without necessity -> bad comment
It contains legitimate warngings that are neither clear from common knowledge, the documentation or the code directly -> might be ok

### Does the comment only needs a reflow?

Yes -> You are wrong and just getting lazy 😉
But it really only needs a reflow -> Think again!

### If you completely delete the comment, are we lost?

No -> delete

## Line-breaks (in comments)

* Never mechanically hard-wrap.
* Never strip an intentional break.
* Let the editor soft-wrap.

As usual, we start by doing the following:
Recite the rules for better comments, line-breaks and naming in a list (brief short sentences)

NO TYPE CHECKING OR TEST RUNNING (this should be obvious)