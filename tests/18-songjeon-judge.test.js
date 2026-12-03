// 2026-12-03: 가공송전자격 판정 — 구성원 전원 각각 / 1개사 이상, 한줄요약 표기, Func 표시
const test = require('node:test');
const assert = require('node:assert');
const { loadApp } = require('./helpers/load-app');
const { window: w } = loadApp();
const ev = (s) => w.eval(s);
ev(`state.db.push({업체명:'갑',송전자격:'C'},{업체명:'을',송전자격:''},{업체명:'병',송전자격:'A'});`);
const rows = JSON.stringify([{업체명:'갑',grp:'지역'},{업체명:'을',grp:'필요'},{업체명:'',grp:'지역'}]);

test('요구 없음 → 통과', () => {
  ev(`state.bid.송전자격=null;state.bid.전원자격=false;`);
  assert.strictEqual(ev(`songjeonComboCheck(${rows}).ok`), true);
});
test('구성원 전원 각각: 한 곳이라도 없으면 미달', () => {
  ev(`state.bid.송전자격='C';state.bid.전원자격=true;`);
  const r = ev(`songjeonComboCheck(${rows})`);
  assert.strictEqual(r.ok, false);
  assert.match(r.reason, /미보유: 을/);
});
test('1개사 이상(한전): 한 곳만 있어도 통과, 모두 없으면 미달', () => {
  ev(`state.bid.송전자격='C';state.bid.전원자격=false;`);
  assert.strictEqual(ev(`songjeonComboCheck(${rows}).ok`), true);
  assert.strictEqual(ev(`songjeonComboCheck([{업체명:'을',grp:'필요'}]).ok`), false);
});
test('상위 등급 보유는 통과(A ≥ C), 하위는 미달(4도체 요구에 복도체)', () => {
  ev(`state.bid.송전자격='B';state.bid.전원자격=true;`);
  assert.strictEqual(ev(`songjeonComboCheck([{업체명:'병',grp:'지역'}]).ok`), true);
  assert.strictEqual(ev(`songjeonComboCheck([{업체명:'갑',grp:'지역'}]).ok`), false);
});
test('Func 표시', () => {
  ev(`state.bid.송전자격='C';state.bid.전원자격=true;`);
  assert.match(ev(`songjeonFuncBadge({업체명:'갑'},false)`), /복도체 ✓/);
  assert.match(ev(`songjeonFuncBadge({업체명:'을'},false)`), /자격없음 ✗/);
  assert.strictEqual(ev(`songjeonFuncBadge({업체명:'갑'},true)`), '');
});
