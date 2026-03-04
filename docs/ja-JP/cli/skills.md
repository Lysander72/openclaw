---
x-i18n:
  source_path: docs/cli/skills.md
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
