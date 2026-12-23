// 2026-12-23: 조달청 추정가격 10억 미만(3억~10억 / 8천만~3억 / 8천만 미만) 기준
// 기대값은 기준서(별표2·4·5·7B·8·9·10)에서 손으로 계산한 값
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./helpers/load-app');
const { window: w } = loadApp();
const ev = (s) => w.eval(s);
const J = (s) => JSON.parse(ev(`JSON.stringify(${s})`));
const co = (o) => Object.assign({ 업체명: '갑', is자사: true, 지역: '대전', 공사업종: '전기', 공사업등록일: '2010-01-01', 부채비율: 90, 유동비율: 110, 시평액: 2e9, 실적5: 6e8, 감점: 0 }, o);
function setup(org, e5, cos, bid) {
  ev(`state.combos=[];state.bid=Object.assign(defaultBidObj(),${JSON.stringify(Object.assign({ 적격기준: org, 공종: '전기', 추정가격: e5, 기초금액: e5 * 1.1, 업계평균부채비율: 100, 업계평균유동비율: 100 }, bid || {}))});state.db=${JSON.stringify(cos || [co({})])};`);
}
const calc = () => J(`(function(){var c=calcBid();return{H6:c.H6,H7:c.H7,E6:c.E6,key:c.소액구간&&c.소액구간.key,면제:c.실적면제,지분면제:c.시평지분면제,미달:c.투찰률미달};})()`);
const solo = () => J(`(function(){var c=calcBid(),s=genericSoloScore(state.db[0],c);return{ok:s.ok,사유:s.r.적격사유,순:s.r.순신인도,감점:s.row.감점,cred:s.row.creditApplied};})()`);

