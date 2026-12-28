// 2026-12-23: LH(2026.5.8)·지자체(2026.11.2)·조달청(2026.7.1) 기준서 원문 대조 반영
// 기대값은 기준서 표에서 손으로 계산한 값
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./helpers/load-app');
const { window: w } = loadApp();
const ev = (s) => w.eval(s);
const J = (s) => JSON.parse(ev(`JSON.stringify(${s})`));
const near = (a, b, m) => assert.ok(Math.abs(a - b) < 0.006, `${m || ''} ${a} ≠ ${b}`);
const co = (o) => Object.assign({ 업체명: '갑', is자사: true, 지역: '대전', 공사업종: '전기', 공사업등록일: '2010-01-01', 부채비율: 90, 유동비율: 110, 시평액: 2e10, 실적5: 5e10, 실적3: 5e10, 감점: 0 }, o);
function setup(org, e5, c, bid) {
  ev(`state.combos=[];state.bid=Object.assign(defaultBidObj(),${JSON.stringify(Object.assign({ 적격기준: org, 공종: '전기', 추정가격: e5, 기초금액: e5 * 1.05, 업계평균부채비율: 100, 업계평균유동비율: 100 }, bid || {}))});state.db=${JSON.stringify([co(c || {})])};`);
}
const calc = () => J(`(function(){var c=calcBid();return{H7:c.H7,E6:c.E6,key:c.소액구간&&c.소액구간.key,면제:c.실적면제,지분면제:c.시평지분면제,접근성:c.접근성필요};})()`);
const solo = () => J(`(function(){var c=calcBid(),s=genericSoloScore(state.db[0],c);return{ok:s.ok,사유:s.r.적격사유,감점:s.row.감점,cred:s.row.creditApplied};})()`);
const C = { 부채비율: 140, 유동비율: 85 }; // 둘 다 C등급

