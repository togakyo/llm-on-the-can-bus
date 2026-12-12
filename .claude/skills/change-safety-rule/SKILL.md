---
name: change-safety-rule
description: 安全審査（docs/src/domain/safety.js の POLICY・inspectFrame・reviewProgram・ALLOWED_TX_IDS）や実行時保証（runtime-monitor.js）のルールを追加・変更・緩和するときの手順。点滅周波数、輝度の上限、走行中のポリシー、許可する CAN ID、ウォッチドッグを変えるときに使う。
---

# 安全ルールを変更する

## いつ使うか

- `POLICY` の値、`inspectFrame()` / `reviewProgram()` の判定、`ALLOWED_TX_IDS`、RTA の介入条件を変えるとき。
- ルールの緩和（上限の引き上げ、REJECT から CLAMP への格下げ、許可 CAN ID の追加）は、ユーザーが明示的に頼んだときだけ行う。頼まれていないのに緩和が必要に見えるときは、理由を説明して確認を取る。

## 手順

1. `SAFETY.md` と `docs/src/domain/safety.js` を読み、変えるルールと、その根拠（光過敏、グレア、警告灯との誤認など）を確認する。
2. 先にテストを書く。`test/safety.test.mjs` に、停車中と走行中（5 km/h 超）の両方の期待値を書く。継続監視に関わる変更なら `test/runtime-monitor.test.mjs` にも足す。`npm test` を実行し、新しいテストが失敗することを確かめる。
3. `safety.js` を変える。新しい審査理由が要るなら `REASON` に code を足し、`docs/src/i18n.js` に英日の文言を足す。
4. `SAFETY_ENVELOPE_VERSION` を上げる。
5. `SAFETY.md` のルール一覧を更新する。デモでの見え方が変わるなら、README.md と README.ja.md の結果の表も更新する。
6. `npm test` を通す。
7. デモでの確認をユーザーに頼む。`npm run serve` のあと、`?speed=0` と `?speed=60` にプリセット（`&preset=redflash` など）を付けて開き、停車中と走行中の結果が意図どおりかを見てもらう。
8. 報告には、変えたルール、変更前と変更後の `SAFETY_ENVELOPE_VERSION`、足したテスト、緩和を含むかどうかを書く。