test('구간 경계: 10억·3억·8천만', () => {
  const k = (e) => { setup('조달청', e); return calc().key; };
  assert.equal(k(1000000000), null);
  assert.equal(k(999999999), '7B');
  assert.equal(k(300000000), '7B');
  assert.equal(k(299999999), '9');
  assert.equal(k(80000000), '9');
  assert.equal(k(79999999), '8');
});
test('배수·투찰률 자동값', () => {
  setup('조달청', 5e8); let c = calc();
  assert.equal(c.H6, 0.5); assert.equal(c.H7, 0.89745); assert.equal(Math.round(c.E6), 275000000);
  setup('조달청', 5e7); c = calc();
  assert.equal(c.면제, true); assert.equal(c.E6, 0);
  setup('조달청', 2e9); c = calc();
  assert.equal(c.H6, 1); assert.equal(c.H7, 0.88745); assert.equal(c.key, null);
});
test('가격점수: 89.745% 투찰은 65/85점, 88.745%는 95점 불가', () => {
  const r = (x) => Math.round(x * 10000) / 100;
  const p = (base, x) => base - 20 * Math.abs(90 - r(x + 1e-9));
  assert.ok(Math.abs(p(70, 0.89745) - 65) < 1e-6);
  assert.ok(p(70, 0.88745) + 30 < 95);
  assert.ok(p(90, 0.88745) + 10 < 95);
});
test('수기 투찰률이 89.745% 미만이면 경고 플래그', () => {
  setup('조달청', 5e8, null, { 투찰률: 88.745 }); assert.equal(calc().미달, true);
  setup('조달청', 5e8, null, { 투찰률: 89.745 }); assert.equal(calc().미달, false);
  setup('조달청', 2e9, null, { 투찰률: 88.745 }); assert.equal(calc().미달, false);
});
test('실적: 3억~10억·8천만~3억은 기초×1/2, 8천만 미만은 평가 없음', () => {
  setup('조달청', 5e8, [co({ 실적5: 3e8 })]); assert.equal(solo().ok, true);
  setup('조달청', 5e8, [co({ 실적5: 2.7e8 })]); assert.match(solo().사유, /실적 부족/);
  setup('조달청', 2e8, [co({ 실적5: 1.2e8 })]); assert.equal(solo().ok, true);
  setup('조달청', 2e8, [co({ 실적5: 1.0e8 })]); assert.match(solo().사유, /실적 부족/);
  setup('조달청', 5e7, [co({ 실적5: 0 })]); assert.equal(solo().ok, true);
});
test('경영상태: 구간별 배점표와 감점', () => {
  // 부채 140%(C) · 유동 85%(C): 7B 5.4+5.4+1=11.8 → 3.2 / 별표9 2.4+1.6=4.0 → 1.0 / 별표8 4+4=8 → 2.0
  const c = co({ 부채비율: 140, 유동비율: 85 });
  setup('조달청', 5e8, [c]); assert.equal(solo().감점, 3.2);
  setup('조달청', 2e8, [c]); assert.equal(solo().감점, 1);
  setup('조달청', 5e7, [c]); assert.equal(solo().감점, 2);
  setup('조달청', 5e8, [co({ 부채비율: 90, 유동비율: 110 })]); assert.equal(solo().감점, 0);
});
test('영업기간은 3억~10억에만 반영', () => {
  const y = new Date(); y.setMonth(y.getMonth() - 18);
  const c = co({ 공사업등록일: y.toISOString().slice(0, 10) });
  setup('조달청', 5e8, [c]); assert.equal(solo().감점, 0.1);
  setup('조달청', 2e8, [c]); assert.equal(solo().감점, 0);
});
test('신용평가: 별표10 ×배점/35, 소수 첫째자리', () => {
  const s = (i, g) => ev(`jodalSmallCreditScore(JODAL_SMALL_TIERS[${i}],'${g}')`);
  assert.deepEqual(['BB0', 'BB-', 'B0', 'CCC'].map((g) => s(0, g)), [15, 14.6, 14.3, 12.9]);
  assert.deepEqual(['BB0', 'BB-', 'B0', 'CCC'].map((g) => s(1, g)), [5, 4.9, 4.8, 4.3]);
  assert.deepEqual(['BB0', 'BB-', 'B0', 'CCC'].map((g) => s(2, g)), [10, 9.7, 9.5, 8.6]);
  setup('조달청', 5e8, [co({ 부채비율: 140, 유동비율: 85, 신용평가: 'BB+(991231)' })]);
  const r = solo(); assert.equal(r.ok, true, r.사유); assert.equal(r.cred, true);
});
test('등급 강제지정은 같은 등급으로 계산', () => {
  setup('조달청', 5e8, [co({ 부채만점: 'C', 유동만점: 'A' })]); assert.equal(solo().감점, 1.6);
});
test('최대지분율(시평): 5억 미만은 제한 없음, 5억 이상은 유지', () => {
  const two = `calcSlot({slots:[{grp:'실적',업체명:'갑',지분율:50},{grp:'지역',업체명:'을',지분율:50}]},calcBid())`;
  const cos = [co({ 시평액: 1e8 }), co({ 업체명: '을' })];
  setup('조달청', 499999999, cos); assert.equal(ev(two + '.적격'), true);
  setup('조달청', 5e8, cos); assert.match(ev(two + '.적격사유'), /최대지분율/);
});
test('다른 기관·지자체·한전은 변경 없음', () => {
  for (const o of ['LH', '도로공사', '수자원공사', '철도공단', '지자체', '한전', '국방부']) { setup(o, 5e8); assert.equal(calc().key, null, o); }
  setup('도로공사', 5e8); assert.equal(calc().H7, 0.88745); assert.equal(calc().H6, 1);
});
test('조달청 기준을 쓰는 발주처(인천공항 등)는 같이 적용, 분석창 추천 투찰률도 일치', () => {
  setup('인천공항', 5e8); assert.equal(calc().key, '7B');
  assert.ok(Math.abs(ev(`_pdfFieldRecommend('투찰률',{적격기준:'조달청',추정가격:500000000})`) - 89.745) < 1e-9);
  assert.equal(ev(`_pdfFieldRecommend('투찰률',{적격기준:'조달청',추정가격:2000000000})`), 88.745);
  assert.equal(ev(`_pdfFieldRecommend('투찰률',{적격기준:'지자체',추정가격:500000000})`), 88.745);
});
test('8천만 미만: 단독가능 판정·한줄요약', () => {
  setup('조달청', 5e7, [co({ 실적5: 0 })]);
  assert.equal(ev('isRegionSoloPossible(state.db[0],calcBid())'), true);
});