test('LH 실적 기준금액 = 기초금액(2026-12-28 확정, 없으면 추정가격×1.1)', () => {
  setup('LH', 3e9); assert.equal(calc().E6, 3.15e9);
  setup('LH', 6e9); assert.equal(calc().E6, 1.26e10);
  setup('LH', 6e9, {}, { 공종: '소방' }); assert.equal(calc().E6, 1.89e10);
  setup('LH', 6e9, {}, { 공종: '통신' }); assert.equal(calc().E6, 1.26e10);
});
test('LH 10억 미만 구간·배수·투찰률', () => {
  setup('LH', 1e9); assert.equal(calc().key, null); assert.equal(calc().H7, 0.8875);
  setup('LH', 5e8); let c = calc(); assert.equal(c.key, 'LH3B'); assert.equal(c.E6, 5.25e8); assert.equal(c.H7, 0.8975);
  setup('LH', 2e8); c = calc(); assert.equal(c.key, 'LH5'); assert.equal(c.E6, 1.05e8);
  setup('LH', 7e7); c = calc(); assert.equal(c.key, 'LH6'); assert.equal(c.면제, true);
});
test('LH 10억 미만 경영 감점, 1억 미만은 만점', () => {
  setup('LH', 5e8, C); assert.equal(solo().감점, 3.2);
  setup('LH', 2e8, C); assert.equal(solo().감점, 1);
  setup('LH', 99999999, C); assert.equal(solo().감점, 0);
  setup('LH', 7e7, Object.assign({ 실적5: 0 }, C)); assert.equal(solo().ok, true, solo().사유);
});
test('LH 가격점수: 10억 미만은 계수 20', () => {
  const p = (r, e5) => ev(`lhCalcPriceScore(${1e9 * r},1e9,0,false,${e5})`);
  assert.equal(p(0.8975, 5e8), 65); assert.equal(p(0.8875, 5e8), 45);
  assert.equal(p(0.8975, 2e8), 85); assert.equal(p(0.95, 2e8), 85);
  assert.equal(p(0.8875, 2e9), 65);
});
test('LH 신용평가는 기존 열(34.5/34.0) 유지', () => {
  setup('LH', 3e9);
  near(ev(`getCreditDeduction({신용평가:'BB-(991231)'},calcBid()).score`), 14.79);
});
test('LH·지자체 단독은 시평에 따른 최대지분율 제한 없음, LH 7억 미만은 공동도 없음', () => {
  setup('LH', 3e9, { 시평액: 1e9, 부채비율: 40, 유동비율: 160 }); assert.equal(solo().ok, true, solo().사유);
  setup('지자체', 4e9, { 시평액: 1e9, 부채비율: 40, 유동비율: 160 }); assert.equal(solo().ok, true, solo().사유);
  setup('LH', 699999999); assert.equal(calc().지분면제, true);
  setup('LH', 7e8); assert.equal(calc().지분면제, false);
});
test('지자체 구간 경계와 실적 기준', () => {
  const k = (e) => { setup('지자체', e); return calc(); };
  assert.equal(k(1e9).key, null); assert.equal(k(1e9).H7, 0.88745);
  let c = k(5e8); assert.equal(c.key, '지자체 별표5'); assert.equal(Math.round(c.E6), 3.5e8); assert.equal(c.H7, 0.89745);
  assert.equal(k(4e8).key, '지자체 별표5');
  c = k(399999999); assert.equal(c.key, '지자체 별표6');
  c = k(2e8); assert.equal(c.key, '지자체 별표6'); assert.equal(Math.round(c.E6), 1.2e8); assert.equal(c.접근성, false);
  c = k(1e8); assert.equal(c.key, '지자체 별표7'); assert.equal(c.접근성, true); assert.equal(c.면제, false);
  assert.equal(k(79999999).면제, true);
});
test('지자체 10억 미만은 3년 실적으로 판정', () => {
  setup('지자체', 5e8, { 실적3: 3e8, 실적5: 9e9 }); assert.equal(solo().ok, false);
  setup('지자체', 5e8, { 실적3: 3.6e8, 실적5: 3.6e8 }); assert.equal(solo().ok, true, solo().사유);
});
test('지자체 10억 미만 경영상태·신용평가', () => {
  // 별표5 C+C = 4+4 = 8 → 2.0 / 별표6·7 = 2+2 = 4 → 1.0
  setup('지자체', 5e8, C); assert.equal(solo().감점, 2); assert.equal(solo().ok, false);
  setup('지자체', 3e8, C); assert.equal(solo().감점, 1);
  setup('지자체', 5e8, Object.assign({ 신용평가: 'BB-(991231)' }, C)); near(solo().감점, 0.2);
  setup('지자체', 5e8, Object.assign({ 신용평가: 'BB0(991231)' }, C)); assert.equal(solo().ok, true);
});
test('지자체 2억 미만 통과 시 접근성 확인 문구', () => {
  setup('지자체', 1e8); assert.match(solo().사유, /접근성/);
  setup('지자체', 3e8); assert.doesNotMatch(solo().사유, /접근성/);
});
test('지자체 신용점수: 별표2는 21점 표×15/21, 별표4·3은 기존 유지', () => {
  const s = (g, t) => ev(`적격기준_지자체.creditScore15('${g}',${t})`);
  assert.deepEqual(['BB0', 'BB-', 'B0', 'CCC'].map((g) => s(g, 1)), [15, 14, 13, 10]);
  [15, 14.29, 13.57, 11.43].forEach((v, i) => near(s(['BB0', 'BB-', 'B0', 'CCC'][i], 3), v));
});
test('조달청 10억 이상 신용점수 34.1/33.3, 도로공사는 기존 유지', () => {
  const s = (o, g) => { setup(o, 3e9); return ev(`getCreditDeduction({신용평가:'${g}(991231)'},calcBid()).score`); };
  assert.equal(s('조달청', 'BB-'), 14.6); assert.equal(s('조달청', 'B0'), 14.3); assert.equal(s('조달청', 'CCC'), 12.9);
  near(s('도로공사', 'BB-'), 14.79);
});
test('조달청 50억 이상 전기공사 일자리 환산은 ×1/3 (×1/5은 종합공사용)', () => {
  assert.ok(w.document.documentElement.innerHTML.includes('/3*100)/100'));
  assert.equal(ev('typeof jobBonus6'), 'undefined');
});
test('LH 점수계산 팝업: 10억 미만도 구간 배점으로 열림', () => {
  setup('LH', 2e8);
  ev(`state.combos=[{slots:[{grp:'실적',업체명:'갑',지분율:100,시평액:2e10,실적:5e10,신인도:0,감점:0}]}];showLHComboPop(0)`);
  const t = w.document.getElementById('lh-pop-overlay').textContent;
  assert.match(t, /별표5 8천만~3억/); assert.match(t, /총점 95\.00점/);
});
test('구간 표시 제목이 이전 공고의 값으로 남지 않음', () => {
  const L = () => w.document.getElementById('o-50억-label').textContent;
  setup('LH', 5e8); ev('refreshBidStats()'); assert.equal(L(), 'LH 10억 미만');
  for (const o of ['LH', '조달청', '지자체', '도로공사']) {
    setup('LH', 5e8); ev('refreshBidStats()');
    setup(o, 6e9); ev('refreshBidStats()'); assert.doesNotMatch(L(), /10억 미만/, o);
  }
});
