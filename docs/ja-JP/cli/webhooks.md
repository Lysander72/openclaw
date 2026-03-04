---
x-i18n:
  generated_at: "2026-03-04T06:16:36Z"
  model: claude-opus-4-6
  provider: anthropic
  source_hash: 785ec62afe6631b340ce4a4541ceb34cd6b97704cf7a9889762cb4c1f29a5ca0
  source_path: cli/webhooks.md
  workflow: 15
summary: "`openclaw webhooks`（Webhookヘルパー + Gmail Pub/Sub）のCLIリファレンス"
read_when:
  - Gmail Pub/SubイベントをOpenClawに接続したいとき
  - Webhookヘルパーコマンドを使いたいとき
title: "webhooks"
---

# `openclaw webhooks`

Webhookヘルパーと統合機能（Gmail Pub/Sub、Webhookヘルパー）。

関連:

- Webhooks: [Webhook](/automation/webhook)
- Gmail Pub/Sub: [Gmail Pub/Sub](/automation/gmail-pubsub)

## Gmail

```bash
openclaw webhooks gmail setup --account you@example.com
openclaw webhooks gmail run
```

詳細は [Gmail Pub/Sub ドキュメント](/automation/gmail-pubsub) を参照してください。
