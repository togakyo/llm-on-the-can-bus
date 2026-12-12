---
paths:
  - "README.md"
  - "README.ja.md"
  - "ARCHITECTURE.md"
  - "SAFETY.md"
  - "docs/index.html"
  - "docs/styles.css"
  - "docs/src/app.js"
  - "docs/src/i18n.js"
  - "docs/src/infrastructure/planners.js"
---

# README・デモ UI

- README.md（英語）と README.ja.md（日本語）は同じ構成に保つ。片方だけを直さない。
- README からデモへのディープリンク（`?lang=…&speed=60&preset=redflash`、`preset=glare`、`preset=strobe`）を張っている。`PRESETS`（`docs/src/infrastructure/planners.js`）の `key` や、`docs/src/app.js` でのクエリの解釈を変えるときは、両言語版の README のリンクも直す。
- README の「停車中／60km/h 走行中」の表には、実際の審査結果（PASS / CLAMP / REJECT の件数）を載せている。安全ルールを変えたら、デモで結果を確かめて表を更新する。
- UI の文言は `docs/src/i18n.js` の英日の辞書に置く。片方の言語だけに文言を足さない。
- `docs/` は GitHub Pages でそのまま公開される。外部 CDN、ビルド手順、追加の依存を入れない。
- LLM の出力（プログラムのタイトル、モデル名、rationale）は信頼しない。`innerHTML` で組み立てる行に値を入れるときは、`docs/src/html.js` の `escapeHtml` を必ず通す。`textContent` で足りるならそちらを使う。
- `docs/index.html` の CSP（`script-src 'self'` など）を緩めない。インラインのスクリプトやスタイル属性、外部のスクリプトを足さない。接続先を増やすときは `connect-src` に明示する。
