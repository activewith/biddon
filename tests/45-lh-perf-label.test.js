// 2026-12-28: LH 한줄요약 실적 표기 — 기초금액 = 추정*1.1이면 (기초*2), 다르면 (추정*1.1*2)
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./helpers/load-app');
const { window: w } = loadApp();
const sum = (o) => w.eval(`state.bid=Object.assign(defaultBidObj(),{적격기준:'LH',공종:'전기'},${JSON.stringify(o)});getOneLineSummary(state.bid,calcBid(),true)`);
test('같으면 기초, 배수 1이면 생략', () => {
  assert.match(sum({ 추정가격: 7763232000, 기초금액: 8539556000 }), /실적170\.8억\(기초\*2\)/);
  assert.match(sum({ 추정가격: 1461690000, 기초금액: 1607859000 }), /실적16\.1억(\/|$|\n)/);
});
test('다르거나 기초금액이 없으면 추정*1.1', () => {
  assert.match(sum({ 추정가격: 7763232000, 기초금액: 7926974000 }), /실적170\.8억\(추정\*1\.1\*2\)/);
  assert.match(sum({ 추정가격: 7763232000 }), /\(추정\*1\.1\*2\)/);
});
