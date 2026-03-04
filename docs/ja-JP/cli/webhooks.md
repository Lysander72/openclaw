---
x-i18n:
  source_path: docs/cli/webhooks.md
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
