---
x-i18n:
  source_path: docs/cli/tui.md
  workflow: 15
summary: "`openclaw tui`（Gatewayに接続するターミナルUI）のCLIリファレンス"
read_when:
  - Gateway用のターミナルUIを使いたいとき（リモート対応）
  - スクリプトからurl/token/sessionを渡したいとき
title: "tui"
---

# `openclaw tui`

Gatewayに接続するターミナルUIを開きます。

関連:

- TUIガイド: [TUI](/web/tui)

## 使用例

```bash
openclaw tui
openclaw tui --url ws://127.0.0.1:18789 --token <token>
openclaw tui --session main --deliver
```
