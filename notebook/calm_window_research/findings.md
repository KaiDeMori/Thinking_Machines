# Calm window: findings

Checked on 2026-10-19 against the official docs (code.claude.com) and the changelog.
Prior notes: `from_memory.md`.
Fetched pages: `scratchpad/fetched/`.

## In one line

Two documented settings do most of the work: `includeGitInstructions` and `attribution`.
Both go into `~/.claude/settings.json`, which the extension and the CLI share.

## Try this first

Merge into `~/.claude/settings.json`.
Do not replace the file, and keep the JSON valid (a broken settings file is skipped as a whole).

```json
{
  "includeGitInstructions": false,
  "attribution": { "commit": "", "pr": "", "sessionUrl": false }
}
```

Then open a **new** conversation in the extension window.
The prompt is built when a conversation starts.
To undo: delete the two keys.

## Layer by layer

| # | Git layer (seen) | Knob | Status |
|---|---|---|---|
| 1 | Bash tool: Git section | `includeGitInstructions: false` | documented |
| 2 | PowerShell tool: git block | none found | unknown, see below |
| 3 | Attribution reminder | `attribution` | lines documented; the reminder block itself: test |
| 4 | `gitStatus` snapshot | `includeGitInstructions: false` | documented, needs 2.1.78 or later |
| 5 | "Is a git repository", `git init` hint | none found | tiny, skip |
| 6 | Worktree tools and `isolation` | none documented | skip |
| 7 | Git-flavored skill entries | `skillOverrides` | documented, small fish |

## Details

### includeGitInstructions

- Removes the built-in commit and PR instructions in the Bash tool's description, and the git status snapshot.
- Any settings file works. Default `true`.
- Env twin for one session: `CLAUDE_CODE_DISABLE_GIT_INSTRUCTIONS=1`, which wins over the setting.
- Added in 2.1.69.
  Fixed in 2.1.78: before that it did not suppress the git status section.

### attribution

- Object: `commit` (string), `pr` (string), `sessionUrl` (boolean).
- `"attribution": false` hides everything, but needs 2.1.281 or later.
  Older versions reject it and skip the whole settings file that holds it.
  The object form above works everywhere.
- `includeCoAuthoredBy` is deprecated since 2.0.62.
- Documented fallback: Claude is told that your own CLAUDE.md or memory rule about attribution takes precedence over the commit and PR lines (unless the line is set in managed settings).

### skillOverrides (small fish)

- Maps a skill name to `"on"`, `"name-only"`, `"user-invocable-only"` or `"off"`.
- Applies to the skill list Claude sees.
- Does not apply to plugin skills.
- Example: `"skillOverrides": { "security-review": "name-only" }`.
- Blunt version: `disableBundledSkills: true` removes all bundled skills and workflows.

### PowerShell tool (optional, your call)

- `CLAUDE_CODE_USE_POWERSHELL_TOOL=0` turns the tool off on Windows with Git Bash.
- That removes its git block and the rest of its description.
- It also removes native PowerShell for Claude.
- Set it under `env` in `settings.json`, or in the VS Code setting `claudeCode.environmentVariables`.
  The docs prefer Claude Code settings for shared config.

### Do not touch

- `disableWorkflows`: turns workflows off.

## Not found or not checked

- Whether `includeGitInstructions` also covers the PowerShell git block. The docs name only the Bash tool.
- Whether `attribution` drops the whole reminder block or only the lines in it.
- A way to hide `EnterWorktree`, `ExitWorktree` or the `isolation` parameter. A deny rule might work; not checked.
- Workflow agents: no documented answer.
  The docs say sessions with a replaced system prompt (`-p` with `--system-prompt` or `--agent`, or the Agent SDK) start without the snapshot anyway.
- The installed extension version.
- Unverified, from search summaries only: GitHub issues 45137 (closed June 2026) and 53259 report trailers surviving an empty `attribution`.

## Guardrails

- The removed Bash text carried "only when asked" and similar.
- The hall guide already says git usage is restricted.
- `calm-git status` replaces the snapshot on demand.

## Test

1. Add the two keys.
2. Open a new conversation.
3. Ask: "List everything in your context that mentions git."
4. Compare with the seven layers above.

## Status

Updated 2026-10-19, evening.

- Applied by Wally in the settings file (presumably `~/.claude/settings.json`): `includeGitInstructions: false` and `attribution: false`.
  `attribution` was first set as the object with empty strings, then switched to `false`.
- Installed extension: Insiders 2.1.301, so `false` is valid (needs 2.1.281 or later).
- Seen live, in the running conversation: after the object form was set, the long attribution reminder was replaced by a one-sentence "do not add attribution lines" reminder.
  So `attribution` replaces the reminder block instead of deleting it.
  No further change was visible after switching to `false`. A running conversation cannot show a removal.
- Open: the check in a new conversation.
  Expected missing: `snapshot in time`, `Commit or push only when the user asks`, `Co-Authored-By`, and with `false` hopefully `do not add attribution lines`.
  Expected present (controls): `--no-verify`, `Is a git repository`.
  If `snapshot in time` is found, the settings file was not applied.

## Sources

- https://code.claude.com/docs/en/settings-reference
- https://code.claude.com/docs/en/env-vars
- https://code.claude.com/docs/en/vs-code
- https://raw.githubusercontent.com/anthropics/claude-code/main/CHANGELOG.md

Unverified, third party:

- https://claudeissues.com/issue/45137-attribution-commit-does-not-disable-co-authored-by-trailer
- https://claudeissues.com/issue/53259-co-authored-by-system-prompt-overrides-claude-md-settings-json-and-skill-instruc
