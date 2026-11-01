# Claude Code appreciation note

A short appreciation message about the Claude Code VS Code extension, the channel research behind it, and the procedure for sending it. Private: listed in no index, and excluded from version control.

Constraints on the message, set by the user: brief, no pomp, deeply felt appreciation, no request attached. The account in `the_first_sunday.md` is background only and stays out of the message.

## The message

Title, supplied deliberately rather than left to the pipeline's title generator:

```
VS Code extension: agent map, persistent model indicator, and cache lifetime display
```

Body:

> Three recent changes to the VS Code extension are worth naming specifically. No bug and no request attached — just feedback that these landed well.
>
> **Agent map.** I have attempted this kind of visualization myself, and it is genuinely hard to get right. Being able to drill down into an individual agent's transcript turns it from a status display into something I actually use to understand what happened.
>
> **Model and reasoning effort visible at all times, changeable in one click.** This looks like the smallest of the three and it is the most valuable. I had previously written standing rules into my own configuration to defend against a single failure mode: starting long, expensive work on the wrong model or effort setting without noticing. A research run left on an expensive model at maximum reasoning effort, caught several minutes in, is an unpleasant way to learn that lesson. A persistent readout removes the whole class of mistake rather than mitigating it.
>
> **Cache lifetime shown.** Useful on its own for deciding when to continue. It also has an effect I suspect was not designed: it draws me back to a project while the cache is still warm. The notable part is that it does not feel like pressure — it is a slight pull toward continuing, and I still stop when I need to. Of the three, this is the one I would least expect you to already know about.
>
> Thank you.

## The three points, in the user's own words

1. The new "Agent Map" is just awesome. It is really hard to design (I tried myself once) and it provides deep insight down to the agents transcripts. A real "value-add".

2. Might be a small change, but the most important of them all: The model and reasoning level are visible **all the time** and can be adjusted with one click. THIS cost me a lot of nerves, time and money before. Just imagine I run a deep research and it's accidentally still on Fable (MAX). I realized after a few minutes, fortunately. It was *really* bad.

3. Mighty important one too: The cache lifetime is now also shown. This is extremely helpful and has one interesting psychological side-effect that I am sure the anthropic guys missed: I feel compelled to get back to a project "while the cache is hot". I like it, because it nudges me ever-so-slightly towards going on, without being stressed (still taking my breaks when I feel I need one).

All three are kept; the user declined to cut one.

## Supporting observations

The prompt box shows both readouts in question: a clock icon with the remaining cache lifetime, and a pill naming the model and the mode.

Point 2 has independent corroboration in the user's own global configuration, which carries a standing rule that delegated work never runs on Fable, a model tier per stage of delegated work, and the instruction that models are always specified explicitly in workflows. The user wrote a policy to defend against this failure mode; the interface change addresses the same failure mode at the tool level.

Point 3 describes an effect rather than a feature, and an unintended one. Telemetry can show that people return to a session sooner; it cannot show why the pull does not feel like pressure. The agent-side operating guidance forbids scheduling work for the purpose of keeping the cache warm and calls it waste, so the incentive was considered on the agent side and switched off. The human-side effect runs in the opposite direction and appears to be a by-product of a readout added for cost transparency.

Recent changelog entries corroborate all three as real, nameable changes: background shells and other running tasks surfaced in the agent map with a stop control, and session cost and token usage shown in the account and usage dialog. The extension's own built-in feedback dialog is itself recent; before it existed, the same entry points opened a retired survey link.

## The channel

The chosen channel is the extension's own feedback dialog, reached by the `Report a problem` entry in the command menu or by typing `/feedback` or `/bug` with the message as the argument.

Findings that shaped the choice, each verified against primary sources:

- `/feedback` and `/bug` are the same path, not two channels. Anthropic's documentation states that `/feedback` opens the same dialog as `/bug` with the same consent step and sending rules, and that both submit through the same path. Earlier versions made them literal aliases.
- A submission is stored by Anthropic and, in the documentation's own wording, optionally becomes a public issue in the public Claude Code repository. No per-submission consent step is documented. The only documented opt-out disables the feedback command entirely, so it is not usable here.
- Such an issue is authored under the submitter's own GitHub account, not a service account. Ten distinct ordinary accounts were confirmed as authors of auto-filed issues.
- An automated title generator runs on every submission and has published unusable titles, including a refusal message, meta-commentary about the content not being a bug report, and a cloud account identifier lifted out of the body. Supplying a plain, declarative title is the only available lever against this.
- Purely appreciative content filed in that repository draws no human reply. Five real cases were examined; every one received an ill-fitting label and an automated close, several then locked.
- An automated triage workflow running a Claude model reads every new issue's full title and body. A message sent this way is therefore read by a model with near certainty, and by a person with low probability.
- The repository offers no alternative: freeform issues are disabled, discussions are disabled, no template fits appreciation, and none of the ninety labels covers it. Every published Anthropic mailbox is scoped to press, privacy, safety, security, or contract notices.

## Sending procedure

Order matters.

1. Create a genuinely new, empty directory and open that directory as the workspace in a new window. Closing the current project is not equivalent: with no folder open, the working directory falls back to an undocumented location.
2. Open no file in the editor. The extension transmits the open file's path even when nothing is selected.
3. Let the session run no tool at all. No file read, no shell command, no connected-server call. This keeps the report's error block empty, which is the exact mechanism that published another submitter's operating-system user name through a stack-trace path.
4. Invoke the dialog with the message as the argument, so the text prefills the report and the session transcript stays limited to that one message.
5. Leave the history scope at its default of the current session only. Never widen it.
6. Set the transcript toggle to no, if the dialog offers one.
7. Fill the title field with the plain declarative title above rather than leaving it to be generated.
8. Afterwards, note the feedback identifier if the dialog shows one, and check the public repository over the following days for an issue authored by the account. The author can edit the title and body and close the issue, but cannot delete it; only organisation administrators can, and no channel exists for requesting that.

## Residual exposure

The empty workspace closes the workspace-dependent vectors: project code and file contents, the project instruction file, the version-control remote, other sessions belonging to the same project, and — given step 3 — the error block.

The following travel regardless of workspace state, to Anthropic rather than to the public issue:

- The user-level instruction and rules files, which load in every project.
- The names of user-scoped connected servers, which appear in the tool list bundled with every report.
- Account identity, operating system, extension version, model in use, recent request identifiers, and a per-submission feedback identifier.

The following are published if the submission becomes a public issue: the message text verbatim, the environment block naming platform and version, the feedback identifier, and the author's GitHub account name. The user's GitHub account is a pseudonym that carries their real work but not their legal name or likeness, so attribution to it is acceptable by their own decision, and the message is written to be publishable as it stands.

One bridge from the pseudonym to the legal name remains: the session context may carry the account email address, which contains the user's surname. It would reach Anthropic only, which already holds both, and no examined public issue has ever contained a transcript. Step 6 closes it.

Retention of a submission is five years.
