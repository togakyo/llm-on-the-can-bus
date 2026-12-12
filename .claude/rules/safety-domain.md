---
paths:
  - "docs/src/domain/**"
  - "docs/src/application/**"
  - "SAFETY.md"
  - "test/safety.test.mjs"
  - "test/runtime-monitor.test.mjs"
  - "test/actuation.test.mjs"
---

# 安全審査・実行時保証の層

- `docs/src/domain/` は純粋なドメイン層。DOM、fetch、タイマー、console 出力などの I/O を入れない（タイムスタンプ用の `Date.now()` は既存のまま使ってよい）。
- 依存の向きは `infrastructure / UI → application → domain`。domain から application や infrastructure を import しない。
- 審査理由は `{ code, ...params }` の構造データで返し、人間向けの文言をドメインに書かない。`REASON` に code を足したら、`docs/src/i18n.js` の英語と日本語の両方に文言を足す。
- `POLICY` の値、`inspectFrame()` / `reviewProgram()` の判定、`ALLOWED_TX_IDS` を変えたら、同じ変更のなかで次の3つを行う。
  - `SAFETY_ENVELOPE_VERSION` を上げる。
  - `SAFETY.md` のルール一覧を更新する。
  - `test/safety.test.mjs` にテストを足す。継続監視に関わる変更なら `test/runtime-monitor.test.mjs` にも足す。
- 上限の緩和（周波数・輝度・継続時間の引き上げ、REJECT から CLAMP への格下げ、許可 CAN ID の追加）は、ユーザーが明示的に指示したときだけ行う。
- E-STOP 以外に、審査や TX ゲートを迂回する経路を作らない。
- `LightingProgram` の不正な状態遷移は例外のままにする。黙って先へ進む実装にしない。
- テストが落ちたら、期待値ではなく実装を直す。期待値を変えてよいのは、ルールそのものを意図して変えたときだけ。
- 手順は `/change-safety-rule` にある。
