---
paths:
  - "docs/src/domain/program.js"
  - "docs/src/domain/signals.js"
  - "docs/src/infrastructure/planners.js"
  - "docs/src/infrastructure/cabin3d.js"
  - "ai/**"
  - "backend-rs/src/**"
  - "unity/Scripts/**"
---

# DSL 契約の同期

照明 DSL の契約（ゾーン ID、エフェクト、色名、正規化、規則ベースのフォールバック、LLM へのプロンプト）は、次の場所に別々に実装されている。どれかを変えたら全部を揃える。

| 実装 | ファイル | テスト |
|---|---|---|
| JS（フロントの腐敗防止層） | `docs/src/domain/program.js`（`normalizeDsl`、`COLORS`）、`docs/src/domain/signals.js`（`ZONES`、`EFFECT`） | `npm test` |
| Python バックエンド | `ai/planner_core.py`（`SYSTEM_PROMPT`、`DSL_SCHEMA_HINT`、正規化） | `python3 -m unittest discover -s ai -q` |
| Rust バックエンド | `backend-rs/src/planner_core.rs`（`system_prompt()`、`normalize_dsl()`） | `cargo test --manifest-path backend-rs/Cargo.toml` |
| 3D の形状（同じ座標） | `docs/src/infrastructure/cabin3d.js` と `unity/Scripts/CabinMockRig.cs` | 目視 |

- 2つのバックエンドは、同じ HTTP 契約（`POST /plan`、`GET /health`）と同じフォールバックを返す。片方だけに機能を足さない。
- LLM の出力は信頼しない入力として扱う。バックエンドで正規化していても、フロントでの正規化 → コンパイル → 審査を省かない。
- ゾーンを足すと `ALLOWED_TX_IDS` に CAN ID が増える。これは安全ルールの変更なので、`/change-safety-rule` の手順も行う。
- 手順は `/change-dsl-contract` にある。
