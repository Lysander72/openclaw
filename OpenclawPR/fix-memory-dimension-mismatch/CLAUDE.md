# PR Handover: fix(memory): detect embedding dimension mismatch and warn on startup

## Priority: MEDIUM — silent data integrity failure, hard to diagnose

## GitHub Issue

**#32277** — [Bug] Memory indexer doesn't detect embedding dimension mismatch between stored vectors and active provider
https://github.com/openclaw/openclaw/issues/32277

## Issue Description

When switching memory search providers (e.g., from local `embeddinggemma-300M` [300-dim] to Gemini `gemini-embedding-001` [3072-dim]), the existing vector database silently returns zero or garbage results. The indexer:

1. Doesn't detect the dimension mismatch
2. Doesn't warn the user
3. `memory_search` appears to work but finds nothing relevant

### User Impact
- Silent data integrity failure — user thinks memory is working but it's broken
- Very hard to diagnose — no errors, no warnings, just empty results
- Common scenario: users switching between free/paid embedding providers

### Expected Behavior
- Detect mismatch on startup or first query
- Log a clear warning: `[memory] Dimension mismatch: stored vectors are 300-dim but active provider produces 3072-dim. Re-index required.`
- Optionally provide a CLI command to reindex

## Research Starting Points

### 1. Find the memory indexer and vector storage
```bash
grep -rn "embedding\|dimension\|vector" src/memory/ --include="*.ts" | head -30
```

### 2. Find where embeddings are stored and queried
```bash
grep -rn "embed\|vectorStore\|lancedb\|chromadb\|index" src/memory/ --include="*.ts" | head -30
```

### 3. Find where the embedding provider is configured
```bash
grep -rn "embeddingProvider\|embeddingModel\|embedding.*dimension" src/ --include="*.ts" | head -20
```

### 4. Find existing startup checks for memory
```bash
grep -rn "memory.*init\|memory.*boot\|memory.*start" src/ --include="*.ts" | head -20
```

## Fix Strategy

The fix should:
1. On memory system startup (or first query), compare:
   - Dimension of vectors already stored in the DB
   - Dimension produced by the currently active embedding provider
2. If they differ, log a prominent warning
3. Return an error or empty result with an explanation rather than garbage results

Likely approach:
```typescript
// On boot or first query:
const storedDim = await getStoredVectorDimension(); // e.g., query first vector, check its length
const activeDim = getActiveProviderDimension();     // from provider config/metadata
if (storedDim && activeDim && storedDim !== activeDim) {
  log.warn(`[memory] Dimension mismatch: stored vectors are ${storedDim}-dim but active provider produces ${activeDim}-dim. Memory search results will be unreliable. Run 'openclaw memory reindex' to fix.`);
}
```

## Verification Steps

1. `git fetch upstream main && git checkout -b fix/memory-dimension-mismatch upstream/main`
2. Apply the fix
3. Run memory-related tests:
   ```bash
   pnpm vitest run src/memory/
   pnpm vitest run --grep "memory\|embedding"
   ```
4. `pnpm tsgo` — zero errors
5. `pnpm check` — lint/format passes

## PR Details

- **Branch name:** `fix/memory-dimension-mismatch`
- **Commit message:** `fix(memory): warn on embedding dimension mismatch between stored vectors and active provider`
- **PR title:** `fix(memory): warn on embedding dimension mismatch between stored vectors and active provider`
- **PR body:**
  ```
  ## Summary
  - Detect when stored vector dimensions don't match the active embedding provider's output dimension
  - Log a clear warning on startup/first query so users know their memory search is broken
  - Prevents silent data integrity failures when switching embedding providers
  - Closes #32277

  ## Test plan
  - [ ] `pnpm vitest run src/memory/` — passes
  - [ ] `pnpm tsgo` — zero errors
  - [ ] `pnpm check` — passes
  - [ ] Manual: switch embedding provider, verify warning appears
  ```
- **Target reviewer:** @vincentkoc (OpenClaw maintainer) — request review in the PR
- **Merge authority:** steipete (Peter Steinberger) does most merges
- **Closes:** #32277

## Competing PRs

None. Zero competing PRs as of 2026-03-03.

## Risks

- Need to understand the vector storage backend (LanceDB? ChromaDB? Custom?) to know how to query stored vector dimensions
- The dimension might not be easily queryable — may need to embed a test string and compare lengths
- Some providers don't expose their dimension in config metadata — may need a lookup table or probe embedding

## Bot Review Prediction

- **Greptile:** 4/5 — detection logic is straightforward, may ask about the reindex command
- **Codex:** thumbs-up — clear defensive fix for data integrity
- **Barnacle:** `memory`, `size: S-M`

## Pre-Push Reminder

Before pushing, run `/pr-bot-preflight` to catch anything the review bots might flag.
