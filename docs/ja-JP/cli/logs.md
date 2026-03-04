---
x-i18n:
  generated_at: "2026-03-04T06:16:36Z"
  model: claude-opus-4-6
  provider: anthropic
  source_hash: 81be02b6f8acad32ccf2d280827c7188a3c2f6bba0de5cbfa39fcc0bee3129cd
  source_path: cli/logs.md
  workflow: 15
summary: "`openclaw logs` のCLIリファレンス（RPC経由でGatewayログをtail）"
read_when:
  - SSH なしでリモートから Gateway ログを tail する必要がある場合
  - ツール用の JSON ログ行が必要な場合
title: "logs"
---

# `openclaw logs`

RPC 経由で Gateway ファイルログを tail します（リモートモードで動作）。

関連：

- ログの概要：[ログ](/logging)

## 使用例

```bash
openclaw logs
openclaw logs --follow
openclaw logs --json
openclaw logs --limit 500
openclaw logs --local-time
openclaw logs --follow --local-time
```

`--local-time` を使用すると、タイムスタンプがローカルタイムゾーンで表示されます。
