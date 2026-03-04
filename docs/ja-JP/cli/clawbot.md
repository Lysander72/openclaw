---
x-i18n:
  source_path: "docs/cli/clawbot.md"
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
