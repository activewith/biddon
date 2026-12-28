// 2026-12-28: LH 한줄요약 실적 표기 — (추정*1.1*2) 대신 (기초(설계)*2). 금액은 기초금액*배수(기초금액이 없으면 추정*1.1*배수), 다른 기준 표기는 변경 없음
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./helpers/load-app');
const { window: w } = loadApp();
const sum = (o) => w.eval(`state.bid=Object.assign(defaultBidObj(),{적격기준:'LH',공종:'전기'},${JSON.stringify(o)});getOneLineSummary(state.bid,calcBid(),true)`);
test('LH: 기초(설계)*배수, 금액도 기초금액 기준, 배수 1이면 기초(설계)', () => {
  assert.match(sum({ 추정가격: 7763232000, 기초금액: 7926974000 }), /실적158\.6억\(기초\(설계\)\*2\)/);
  assert.match(sum({ 추정가격: 7763232000 }), /실적170\.8억\(기초\(설계\)\*2\)/);
  assert.match(sum({ 추정가격: 1461690000, 기초금액: 1607859000 }), /실적16\.1억\(기초\(설계\)\)/);
});
test('다른 기준은 기존 표기 유지', () => {
  assert.match(sum({ 적격기준: '조달청', 추정가격: 7763232000 }), /\(추정\*1\.1\*2\)/);
  assert.match(sum({ 적격기준: '조달청', 추정가격: 7763232000, 기초금액: 7926974000 }), /\(기초\*2\)/);
});
test('LH 필요실적 E6: 기초금액 기준, 소방 3배·10억 미만 1/2·복합 전기비율 유지, 다른 기준은 변경 없음', () => {
  const e6 = (o) => w.eval(`state.bid=Object.assign(defaultBidObj(),{적격기준:'LH',공종:'전기'},${JSON.stringify(o)});Math.round(calcBid().E6)`);
  assert.equal(e6({ 추정가격: 7763232000, 기초금액: 7926974000 }), 15853948000);
  assert.equal(e6({ 추정가격: 7763232000 }), 17079110400);
  assert.equal(e6({ 추정가격: 7763232000, 기초금액: 7926974000, 공종: '소방' }), 23780922000);
  assert.equal(e6({ 추정가격: 200000000, 기초금액: 210000000 }), 105000000);
  assert.equal(e6({ 추정가격: 6000000000, 기초금액: 6300000000, 소방통신추정가: 1500000000 }), 9450000000);
  assert.equal(e6({ 적격기준: '조달청', 추정가격: 7763232000, 기초금액: 7926974000 }), 15853948000);
});
test('LH 점수계산 창의 필요실적도 같은 값', () => {
  w.eval(`state.bid=Object.assign(defaultBidObj(),{적격기준:'LH',공종:'전기',추정가격:7763232000,기초금액:7926974000});state.combos=[emptyCombo()];state.combos[0].slots[0]=Object.assign(emptySlot(),{업체명:'갑',지분율:100,실적:16000000000,시평액:16000000000});showLHComboPop(0);`);
  const t = w.document.getElementById('lh-pop-overlay').textContent;
  assert.match(t, /15,853,948,000/); assert.match(t, /기초금액×2/);
  assert.equal(w.eval('var c=calcBid();calcSlot(state.combos[0],c).합산실적>=c.E6'), true);
});
