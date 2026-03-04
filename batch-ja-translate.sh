#!/bin/bash
# Batch Japanese translation PR creator
# Creates individual PRs for each doc file translation

set -e

REPO_DIR="/home/ubuntu/openclaw"
CLAUDE="/home/ubuntu/.npm-global/bin/claude"
cd "$REPO_DIR"

# Files to translate (source path relative to docs/)
FILES=(
  "cli/docs.md"
  "cli/dashboard.md"
  "cli/reset.md"
  "cli/uninstall.md"
  "gateway/network-model.md"
  "cli/clawbot.md"
  "cli/health.md"
  "help/index.md"
  "start/quickstart.md"
  "cli/dns.md"
  "cli/tui.md"
  "tools/reactions.md"
  "cli/agent.md"
  "cli/webhooks.md"
  "cli/skills.md"
  "cli/status.md"
  "cli/logs.md"
  "help/scripts.md"
  "reference/credits.md"
  "cli/setup.md"
)

# Slug for branch names
slug() {
  echo "$1" | sed 's|/|-|g; s|\.md||'
}

for f in "${FILES[@]}"; do
  SLUG=$(slug "$f")
  BRANCH="docs/ja-$(slug "$f")"
  SRC="docs/$f"
  DST="docs/ja-JP/$f"
  DST_DIR=$(dirname "$DST")
  
  echo "=== Translating $f → $DST (branch: $BRANCH) ==="
  
  # Create branch from upstream/main
  git fetch upstream main 2>/dev/null
  git checkout upstream/main 2>/dev/null
  git checkout -b "$BRANCH" 2>/dev/null || { echo "Branch $BRANCH exists, skipping"; continue; }
  
  # Create target directory
  mkdir -p "$DST_DIR"
  
  # Read source and translate using Claude Code (non-interactive)
  SOURCE_CONTENT=$(cat "$SRC")
  
  # Use claude to translate
  echo "Translating with Claude Code..."
  $CLAUDE -p --dangerously-skip-permissions "Translate the following OpenClaw documentation file from English to Japanese. Keep all markdown formatting, code blocks, frontmatter structure, and links intact. Add x-i18n frontmatter after the existing frontmatter fields:
  x-i18n:
    source_path: \"$f\"
    workflow: 15

Write ONLY the translated content to stdout, nothing else.

Source file ($SRC):
$SOURCE_CONTENT" > "$DST"
  
  # Verify file was created and has content
  if [ ! -s "$DST" ]; then
    echo "ERROR: Translation failed for $f, skipping"
    git checkout upstream/main 2>/dev/null
    git branch -D "$BRANCH" 2>/dev/null
    continue
  fi
  
  # Commit
  git add "$DST"
  TITLE_PART=$(echo "$f" | sed 's|\.md||; s|/|: |g')
  git commit -m "docs(ja-JP): add Japanese translation for $TITLE_PART"
  
  # Push
  git push fork "$BRANCH" 2>&1
  
  # Create PR
  PR_TITLE="docs(ja-JP): add Japanese translation for $TITLE_PART"
  PR_BODY="Adds Japanese translation of \`$SRC\` to improve documentation accessibility for Japanese-speaking users.

- Source: \`$SRC\`
- Translation: \`$DST\`"
  
  gh pr create --repo openclaw/openclaw --base main --head "cl-victor1:$BRANCH" \
    --title "$PR_TITLE" --body "$PR_BODY" 2>&1
  
  echo "=== Done: $f ==="
  echo ""
  
  # Small delay to avoid rate limiting
  sleep 3
done

echo "All translations complete!"
