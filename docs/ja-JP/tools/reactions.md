---
x-i18n:
  source_path: docs/tools/reactions.md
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
