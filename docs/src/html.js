// html.js — 表示層: 文字列を HTML に埋め込むときのエスケープ
//
// LLM の出力（プログラムのタイトル、モデル名など）は信頼しない。innerHTML で組み立てる
// 行に入れる値は、必ずここを通してから埋め込む。index.html の CSP は多層防御の二段目。
const ENTITIES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

export function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (c) => ENTITIES[c]);
}
