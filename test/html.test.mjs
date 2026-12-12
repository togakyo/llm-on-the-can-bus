// html.test.mjs — 表示層のエスケープ（LLM の出力を HTML として描画しない）
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { escapeHtml } from '../docs/src/html.js';
import { LightingProgram } from '../docs/src/domain/program.js';

test('escapeHtml は HTML の特殊文字をすべて実体参照にする', () => {
  assert.equal(escapeHtml(`<img src=x onerror="a('b')">&`), '&lt;img src=x onerror=&quot;a(&#39;b&#39;)&quot;&gt;&amp;');
  assert.equal(escapeHtml(null), '');
  assert.equal(escapeHtml(42), '42');
});

test('LLM が書いたタイトルは腐敗防止層を素通りするので、表示層でエスケープが要る', () => {
  // normalizeDsl はタイトルを60文字に切るだけで、中身は変えない（DSL の契約どおり）。
  // だから監査ログなどに出すときは、必ず escapeHtml を通す。
  const title = '<img src=x onerror="window.__pwned=1">';
  const p = LightingProgram.fromUntrusted({ intent: 'x', rawDsl: { title }, source: 'llm' });
  assert.equal(p.dsl.title, title);
  assert.ok(!escapeHtml(p.dsl.title).includes('<'));
});
