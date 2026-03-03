# PR Handover: fix(test): resolve Feishu hoisted mock export syntax error

## Priority: HIGHEST — 2 test suites broken on upstream/main

## Issue

Two Feishu extension test suites crash on import with:

```
SyntaxError: Cannot export hoisted variable. You can control hoisting behavior
by placing the import from this file first.
```

Failing suites (on current upstream/main `b1cc8ffe9`):
- `extensions/feishu/src/monitor.startup.test.ts`
- `extensions/feishu/src/monitor.webhook-security.test.ts`

Both import `probeFeishuMock` from `extensions/feishu/src/monitor.test-mocks.ts`.

**27 other Feishu test suites pass.** This is an isolated issue in the shared mock module.

## Root Cause

`monitor.test-mocks.ts` line 3 does:

```typescript
export const probeFeishuMock: ReturnType<typeof vi.fn> = vi.hoisted(() => vi.fn());
```

Vitest's `vi.hoisted()` rewrites the variable initialization at the top of the module scope. When the result is **exported**, Vitest's hoisting transform produces invalid ESM — you can't export a variable that gets hoisted above the export statement. This is a known Vitest limitation.

Note: commit `033c731f1` ("fix(ci): annotate feishu hoisted mock type") tried to fix this by adding a type annotation, but that doesn't address the fundamental hoisting/export conflict.

## The Fix

Replace the exported `vi.hoisted()` with a plain `vi.fn()` assignment. The `vi.hoisted()` wrapper is only needed when you need the mock to be available before `vi.mock()` factories run — but since `vi.mock()` calls in the same file are also hoisted, a plain `vi.fn()` declared before `vi.mock()` in the same module works fine.

### Option A: Remove vi.hoisted() (simplest — recommended)

Edit `extensions/feishu/src/monitor.test-mocks.ts`:

```typescript
// BEFORE (broken):
export const probeFeishuMock: ReturnType<typeof vi.fn> = vi.hoisted(() => vi.fn());

// AFTER (fixed):
export const probeFeishuMock = vi.fn();
```

This works because the `vi.mock()` factories in the same file reference `probeFeishuMock` — and both the variable and the `vi.mock()` call get hoisted together. The `vi.hoisted()` wrapper was unnecessary here.

### Option B: Inline the mock in each test file (more invasive)

If Option A doesn't work (i.e., mock isn't initialized before the `vi.mock` factory runs), follow the pattern used by `channel.test.ts` which works:

```typescript
// In each test file that needs it:
const probeFeishuMock = vi.hoisted(() => vi.fn());
// Then vi.mock inline...
```

**Try Option A first** — it's the minimal change.

## Verification Steps

1. `git fetch upstream main && git checkout -b fix/feishu-hoisted-mock-export upstream/main`
2. Apply the fix to `extensions/feishu/src/monitor.test-mocks.ts`
3. Run the failing tests:
   ```bash
   pnpm vitest run extensions/feishu/src/monitor.startup.test.ts
   pnpm vitest run extensions/feishu/src/monitor.webhook-security.test.ts
   ```
4. Run ALL Feishu tests to verify no regressions:
   ```bash
   pnpm vitest run extensions/feishu/
   ```
   Expected: 29 suites pass, 0 fail (220+ tests)
5. `pnpm tsgo` — zero errors
6. `pnpm check` — lint/format pass

## PR Details

- **Branch name:** `fix/feishu-hoisted-mock-export`
- **Commit message:** `fix(test): resolve Feishu hoisted mock export syntax error`
- **PR title:** `fix(test): resolve Feishu hoisted mock export syntax error`
- **PR body:**
  ```
  ## Summary
  - Fix 2 Feishu extension test suites that crash with `SyntaxError: Cannot export hoisted variable`
  - Root cause: `vi.hoisted()` result cannot be exported from a shared mock module (Vitest limitation)
  - Fix: replace `vi.hoisted(() => vi.fn())` with plain `vi.fn()` since hoisting is unnecessary here

  ## Test plan
  - [ ] `pnpm vitest run extensions/feishu/` — 29/29 suites pass, 220+ tests pass
  - [ ] `pnpm tsgo` — zero errors
  - [ ] `pnpm check` — passes
  ```
- **Target reviewer:** @vincentkoc (OpenClaw maintainer) — request review in the PR
- **Merge authority:** steipete (Peter Steinberger) does most merges
- **Closes:** No GitHub issue filed (test infrastructure bug)

## Key Files

| File | Role |
|------|------|
| `extensions/feishu/src/monitor.test-mocks.ts` | **Fix here** — line 3, remove `vi.hoisted()` wrapper |
| `extensions/feishu/src/monitor.startup.test.ts` | Failing test — imports from mock module |
| `extensions/feishu/src/monitor.webhook-security.test.ts` | Failing test — imports from mock module |
| `extensions/feishu/src/channel.test.ts` | Working reference — uses inline `vi.hoisted()` (not exported) |

## Competing PRs

None. PR #21500 ("fix(test): resolve vi.mock hoisting failures on macOS runners") is a different issue (macOS-specific hoisting, not export-related).

## Context

- Commit `033c731f1` tried to fix this by adding a type annotation — didn't help
- The `channel.test.ts` file works because it uses inline `vi.hoisted()` without exporting
- Extensions tests ARE run in CI (path `extensions/*` triggers `run_node=true`)

## Bot Review Prediction

- **Greptile:** 5/5 — single-line test infra fix, zero behavioral change
- **Codex:** thumbs-up — test-only change
- **Barnacle:** `size: XS`

## Pre-Push Reminder

Before pushing, run `/pr-bot-preflight` to catch anything the review bots might flag.
This invokes the pre-flight checklist based on observed bot behavior (barnacle, greptile, codex).
