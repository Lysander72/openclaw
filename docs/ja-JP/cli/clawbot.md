---
x-i18n:
  generated_at: "2026-03-04T06:16:36Z"
  model: claude-opus-4-6
  provider: anthropic
  source_hash: 1db82065ecb0107d1ab1a2c6ddaee9df1dd02b983ca1f759974c9d73f0ee3bde
  source_path: cli/clawbot.md
  workflow: 15
summary: "`openclaw clawbot`（レガシーエイリアス名前空間）のCLIリファレンス"
read_when:
  - 古いスクリプトで `openclaw clawbot ...` を使用している場合
  - 現在のコマンドへの移行ガイダンスが必要な場合
title: "clawbot"
---

# `openclaw clawbot`

後方互換性のために維持されているレガシーエイリアス名前空間です。

現在サポートされているエイリアス：

- `openclaw clawbot qr`（[`openclaw qr`](/cli/qr) と同じ動作）

## 移行

モダンなトップレベルコマンドを直接使用することを推奨します：

- `openclaw clawbot qr` -> `openclaw qr`
