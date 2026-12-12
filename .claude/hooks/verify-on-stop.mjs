#!/usr/bin/env node
// Claude Code の Stop hook。作業を終える前に、変更のあった領域の検証を実行する。
//
//   docs/src/ test/ scripts/ package.json → npm test
//   ai/                                  → python3 -m unittest discover -s ai -q
//   backend-rs/                          → cargo test（cargo が無い・時間切れのときは飛ばす）
//   docs/src/domain/safety.js            → コードが変わったのに SAFETY_ENVELOPE_VERSION が上がっていなければ失敗
//
// 失敗したら理由を stderr に書いて exit 2（Claude に返して作業を続けさせる）。
// 対象は作業ツリー全体の未コミットの変更（このセッションで触ったファイルに限らない）。
// 無限ループを避けるため、hook による継続中（stop_hook_active）は何もしない。
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';

let input = {};
try {
  input = JSON.parse(readFileSync(0, 'utf8') || '{}');
} catch {
  // 入力が読めなくても検証は行う
}
if (input.stop_hook_active) process.exit(0);

const root = process.env.CLAUDE_PROJECT_DIR || process.cwd();
const run = (cmd, args, timeout = 120_000) =>
  spawnSync(cmd, args, { cwd: root, encoding: 'utf8', timeout, maxBuffer: 16 * 1024 * 1024 });
const tail = (text, lines = 40) => text.trim().split('\n').slice(-lines).join('\n');

const status = run('git', ['status', '--porcelain', '--untracked-files=all']);
if (status.status !== 0) process.exit(0);
const changed = status.stdout
  .split('\n')
  .filter(Boolean)
  .map((line) => line.slice(3).split(' -> ').pop().replace(/^"|"$/g, ''));
if (changed.length === 0) process.exit(0);

const failures = [];
const touched = (re) => changed.some((f) => re.test(f));

// 1. 安全エンベロープの版数
const SAFETY = 'docs/src/domain/safety.js';
if (changed.includes(SAFETY)) {
  const diff = run('git', ['diff', 'HEAD', '--', SAFETY]).stdout;
  const body = diff.split('\n').filter((l) => /^[+-]/.test(l) && !/^(\+\+\+|---)/.test(l));
  const codeChanged = body.some((l) => !/^[+-]\s*(\/\/.*)?$/.test(l));
  const bumped = body.some((l) => /SAFETY_ENVELOPE_VERSION\s*=/.test(l));
  if (codeChanged && !bumped) {
    failures.push(
      `${SAFETY} のコードが変わりましたが、SAFETY_ENVELOPE_VERSION が上がっていません。\n` +
        '審査の判定が変わるなら、版数を上げて SAFETY.md とテストを更新してください（/change-safety-rule）。\n' +
        '判定に影響しない変更（リファクタリングなど）なら、そのことをユーザーに報告してから終えてください。',
    );
  }
}

// 2. テスト
const test = (label, cmd, args, timeout) => {
  const r = run(cmd, args, timeout);
  if (r.error) return; // コマンドが無い・時間切れは、ここではブロックしない（CI が拾う）
  if (r.status !== 0) failures.push(`${label} が失敗しました:\n${tail(`${r.stdout}\n${r.stderr}`)}`);
};
if (touched(/^(docs\/src\/|test\/|scripts\/|package\.json$)/)) test('npm test', 'npm', ['test', '--silent']);
if (touched(/^ai\//)) test('Python のテスト', 'python3', ['-m', 'unittest', 'discover', '-s', 'ai', '-q']);
if (touched(/^backend-rs\/(src\/|Cargo\.)/)) {
  test('cargo test', 'cargo', ['test', '--quiet', '--manifest-path', 'backend-rs/Cargo.toml'], 240_000);
}

if (failures.length > 0) {
  process.stderr.write(`${failures.join('\n\n')}\n`);
  process.exit(2);
}
