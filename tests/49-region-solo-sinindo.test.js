// 2026-12-29: 지역업체 '단독가능' 분류 = 신인도 합산 판정(자사 단독 판정과 같은 판정식)
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./helpers/load-app');
const { window: w } = loadApp();
const ev = (s) => w.eval(s);
const co = (o) => Object.assign({업체명:'갑',지역:'대전',공사업종:'전기',공사업등록일:'2010-01-01',부채비율:40,유동비율:200,시평액:9e9,실적5:9e9,실적3:9e9,일자리가점:0}, o);
const PERF = 3607133000; // 필요 3,954,700,000 → 시공경험 1.32점 부족
function setup(list, bid){
  ev(`state.combos=[emptyCombo()];state.bid=Object.assign(defaultBidObj(),${JSON.stringify(Object.assign({적격기준:'조달청',공종:'전기',추정가격:3595181818,기초금액:3954700000,업계평균부채비율:100,업계평균유동비율:100,지역선택:['대전'],최소지분율:10,지역의무지분:30,구성업체수:3}, bid))});state.db=${JSON.stringify(list)};`);
}
const solo = (n) => ev(`isRegionSoloPossible(state.db.find(function(c){return c.업체명===${JSON.stringify(n||'갑')};}),calcBid())`);
const names = (g) => JSON.parse(ev(`JSON.stringify(getDbByType('${g}',calcBid(),0,0).map(function(c){return c.업체명;}))`));

test('실적 부족: 신인도로 메우면 단독가능, 못 메우면 아님', () => {
  setup([co({실적5:PERF,일자리가점:3})]); assert.equal(solo(), true);
  setup([co({실적5:PERF})]); assert.equal(solo(), false);
  setup([co({실적5:PERF,일자리가점:0.5})]); assert.equal(solo(), false);
});
test('경영 감점: 신인도로 메우면 단독가능, 못 메우면 아님', () => {
  setup([co({부채비율:110,일자리가점:3})]); assert.equal(solo(), true);
  setup([co({부채비율:110})]); assert.equal(solo(), false);
  setup([co({부채비율:110,실적5:PERF,일자리가점:2.5})]); assert.equal(solo(), false); // 둘을 합치면 초과
});
test('시평제한 미달은 신인도로 메울 수 없음', () => {
  setup([co({시평액:1e9,일자리가점:3})], {시평제한:2e9}); assert.equal(solo(), false);
});
test('업체선택: 신인도로 단독가능한 지역업체는 지역 정상 목록·필요 목록에서 빠지고 [단독가능]으로 표시', () => {
  setup([co({실적5:PERF,일자리가점:3}), co({업체명:'을',실적5:PERF})]);
  assert.deepEqual(names('지역'), ['을']);
  const html = ev(`buildTypeCompanyOptions('지역','',calcBid(),0,0)`);
  assert.match(html, /갑[^<]*\[단독가능\]/); assert.doesNotMatch(html, /을[^<]*\[단독가능\]/);
  assert.equal(ev(`isEligibleForNeedType('갑',calcBid(),0,0)`), false);
});
test('자사 단독 판정과 같은 결과(기관별)', () => {
  for (const org of ['조달청','인천공항','도로공사','수자원공사','LH','지자체','철도공단']) for (const o of [{}, {실적5:PERF,일자리가점:3}, {실적5:PERF}, {부채비율:110,일자리가점:3}, {부채비율:900}]) {
    setup([co(o)], {적격기준:org});
    assert.equal(solo(), ev(`genericSoloScore(state.db[0],calcBid()).ok`), org + JSON.stringify(o));
  }
});
test('한전은 종전대로 분류하지 않음, 복합공종은 전기 몫만 판정', () => {
  setup([co({})], {적격기준:'한전'}); assert.equal(solo(), false);
  setup([co({})], {공종:'복합(전기+통신)'}); assert.equal(solo(), true);
});
