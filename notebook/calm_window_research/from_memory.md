# Calm window: notes from memory

Written before any search.
Seen = observed in my own window this session.
Everything else is memory and unverified.
Confidence: high, medium, low.

## Scope

- Claudes in the Claude Code extension chat panel (VS Code Insiders).
- Stretch, only if cheap: Workflow agents.
- Documented knobs only.
- A free try beats a sure thing.

## Git layers (seen)

1. Bash tool description: a short "Git" section.
2. PowerShell tool description: a "For git commands" block.
3. Attribution system-reminder for commits and PRs.
4. `gitStatus` snapshot at session start.
5. Small fish: "Is a git repository" line, a `git init` hint in the session guidance.
6. Worktree bits: `isolation: "worktree"` on the Agent tool, deferred tools `EnterWorktree` and `ExitWorktree`.
7. Git-flavored entries in the skill list.

Heavy: 1 to 4.
Small: 5 to 7.

## Candidate knobs (memory)

### includeGitInstructions

- Settings JSON key, boolean, default true.
- Claim: `false` drops the built-in commit and PR instructions, maybe the status snapshot too.
- Env twin: `CLAUDE_CODE_DISABLE_GIT_INSTRUCTIONS`, wins when set.
- Confidence: medium.
- Open: does it touch the short bullets in the shell tool descriptions? Does it drop the snapshot?

### attribution

- Settings JSON key with `commit` and `pr`.
- Claim: an empty string hides that line.
- Replaces the deprecated `includeCoAuthoredBy`.
- Confidence: medium to high.
- Open: does it also remove the attribution reminder, or only its text?

### env for the extension

- Settings JSON key `env`.
- VS Code setting `claudeCode.environmentVariables` (name/value list).
- Confidence: medium.
- Open: do both exist, which one wins, same files in Insiders?

### small fish (low value)

- `permissions.deny` on `EnterWorktree` and `ExitWorktree`: I think a blanket deny hides a tool from the model. Confidence: low to medium.
- Hiding single skills: no clean setting that I remember. Confidence: low.

### fallback, no removal

- A line in CLAUDE.md or the hall guide steers behavior.
- The attribution reminder itself says user instructions take precedence.
- The noise stays in the window.

## Probably not for the extension window

- Replacing the whole system prompt (`--system-prompt` and friends): CLI and SDK.
- Output styles: heavy, not git-specific.
- Hooks: they can add context, not remove built-in text. Confidence: high.

## Practical notes

- The prompt is built at session start. A setting change shows in a new conversation.
- User settings: `~/.claude/settings.json`. Project: `.claude/settings.json`, `.claude/settings.local.json`.
- The removed text also holds guardrails ("only when asked", no `--no-verify`).
  The hall guide says "git usage is generally restricted". That should cover it.
- `calm-git status` replaces the snapshot on demand.

## To verify

- [ ] includeGitInstructions: real? what exactly goes away?
- [ ] attribution: real? does an empty string drop the reminder?
- [ ] extension: which settings files and env paths does it read?
- [ ] anything else documented that trims the prompt or the tool list?
- [ ] stretch: do Workflow agents inherit these settings?
