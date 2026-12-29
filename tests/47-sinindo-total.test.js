// 2026-12-29: 시공경험 + 경영상태 + 신인도 합산 판정(전 적격기준 공통 원리)
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadApp, plain } = require('./helpers/load-app');
const { window: w, T } = loadApp();
const ev = (s) => w.eval(s);
const no = { try: () => null, revert: () => {} };
const co = (o) => Object.assign({업체명:'갑',is자사:true,지역:'대전',공사업종:'전기',공사업등록일:'2010-01-01',부채비율:10,유동비율:900,시평액:9e9,실적5:9e9,일자리가점:0}, o);
function setup(org, est, base, list){
  ev(`state.combos=[];state.bid=Object.assign(defaultBidObj(),${JSON.stringify({적격기준:org,공종:'전기',추정가격:est,기초금액:base,업계평균부채비율:120.77,업계평균유동비율:142.57})});state.db=${JSON.stringify(list)};`);
}
const solo = () => plain(ev(`(function(){var s=genericSoloScore(state.db[0],calcBid());return {ok:s.ok,사유:s.r.적격사유,부족:s.r.실적부족점,순:s.r.순신인도,보완:s.r.신인도보완,need:s.needPerf};})()`));

test('창부 사례: 실적 3,607,133,000 / 3,954,700,000 → 부족 1.32점을 신인도로 메워 통과', () => {
  const v = plain(T.조달청.judge(3607133000, 3954700000, 0, null, 4.6, 0, no));
  assert.equal(v.적격, true); assert.equal(v.신인도보완, true); assert.ok(Math.abs(v.실적부족점 - 1.319) < 0.0011);
});
for (const org of ['조달청','인천공항','도로공사','수자원공사']) test(org + ': 신인도 있으면 보완, 없으면 미달', () => {
  setup(org, 3595181818, 3954700000, [co({실적5:3607133000,일자리가점:3})]);
  let r = solo(); assert.equal(r.ok, true, r.사유); assert.equal(r.보완, true); assert.equal(r.need, null);
  setup(org, 3595181818, 3954700000, [co({실적5:3607133000})]);
  r = solo(); assert.equal(r.ok, false); assert.match(r.사유, /실적 부족/); assert.ok(Math.abs(r.need - 3954700000) < 1);
});
test('부족점이 신인도보다 크면 미달, 필요실적은 신인도 반영 금액', () => {
  setup('조달청', 3595181818, 3954700000, [co({실적5:2e9,일자리가점:3})]);
  const r = solo(); assert.equal(r.ok, false); assert.ok(Math.abs(r.need - 3954700000*12/15) < 1);
});
test('실적·경영 둘 다 부족: 합계가 신인도 이내면 통과, 넘으면 미달', () => {
  assert.equal(T.조달청.judge(90, 100, 0, null, 1.5, 1.5, no).적격, true);  // 부족 1.5, 순신인도 1.5
  assert.equal(T.조달청.judge(90, 100, 0, null, 1.4, 1.6, no).적격, false);
});
test('신용등급 대체로 합계가 채워지면 통과', () => {
  const r = plain(T.조달청.judge(90, 100, 0, null, 0, 3, { try: () => ({순신인도:1.5,감점환산:1.5,applied:[]}), revert: () => {} }));
  assert.equal(r.적격, true); assert.equal(r.감점환산, 1.5);
});
test('50억 이상 조달청: 필요실적 2배 기준으로 같은 원리', () => {
  setup('조달청', 6e9, 6.6e9, [co({실적5:12.9e9,시평액:9e9,일자리가점:3})]);
  const r = solo(); assert.equal(r.ok, true, r.사유); assert.equal(r.보완, true);
});
test('100억 이상은 배점표가 없어 종전 방식 유지', () => {
  setup('조달청', 11e9, 12.1e9, [co({실적5:24e9,시평액:20e9,일자리가점:3})]);
  assert.equal(solo().ok, false);
});
test('3억 미만은 시공경험 배점 5', () => {
  setup('조달청', 2e8, 2.2e8, [co({})]);
  assert.equal(ev('sharedJudgeOpt(calcBid()).실적배점'), 5);
});
test('지자체: 신인도 항목이 없어 실적 부족은 그대로 미달', () => {
  setup('지자체', 2e9, 2.2e9, [co({실적5:1e9,실적3:1e9,일자리가점:3})]);
  assert.equal(solo().ok, false);
});
test('LH: 실적이 부족해도 신인도 포함 총점으로 판정', () => {
  setup('LH', 3595181818, 3954700000, [co({실적5:3607133000,일자리가점:3})]);
  assert.equal(solo().ok, true, solo().사유);
});
test('시평제한 미달은 신인도로 메울 수 없음', () => {
  assert.equal(T.조달청.judge(100, 100, 1, 200, 5, 0, no).적격사유, '시평 부족');
});
test('2개사 조합과 화면 표시', () => {
  setup('조달청', 3595181818, 3954700000, [co({실적5:3.6e9,일자리가점:3}), co({업체명:'을',실적5:3.6e9,일자리가점:3})]);
  const r = plain(ev(`(function(){var x=calcSlot({slots:[{grp:'실적',업체명:'갑',지분율:50},{grp:'지역',업체명:'을',지분율:50}]},calcBid());return {적격:x.적격,t:okReasonText(x)};})()`));
  assert.equal(r.적격, true); assert.match(r.t, /신인도로 보완/);
  ev('renderGenericSolo(calcBid())');
  assert.match(w.document.getElementById('gen-solo').textContent, /신인도로 보완해 통과/);
});
