# OpenClaw PR Candidates

Each folder contains a `CLAUDE.md` handover file. Navigate into a folder and run `claude` to start a Claude Code CLI session that will pick up the handover context automatically.

## Active Candidates

| #   | Folder                           | Difficulty | Issue  | Status                                     |
| --- | -------------------------------- | ---------- | ------ | ------------------------------------------ |
| 1   | `fix-memory-dimension-mismatch/` | Medium     | #32277 | Silent data integrity bug, 0 competing PRs |

## In Flight

| Folder                            | PR     | Status                                                           |
| --------------------------------- | ------ | ---------------------------------------------------------------- |
| `InlineImages/`                   | #23764 | Awaiting review — maintainers investigating, 27 files, +1846/-66 |
| `fix-controlui-webhook-405/`      | #32311 | Awaiting review (closes #31983 + #32275)                         |
| `fix-feishu-hoisted-mock-export/` | #32128 | Awaiting review                                                  |
| `fix-no-reply-token-leak/`        | #32183 | **MERGED** by Takhoffman                                         |
| `fix-api-key-warning-ux/`         | #32170 | Closed (pruned by maintainer)                                    |

## Retired

| Folder                                    | Reason                                                                       |
| ----------------------------------------- | ---------------------------------------------------------------------------- |
| ~~`fix-tsgo-gateway-auth-rename/`~~       | Fixed upstream (commit `8e48f7e35`)                                          |
| ~~`fix-heartbeat-ok-leak/`~~              | Fixed upstream (commit `a3c5d21b4`)                                          |
| ~~`fix-feishu-startup-assertions/`~~      | Resolved by PR #32128 (same root cause)                                      |
| ~~`fix-no-reply-token-leak/`~~            | Superseded existing PRs — our #32183 fixes a real precedence bug they missed |
| ~~`fix-webui-hardcoded-version/`~~        | Covered by existing PRs #31460, #30928, #27708                               |
| ~~`fix-sandbox-dangerously-allow-drop/`~~ | Already fixed upstream (confirmed by commenter on #31931)                    |

## Workflow

```bash
# 1. Pick a candidate
cd OpenclawPR/fix-controlui-webhook-405

# 2. Start Claude Code CLI (picks up CLAUDE.md automatically)
claude

# 3. Tell it to execute the fix
# Claude will read the CLAUDE.md handover and know exactly what to do

# 4. Before pushing, run the pre-flight skill
# Type: /pr-bot-preflight
```

## Pre-existing

| Folder          | Description                                    |
| --------------- | ---------------------------------------------- |
| `InlineImages/` | TUI inline image rendering PR work (PR #23764) |

## Maintainers

- **@vincentkoc** (Vincent Koc) — OpenClaw maintainer, AI Research Eng + DevRel @ Comet. Request review on PRs via `@vincentkoc`.
- **steipete** (Peter Steinberger) — does ~50% of all merge commits. Primary merge authority.

Both prefer:

- Conventional commit messages (`fix(scope): description`)
- Single-purpose PRs (don't bundle unrelated fixes)
- Proof of verification (`pnpm tsgo` passes, tests pass)

## Skill: pr-bot-preflight

All handovers reference the `pr-bot-preflight` skill. Invoke it with `/pr-bot-preflight` before pushing any PR. It runs pre-flight checks based on observed behavior of three review bots:

- **openclaw-barnacle** — triage/labels, dirty-PR detection
- **greptile-apps** — semantic review with 0-5 confidence scores
- **chatgpt-codex-connector** — P1/P2 priority code review
