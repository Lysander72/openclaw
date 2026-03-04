---
x-i18n:
  generated_at: "2026-03-04T06:16:36Z"
  model: claude-opus-4-6
  provider: anthropic
  source_hash: 7f3fc8b246924edf48501785be2c0d356bd31bfbb133e75a139a5ee41dbf57f4
  source_path: cli/setup.md
  workflow: 15
summary: "`openclaw setup` のCLIリファレンス（設定とワークスペースの初期化）"
read_when:
  - 完全なオンボーディングウィザードなしで初回セットアップを行う場合
  - デフォルトのワークスペースパスを設定したい場合
title: "setup"
---

# `openclaw setup`

`~/.openclaw/openclaw.json` とエージェントワークスペースを初期化します。

関連：

- はじめに：[はじめに](/start/getting-started)
- ウィザード：[オンボーディング](/start/onboarding)

## 使用例

```bash
openclaw setup
openclaw setup --workspace ~/.openclaw/workspace
```

setup 経由でウィザードを実行するには：

```bash
openclaw setup --wizard
```
