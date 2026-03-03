# PR Handover: fix(ui): read version dynamically instead of hardcoded build-time value

## Priority: LOW — cosmetic bug, but easy win

## GitHub Issue

**#30922** — [Bug]: Web UI shows hardcoded version 2026.2.13 instead of package.json version 2026.2.26
https://github.com/openclaw/openclaw/issues/30922

## Issue Description

The Control UI / Web UI displays a hardcoded version string (2026.2.13) that doesn't update when the user upgrades OpenClaw. The CLI correctly shows the new version, but the web UI is stuck on the old one.

The version appears to be baked in at build time and never refreshed.

### User Impact
- Cosmetic only — the CLI and config show the correct version
- Confusing for users who just upgraded and see the old version in the web UI
- Multiple users have reported this

## Research Starting Points

### 1. Find the hardcoded version in the UI bundle
```bash
# Search for version strings in UI source
grep -rn "2026\.2\.13\|version\|VERSION" ui/src/ --include="*.ts" --include="*.tsx" --include="*.vue"

# Check if there's a build-time version injection
grep -rn "VITE_\|__VERSION__\|APP_VERSION\|buildVersion" ui/src/ ui/vite.config* ui/package.json
```

### 2. Check how version is currently set
- Look at `ui/vite.config.ts` or similar build config for `define` blocks
- Check if version is injected via `import.meta.env` or a global constant
- Look at the header component that displays the version

### 3. Check the gateway version endpoint
```bash
# The gateway likely has a version/health endpoint
grep -rn "version\|/health\|/status" src/gateway/server*.ts | head -20
```

### 4. Determine the right fix approach
Options (investigate which is best):
- **Option A:** Read version from `package.json` at build time via Vite `define` (may already be the intent but broken)
- **Option B:** Fetch version from the gateway's health/status endpoint at runtime
- **Option C:** Inject version via the gateway's initial page load response

## Investigation Approach

1. **Find where the version is displayed** in the UI components
2. **Trace back to where the version value comes from** (build-time constant? API call? hardcoded?)
3. **Check if there's already a gateway endpoint** that returns the version
4. **Choose the simplest fix** that aligns with existing patterns

## PR Details (draft — refine after investigation)

- **Branch name:** `fix/webui-dynamic-version`
- **Commit prefix:** `fix(ui):`
- **Target reviewer:** @vincentkoc (OpenClaw maintainer) — request review in the PR
- **Merge authority:** steipete (Peter Steinberger) does most merges
- **Reference issue:** Closes #30922
- **Labels expected:** `bug`, `app: web-ui`

## Risks

- The fix may touch the build pipeline (Vite config), which needs careful testing
- If version comes from a gateway API call, need to handle the async loading state
- Make sure the fix works for BOTH the standalone web UI and the Control UI embedded in the gateway
- **Check if existing PRs or recent commits already address this** — the version may have been updated in a newer release

## Competing Work Check

```bash
# Check for existing PRs
gh search prs --repo openclaw/openclaw --state open -- "version" "web ui" "hardcoded"

# Check recent commits
git log --oneline --all -- ui/src/ | head -20
```

## Bot Review Prediction

- **Greptile:** 3-5/5 — will check if fix covers all UI surfaces that display version
- **Codex:** May flag if version fetching has error handling gaps
- **Barnacle:** `app: web-ui`, `size: S` or `size: M`

## Pre-Push Reminder

Before pushing, run `/pr-bot-preflight` to catch anything the review bots might flag.
This invokes the pre-flight checklist based on observed bot behavior (barnacle, greptile, codex).
