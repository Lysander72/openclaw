---
x-i18n:
  generated_at: "2026-03-04T06:16:36Z"
  model: claude-opus-4-6
  provider: anthropic
  source_hash: db7aae38b5f7a53cd1ef58545c5fd66238f89240f09e6acc775bac24dbcbbca1
  source_path: tools/reactions.md
  workflow: 15
summary: "チャネル間で共有されるリアクションのセマンティクス"
read_when:
  - 任意のチャネルでリアクションを扱うとき
title: "リアクション"
---

# リアクションツール

チャネル間で共有されるリアクションのセマンティクス:

- リアクションを追加する際、`emoji` は必須です。
- `emoji=""` はサポートされている場合、ボットのリアクションを削除します。
- `remove: true` はサポートされている場合、指定された絵文字を削除します（`emoji` が必要）。

チャネルごとの注意事項:

- **Discord/Slack**: 空の `emoji` はメッセージ上のボットのすべてのリアクションを削除します。`remove: true` はその絵文字のみを削除します。
- **Google Chat**: 空の `emoji` はメッセージ上のアプリのリアクションを削除します。`remove: true` はその絵文字のみを削除します。
- **Telegram**: 空の `emoji` はボットのリアクションを削除します。`remove: true` もリアクションを削除しますが、ツールのバリデーションのために空でない `emoji` が必要です。
- **WhatsApp**: 空の `emoji` はボットのリアクションを削除します。`remove: true` は空のemojiにマッピングされます（`emoji` は必要）。
- **Zalo Personal (`zalouser`)**: 空でない `emoji` が必要です。`remove: true` は指定された絵文字リアクションを削除します。
- **Signal**: `channels.signal.reactionNotifications` が有効な場合、受信リアクション通知はシステムイベントを発行します。
