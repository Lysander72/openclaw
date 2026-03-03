# PR Handover: fix(gateway): allow webhook POSTs through controlUi routing when basePath is set

## Priority: CRITICAL — regression in 2026.3.1, breaks ALL webhook channels

## GitHub Issue

**#31983** — 2026.3.1: controlUi HTTP handler blocks all webhook POSTs with 405
https://github.com/openclaw/openclaw/issues/31983

## Issue Description

After upgrading to 2026.3.1, ALL HTTP webhook POST requests (BlueBubbles, Mattermost, etc.) return `405 Method Not Allowed`. The control UI's HTTP handler rejects **all** non-GET/HEAD methods **before** checking whether the URL actually belongs to the control UI.

This only triggers when `controlUiBasePath` is set (e.g. `/openclaw`). When basePath is empty (root-mounted SPA), the bug does not occur because a separate code path correctly returns `not-control-ui` for non-read methods.

### User Impact
- **All webhook-based channels broken** — BlueBubbles, Mattermost, any plugin using HTTP webhooks
- Gateway reports channels as `OK` in `openclaw status --deep`, but incoming webhooks never arrive
- Users must downgrade to work around this

## Root Cause (verified in source)

`classifyControlUiRequest` in `src/gateway/control-ui-routing.ts` has two code paths:

1. **Empty basePath** (lines 28-30): Returns `not-control-ui` for non-read methods → webhooks fall through correctly
2. **Non-empty basePath** (lines 35-39): Checks URL path match BEFORE method → **405s all POSTs under basePath**

```typescript
// src/gateway/control-ui-routing.ts:35-39  (THE BUG)
if (!pathname.startsWith(`${basePath}/`) && pathname !== basePath) {
  return { kind: "not-control-ui" };  // outside basePath — pass through (correct)
}
if (!isReadHttpMethod(method)) {
  return { kind: "method-not-allowed" };  // ALL non-GET inside basePath → 405 (WRONG)
}
```

The handler ordering in `server-http.ts` already puts plugin HTTP routes **before** control-ui routes (commit `41c8734afd`), but when basePath is set, `classifyControlUiRequest` **claims** the request with a 405 instead of letting it fall through to plugin handlers.

## The Fix

In `src/gateway/control-ui-routing.ts`, make the non-empty basePath branch match the empty basePath behavior for non-read methods:

```typescript
// BEFORE (broken):
if (!pathname.startsWith(`${basePath}/`) && pathname !== basePath) {
  return { kind: "not-control-ui" };
}
if (!isReadHttpMethod(method)) {
  return { kind: "method-not-allowed" };
}

// AFTER (fixed):
if (!pathname.startsWith(`${basePath}/`) && pathname !== basePath) {
  return { kind: "not-control-ui" };
}
if (!isReadHttpMethod(method)) {
  return { kind: "not-control-ui" };  // let non-read methods fall through to plugin handlers
}
```

This is a 1-word change: `"method-not-allowed"` → `"not-control-ui"`.

### Why this is correct

- The empty-basePath path already does exactly this (line 29-30)
- Plugin HTTP routes run before control-ui in the stage pipeline (`server-http.ts:590-625`)
- If no plugin claims the POST, the request will naturally 404 — no need for the control-ui handler to 405 it
- The SPA only serves GET/HEAD for static assets; non-read methods to SPA paths are already meaningless

## Verification Steps

1. `git fetch upstream main && git checkout -b fix/controlui-webhook-405 upstream/main`
2. Apply the 1-word fix in `src/gateway/control-ui-routing.ts`
3. Update the test at `src/gateway/control-ui.http.test.ts:405` — change from asserting 405 to asserting `handled === false` (pass-through)
4. Run tests:
   ```bash
   pnpm vitest run src/gateway/control-ui.http.test.ts
   pnpm vitest run src/gateway/control-ui-routing.test.ts
   pnpm vitest run src/gateway/gateway-misc.test.ts
   ```
5. `pnpm tsgo` — zero errors
6. `pnpm check` — lint/format passes

## Key Files

| File | Role |
|------|------|
| `src/gateway/control-ui-routing.ts` | **Fix here** — line 38, change `"method-not-allowed"` → `"not-control-ui"` |
| `src/gateway/control-ui.ts` | `handleControlUiHttpRequest` — calls `classifyControlUiRequest` |
| `src/gateway/control-ui-http-utils.ts` | `isReadHttpMethod`, `respondMethodNotAllowed` utilities |
| `src/gateway/server-http.ts` | Handler ordering — plugins before control-ui (lines 590-625) |
| `src/gateway/control-ui.http.test.ts` | **Update test** — line 405, POST under basePath should pass through |
| `src/gateway/control-ui-routing.test.ts` | Unit tests for `classifyControlUiRequest` — may need update |

## PR Details

- **Branch name:** `fix/controlui-webhook-405`
- **Commit message:** `fix(gateway): let non-GET requests fall through controlUi routing when basePath is set`
- **PR title:** `fix(gateway): let non-GET requests fall through controlUi routing when basePath is set`
- **PR body:**
  ```
  ## Summary
  - Fix 2026.3.1 regression where ALL webhook POST requests return 405 when `controlUiBasePath` is set
  - Root cause: `classifyControlUiRequest` returns `method-not-allowed` for non-GET methods under basePath, blocking plugin webhook handlers
  - Fix: return `not-control-ui` instead (matching the empty-basePath behavior), so requests fall through to plugin HTTP handlers
  - Closes #31983

  ## Test plan
  - [ ] `pnpm vitest run src/gateway/control-ui.http.test.ts` — updated assertion for POST under basePath
  - [ ] `pnpm vitest run src/gateway/control-ui-routing.test.ts` — passes
  - [ ] `pnpm vitest run src/gateway/gateway-misc.test.ts` — passes
  - [ ] `pnpm tsgo` — zero errors
  - [ ] `pnpm check` — passes
  ```
- **Target reviewer:** @vincentkoc (OpenClaw maintainer) — request review in the PR
- **Merge authority:** steipete (Peter Steinberger) does most merges
- **Closes:** #31983, #32275 (BlueBubbles webhook broken — same root cause: 405 on POST)

## Competing PRs

None. Zero competing PRs as of 2026-03-02.

## Context

- Commit `b13d48987c` introduced `control-ui-routing.ts` with the basePath `method-not-allowed` branch
- Commit `41c8734afd` (#31885) fixed ordering for the empty-basePath case but missed the non-empty-basePath branch
- The `handleControlUiHttpRequest` function is registered as a stage in `createGatewayHttpServer` — plugins run first, control-ui runs after

## Bot Review Prediction

- **Greptile:** 5/5 — single-word fix to a clear regression with test update
- **Codex:** thumbs-up — fixes a documented regression, test coverage included
- **Barnacle:** `gateway`, `size: XS`, `regression`

## Pre-Push Reminder

Before pushing, run `/pr-bot-preflight` to catch anything the review bots might flag.
This invokes the pre-flight checklist based on observed bot behavior (barnacle, greptile, codex).
