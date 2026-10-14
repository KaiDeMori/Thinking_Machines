# De-Commentification Time

Apart from our "Better Comments" rules, there might be some necessary and project specific reading material specified by the user.

Remember: NO morbid or flowery metahphors! 
Never use: "kill", "survive", "die", etc.
Use precise technical terms instead: "delete", "remove", "keep", etc.

## Per-file process

Start by scanning the file for comments using this regex: `//|/\*`
Reason: if the file has no comments, you don't have to read it at all and it can be ignored.

For every comment found clasify first:
- **Delete** — restates the code, decorative XML/JSDoc that only repeats the function name, or otherwise adds nothing.
- **Rewrite** — worth keeping but violates a rule as stated (a stray date, a project name, a concrete value that isn't needed, a "what" instead of a "why").
- **Rename** — the name (method, property, etc.) is bad. This is a code change and not part of this task. Resolution: Remove the bad comment and replace with `// RENAME_NEEDED`. Reason: We do a targeted sparate session to find better names (which is really hard btw and therefore out-of-scope here).
- **Keep** — already compliant, leave it.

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

### If you completely delete the comment, are we lost?

No -> delete

### Is the content of the comment already contained in the following code and the name?

Yes -> delete

## Does the comment contain links to other files?

Yes -> remove the links

## Line-breaks (in comments)

* Never mechanically hard-wrap mid-sentence.
* Never strip an intentional break.
* Let the editor soft-wrap.

# Hard Rules

- NO TYPE CHECKING
- NO TEST RUNNING (this should be obvious)
- NO Research runs! If something is not clear, ask the user. Never try to understand the context by researching it in the codebase or online.
  
# Workflow 

As usual, we start by doing the following:
1. Recite the rules for better comments, line-breaks and naming (in a list, brief short sentences)
Wait for the user to react.
1. Create a new file `De-Commentification_plan.md` that splits the task into manageable "Areas" (usually folders). Use letters do identify the Areas. Also describe the task and explicitly state the rules and questions from this document verbatim in the plan.
Let the user read it.

## About "Areas"

Each area contains only the folder names.
Work on one area:
1. create a todo list of all files that need checking.
2. start working through the todo list and update after each file.