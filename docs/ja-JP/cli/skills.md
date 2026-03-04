---
x-i18n:
  generated_at: "2026-03-04T06:16:36Z"
  model: claude-opus-4-6
  provider: anthropic
  source_hash: 7878442c88a27ec8033f3125c319e9a6a85a1c497a404a06112ad45185c261b0
  source_path: cli/skills.md
  workflow: 15
summary: "`openclaw skills`（list/info/check）とスキル適格性のCLIリファレンス"
read_when:
  - 利用可能で実行準備ができたスキルを確認したいとき
  - スキルのバイナリ/環境変数/設定の不足をデバッグしたいとき
title: "skills"
---

# `openclaw skills`

スキル（バンドル + ワークスペース + マネージドオーバーライド）を検査し、適格なものと要件が不足しているものを確認します。

関連:

- スキルシステム: [Skills](/tools/skills)
- スキル設定: [Skills config](/tools/skills-config)
- ClawHubインストール: [ClawHub](/tools/clawhub)

## コマンド

```bash
openclaw skills list
openclaw skills list --eligible
openclaw skills info <name>
openclaw skills check
```
