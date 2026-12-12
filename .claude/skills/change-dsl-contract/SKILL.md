---
name: change-dsl-contract
description: 照明 DSL の契約（ゾーン、エフェクト、色名、正規化、規則ベースのフォールバック、LLM へのプロンプト、POST /plan の JSON）を変えるときの手順。JS・Python・Rust・Unity の実装を揃えて更新する。
---

# DSL 契約を変更する

## いつ使うか

- エフェクトや色名を足す・変える、ゾーンを足す、`normalizeDsl` の矯正ルールや規則ベースのフォールバックを変える、`/plan` の入出力を変えるとき。

## 手順

1. JS の実装で仕様を決める。`docs/src/domain/program.js` と `docs/src/domain/signals.js` を変え、`test/program.test.mjs` にテストを足す。
2. `ai/planner_core.py` を同じ内容に揃える。`SYSTEM_PROMPT` と `DSL_SCHEMA_HINT` も直し、`ai/test_planner_core.py` にテストを足す。
3. `backend-rs/src/planner_core.rs` を同じ内容に揃える。`system_prompt()` も直し、同じファイルの `#[cfg(test)]` のモジュールにテストを足す。
4. ゾーンを足す場合は、さらに次を行う。
   - `ALLOWED_TX_IDS` に CAN ID が増えるので、安全ルールの変更として `/change-safety-rule` の手順を行う。
   - 3D の形状（`docs/src/infrastructure/cabin3d.js` と `unity/Scripts/CabinMockRig.cs`）に同じ座標で足す。
   - ARCHITECTURE.md の CAN シグナル表を更新する。
5. 3つのテストを実行する。
   - `npm test`
   - `python3 -m unittest discover -s ai -q`
   - `cargo test --manifest-path backend-rs/Cargo.toml`
6. 報告には、3つの実装それぞれで変えた箇所と、各テストの結果を書く。
