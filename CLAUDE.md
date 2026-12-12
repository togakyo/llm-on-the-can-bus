# LLM on the CAN bus

LLM が車内アンビエント照明の制御プログラムを毎回ゼロから書き、信頼側の層がそれを審査してから仮想 CAN バスへ流すデモ。主張は「層の境界によって、危険な出力は表現も、コンパイルも、送信もできない」こと。構成は ARCHITECTURE.md、安全ルールは SAFETY.md を参照する。

## 信頼境界（壊さない）

- LLM の出力は信頼しない。LLM が表現できるのは照明 DSL（zones / color / brightness / effect / hz）だけで、`normalizeDsl()` が腐敗防止層になる。
- CAN ID を知ってよいのは `docs/src/domain/signals.js` と `docs/src/domain/compiler.js` だけ。
- 審査（`safety.js`）と、TX ゲート・継続監視（`runtime-monitor.js`）を経ない送信経路を作らない。例外は E-STOP の1本だけ。
- UI・3D ビュー・Unity クライアントは信頼しない表示アダプタ。ここに安全判定を置かない。

## コマンド

- `npm test`: Node のテスト（ドメイン・RTA・ユースケース・ブリッジ）。1秒未満で終わる。
- `python3 -m unittest discover -s ai -q`: Python のプランナーコア。
- `cargo test --manifest-path backend-rs/Cargo.toml`: Rust のプランナーコア。初回はビルドに時間がかかる。
- `npm run serve`（http://localhost:8080）と `npm run bridge`（Unity 用、UDP :9200）は常駐するので、起動はユーザーに任せる。
- CI（`.github/workflows/ci.yml`）は上の3つのテストを push と PR のたびに実行する。
- 作業を終えるとき、Stop hook（`.claude/hooks/verify-on-stop.mjs`）が変更のあった領域のテストを実行する。失敗すると終了がブロックされるので、原因を直してから終える。

## リポジトリの約束

- 既定ブランチは `master`（`main` はない）。GitHub Pages は master の `/docs` を公開している。
- master への push は、そのまま公開デモ（https://togakyo.github.io/llm-on-the-can-bus/ ）に反映される。push と、`gh repo edit` や `gh api` による設定変更は、ユーザーに確認してから行う。
- `docs/` はビルドせずにそのまま公開する。依存パッケージ、バンドラ、外部 CDN を追加しない。
- 実車両の CAN バスには接続しない。エージェントは CAN の送信ツール（`cansend` など）を実行しない（`.claude/settings.json` で拒否している）。
- README は英語版（README.md）が主で、日本語版（README.ja.md）を併記する。内容を変えたら両方を更新する。
- コミットメッセージは `feat:` / `fix:` / `docs:` / `ci:` / `chore:` の接頭辞に日本語の要約を続ける。

## 領域別のルールと手順

| 領域 | ルール（該当ファイルを触ると読み込まれる） | 変更の手順 |
|---|---|---|
| 安全審査・実行時保証 | `.claude/rules/safety-domain.md` | `/change-safety-rule` |
| DSL 契約（JS・Python・Rust・Unity の同期） | `.claude/rules/dsl-contract.md` | `/change-dsl-contract` |
| Unity クライアント・ブリッジ | `.claude/rules/unity-client.md` | — |
| README・デモ UI・ディープリンク | `.claude/rules/docs-demo.md` | — |
