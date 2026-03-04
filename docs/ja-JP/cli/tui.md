---
x-i18n:
  generated_at: "2026-03-04T06:16:36Z"
  model: claude-opus-4-6
  provider: anthropic
  source_hash: aa6f37b960926997a3c80f8d429e0b1c634dfa622da224b0a70ca79f15701c91
  source_path: cli/tui.md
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
