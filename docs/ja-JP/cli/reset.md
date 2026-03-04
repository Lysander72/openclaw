---
summary: "`openclaw reset` のCLIリファレンス（ローカルの状態/設定をリセット）"
read_when:
  - CLIをインストールしたままローカルの状態を消去したいとき
  - 削除される内容をドライランで確認したいとき
title: "reset"
x-i18n:
  source_path: "docs/cli/reset.md"
  workflow: 15
---

# `openclaw reset`

ローカルの設定/状態をリセットします（CLIはインストールされたまま保持されます）。

```bash
openclaw reset
openclaw reset --dry-run
openclaw reset --scope config+creds+sessions --yes --non-interactive
```
