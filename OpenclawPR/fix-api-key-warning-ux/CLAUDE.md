# PR Handover: fix(errors): improve auth error message when API key is missing for selected model

## Priority: MEDIUM — UX bug, 0 comments, 0 competing PRs

## GitHub Issue

**#31544** — [Bug]: Warning Message When Selecting a Model with API KEY Not Configured is Not Helpful
https://github.com/openclaw/openclaw/issues/31544

## Issue Description

When a user selects a model in TUI (`/model`) but doesn't have the API key configured, they get a dense, confusing error:

```
⚠️ Agent failed before reply: All models failed (2): google/gemini-3-flash-preview: No API key found for provider
 "google". Auth store: /home/arjuna/.openclaw/agents/main/agent/auth-profiles.json (agentDir:
 /home/arjuna/.openclaw/agents/main/agent). Configure auth for this agent (openclaw agents add <id>) or copy
 auth-profiles.json from the main agentDir. (auth) | openai-codex/gpt-5.3-codex: OAuth token refresh failed for
 openai-codex: Failed to refresh OAuth token for openai-codex. Please try again or re-authenticate. (auth).
 Logs: openclaw logs --follow
```

**Expected:** A clear, actionable message like:
> "No API key found for provider "google". Set GEMINI_API_KEY in your environment or run `openclaw auth add google`."

## Error Flow (already researched)

The error surfaces through 4 layers:

| Layer | File | Line(s) | Role |
|-------|------|---------|------|
| 1. Auth resolution | `src/agents/model-auth.ts` | ~228 | Throws "No API key found for provider" |
| 2. Error classification | `src/agents/pi-embedded-helpers/errors.ts` | 684 | Matches `"no api key found"` as auth error |
| 3. Fallback aggregation | `src/agents/model-fallback.ts` | ~129 | Throws "All models failed (N): ..." |
| 4. User display | `src/auto-reply/reply/agent-runner-execution.ts` | ~577 | Renders "⚠️ Agent failed before reply: ..." |

## Fix Strategy

The best approach is to **improve the error at the source** (layer 1) rather than trying to parse/reformat at the display layer:

### Option A: Better error message in model-auth.ts (simplest)

In `src/agents/model-auth.ts` around line 228, improve the thrown error message to include:
- The environment variable name for the provider (e.g., `GEMINI_API_KEY`, `OPENAI_API_KEY`)
- A simpler setup command (e.g., `openclaw auth add google`)
- Drop the technical details (auth store path, agentDir) from the user-facing message

```typescript
// BEFORE:
throw new Error(
  [
    `No API key found for provider "${provider}".`,
    `Auth store: ${authStorePath} (agentDir: ${resolvedAgentDir}).`,
    `Configure auth for this agent (openclaw agents add <id>) or copy auth-profiles.json from the main agentDir.`,
  ].join(" "),
);

// AFTER (draft — verify provider-to-envvar mapping exists):
throw new Error(
  [
    `No API key found for provider "${provider}".`,
    `Run \`openclaw auth add ${provider}\` to configure it.`,
  ].join(" "),
);
```

### Option B: Special-case auth errors at the display layer

In `src/auto-reply/reply/agent-runner-execution.ts` around line 577, detect auth errors and show a friendlier message instead of dumping the raw error.

### Option C: Both — clean source message + friendlier display

**Recommend starting with Option A** — it's the smallest change with the biggest impact.

## Investigation Steps

1. Read `src/agents/model-auth.ts` — understand `resolveApiKeyForProvider()` fully
2. Check if there's a mapping from provider name to env var name (e.g., `google` → `GEMINI_API_KEY`)
3. Search for `resolveEnvApiKey` to find the env var resolution logic
4. Read `src/auto-reply/reply/agent-runner-execution.ts` lines 470-580 for the display logic
5. Decide which layer to fix (A, B, or C)
6. Write the fix and test it

## Verification Steps

1. `git fetch upstream main && git checkout -b fix/auth-error-message-ux upstream/main`
2. Apply the fix
3. `pnpm tsgo` — zero errors
4. `pnpm check` — lint/format passes
5. Manual test: run `openclaw tui`, `/model`, select a model without API key, verify improved message
6. Check if any tests assert on the old error message: `grep -rn "No API key found" src/ --include="*.test.ts"`

## PR Details

- **Branch name:** `fix/auth-error-message-ux`
- **Commit message:** `fix(errors): simplify auth error message when API key is missing`
- **PR title:** `fix(errors): simplify auth error message when API key is missing`
- **PR body:**
  ```
  ## Summary
  - Improve the error message shown when a user selects a model without a configured API key
  - Replace dense technical output (auth store paths, agentDir) with actionable setup instructions
  - Closes #31544

  ## Test plan
  - [ ] `pnpm tsgo` — zero errors
  - [ ] `pnpm check` — passes
  - [ ] Manual test: `/model` → select unconfigured provider → verify clear error message
  - [ ] Existing tests pass (no hardcoded assertions on old message text)
  ```
- **Target reviewer:** @vincentkoc (OpenClaw maintainer) — request review in the PR
- **Merge authority:** steipete (Peter Steinberger) does most merges
- **Closes:** #31544

## Key Search Commands

```bash
# Find the error generation
grep -rn "No API key found" src/

# Find env var mapping per provider
grep -rn "resolveEnvApiKey\|envApiKey\|API_KEY" src/agents/model-auth.ts

# Find provider name to env var mapping
grep -rn "GEMINI_API_KEY\|OPENAI_API_KEY\|ANTHROPIC_API_KEY" src/

# Check for test assertions on old message
grep -rn "No API key found\|Auth store:" src/ --include="*.test.ts"

# Find the display layer
grep -rn "Agent failed before reply" src/
```

## Risks

- Changing error messages may break tests that assert on exact strings
- Need to verify there's a provider → env var name mapping available
- The fallback aggregation (layer 3) concatenates multiple errors — need to ensure the new message reads well when multiple models fail

## Bot Review Prediction

- **Greptile:** 3-5/5 — will check if message change is consistent across surfaces
- **Codex:** May flag P2 if error handling path isn't complete
- **Barnacle:** `agents`, `size: S`

## Pre-Push Reminder

Before pushing, run `/pr-bot-preflight` to catch anything the review bots might flag.
