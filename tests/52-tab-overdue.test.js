// 2026-12-30: 탭 생성 3일째(달력 기준)부터 전송 미완료면 overdue(붉은색)
const test = require('node:test');
const assert = require('node:assert');
const { loadApp } = require('./helpers/load-app');
const { window: w } = loadApp();
const ev = (s) => w.eval(s);
const ago = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return d.toISOString(); };
function cls(bid, name, sent) {
  ev(`Object.assign(state.bid,{공고명:'',공고명저장일시:null,탭생성일시:null},${JSON.stringify(bid)});state.combos=[emptyCombo()];state.combos[0].slots[0].업체명=${JSON.stringify(name)};state.combos[0].전송=${!!sent};renderBidScreenTabs()`);
  return w.document.querySelector('#bid-screen-tabs .active-wrap').classList;
}
test('날짜 경계: 2일째 23:59는 아님, 3일째 0시부터', () => {
  const f = (now) => ev(`isBidTabOverdue({탭생성일시:new Date(2026,11,29,14,1).toISOString()},new Date(${now}))`);
  assert.equal(f('2026,11,30,23,59'), false);
  assert.equal(f('2026,11,31,0,0'), true);
  assert.equal(f('2027,0,5'), true);
});
test('미전송만 붉은색, 전송 완료·빈 탭·날짜 없음은 제외', () => {
  assert.ok(cls({ 공고명: '공고', 탭생성일시: ago(2) }, 'A').contains('overdue'));
  assert.ok(cls({ 공고명: '공고', 탭생성일시: ago(2) }, '').contains('overdue'), '업체 미입력 공고도 미전송');
  assert.ok(!cls({ 공고명: '공고', 탭생성일시: ago(1) }, 'A').contains('overdue'));
  assert.ok(!cls({ 공고명: '공고', 탭생성일시: ago(5) }, 'A', true).contains('overdue'));
  assert.ok(!cls({ 탭생성일시: ago(5) }, '').contains('overdue'));
  assert.ok(!cls({ 공고명: '공고' }, 'A').contains('overdue'));
});
test('기존 탭은 공고명 저장일시로 판정, 재분석해도 처음 날짜 유지', () => {
  assert.ok(cls({ 공고명: '공고', 공고명저장일시: ago(3) }, 'A').contains('overdue'));
  const old = ago(3);
  const b = ev(`(function(){var b=Object.assign(defaultBidObj(),{공고명:'공고',공고명저장일시:'${old}'});applyFoundToBid(b,{공사명:'공고'},[]);return b;})()`);
  assert.equal(b.탭생성일시, old); assert.notEqual(b.공고명저장일시, old);
});
test('빈 탭에 공고를 넣으면 그날이 1일째', () => {
  const b = ev(`(function(){var b=Object.assign(defaultBidObj(),{탭생성일시:'${ago(5)}'});applyFoundToBid(b,{공사명:'공고'},[]);return b;})()`);
  assert.equal(ev(`isBidTabOverdue(${JSON.stringify({ 탭생성일시: b.탭생성일시 })})`), false);
});
