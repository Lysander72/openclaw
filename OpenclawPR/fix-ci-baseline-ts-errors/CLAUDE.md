# PR #31543: fix(types): resolve TS2556 spread error in skills-runtime test

- **URL:** https://github.com/openclaw/openclaw/pull/31543
- **Branch:** `fix/ci-baseline-ts-errors`
- **State:** OPEN
- **Scope:** 1 file, 1 line changed. No behavioral changes.

## What this PR does

Fixes tsgo TS2556 error in `src/agents/pi-embedded-runner/skills-runtime.test.ts` where a `vi.mock` wrapper used `(...args: unknown[]) => hoisted.loadWorkspaceSkillEntries(...args)`. Spreading `unknown[]` into a typed function isn't allowed by tsgo. Replaced with direct mock reference since the wrapper was a no-op passthrough.

## Previous scope (resolved upstream)

Originally fixed `message.channels`/`message.groups` TS2769 in `src/slack/monitor/events/messages.ts`. Upstream consolidated those handlers into a single `app.event("message", ...)` call, making our fix redundant. After rebase, only the skills-runtime test error remained.

## File changed

- `src/agents/pi-embedded-runner/skills-runtime.test.ts` (line 13)

## Verification commands

```bash
pnpm tsgo                                                           # zero errors (excl. tlon)
pnpm vitest run src/agents/pi-embedded-runner/skills-runtime.test.ts # 2/2 pass
```

## Status

- Rebased onto upstream/main (2026-03-03)
- Force-pushed to origin
- CI triggered (13+ checks running)
- PR title/body updated to reflect new scope
