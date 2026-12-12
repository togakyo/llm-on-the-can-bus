---
paths:
  - "unity/**"
  - "scripts/unity-bridge.mjs"
  - "scripts/bridge-protocol.mjs"
  - "test/bridge-protocol.test.mjs"
---

# Unity 車内デバッグクライアント

- Unity は信頼しない表示アダプタ。安全審査と RTA は Node 側（`scripts/unity-bridge.mjs`）にだけ置き、C# に判定ロジックを書かない。
- `unity/Playground/` は git の管理外（`unity/.gitignore`）。正は `unity/Scripts/` で、編集したら `unity/Playground/Assets/Scripts/` へコピーして同期する。
- ブリッジのメッセージを変えたら、`unity/PROTOCOL.md`、`scripts/bridge-protocol.mjs`、`unity/Scripts/BridgeMessages.cs`、`test/bridge-protocol.test.mjs` を揃えて更新する。
- VS Code のシェルから Unity Hub の CLI を呼ぶときは、`ELECTRON_RUN_AS_NODE` を外す。
  `env -u ELECTRON_RUN_AS_NODE "/Applications/Unity Hub.app/Contents/MacOS/Unity Hub" -- --headless <cmd>`
- README 用の Unity の GIF は、DemoDirector で録画したあと `scripts/make-demo-gif.sh` で作る（ffmpeg が必要）。
