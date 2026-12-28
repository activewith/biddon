// 2026-12-28: LH 한줄요약 실적 표기 — (추정*1.1*2) 대신 (기초(설계)*2). 금액 계산은 추정*1.1 그대로, 다른 기준 표기는 변경 없음
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./helpers/load-app');
const { window: w } = loadApp();
const sum = (o) => w.eval(`state.bid=Object.assign(defaultBidObj(),{적격기준:'LH',공종:'전기'},${JSON.stringify(o)});getOneLineSummary(state.bid,calcBid(),true)`);
test('LH: 기초금액과 무관하게 기초(설계)*배수, 배수 1이면 기초(설계)', () => {
  assert.match(sum({ 추정가격: 7763232000, 기초금액: 7926974000 }), /실적170\.8억\(기초\(설계\)\*2\)/);
  assert.match(sum({ 추정가격: 7763232000 }), /실적170\.8억\(기초\(설계\)\*2\)/);
  assert.match(sum({ 추정가격: 1461690000, 기초금액: 1607859000 }), /실적16\.1억\(기초\(설계\)\)/);
});
test('다른 기준은 기존 표기 유지', () => {
  assert.match(sum({ 적격기준: '조달청', 추정가격: 7763232000 }), /\(추정\*1\.1\*2\)/);
  assert.match(sum({ 적격기준: '조달청', 추정가격: 7763232000, 기초금액: 7926974000 }), /\(기초\*2\)/);
});
