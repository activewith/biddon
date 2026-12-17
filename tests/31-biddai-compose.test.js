// 2026-12-17: BiddAI 자동구성 — 우선협정 > 자사 지분 최대 > 실적사 순위, 한 업체 한 조합, 실적사 우선순위 목록
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./helpers/load-app');
const { window: w } = loadApp();
const ev = (s) => w.eval(s);
const base = {is자사:false,is실적:false,지역:'대전',공사업종:'전기',공사업등록일:'2010-01-01',부채비율:40,유동비율:200,시평액:5000000000,실적5:0,일자리가점:0};
const co = (o) => Object.assign({}, base, o);
function setup(){
  ev(`state.bid=Object.assign(defaultBidObj(),{적격기준:'조달청',공종:'전기',추정가격:2000000000,기초금액:2200000000,업계평균부채비율:100,업계평균유동비율:100,최소지분율:10,지역의무지분:40,지역선택:['대전'],구성업체수:2,기본지분율:65});`);
  ev(`state.db=${JSON.stringify([
    co({업체명:'지역1',개별최대지분율:60}), co({업체명:'지역2'}), co({업체명:'지역3',전기_우선협정:'실A'}),
    co({업체명:'자사1',지역:'서울',is자사:true,실적5:20000000000}),
    co({업체명:'실A',지역:'서울',is실적:true,실적5:20000000000}), co({업체명:'실B',지역:'서울',is실적:true,실적5:20000000000}), co({업체명:'실C',지역:'서울',is실적:true,실적5:20000000000}),
  ])};`);
  ev(`state.settings.실적순위=['실B','실C','실A'];`);
}
test('자동구성: 우선협정 고정, 자사는 지역사 지분이 낮은 쪽(자사 지분 최대), 나머지는 실적사 순위', () => {
  setup();
  const o = JSON.parse(ev(`JSON.stringify(biddaiCompose())`));
  assert.equal(o.skip, undefined);
  const m = {}; o.combos.forEach(c => { m[c.region] = c.partner + ':' + c.rs + '/' + c.ps; });
  assert.equal(m['지역3'].split(':')[0], '실A');   // 우선협정
  assert.equal(m['지역1'], '자사1:60/40');          // 약정 60 → 자사 40 (지역2와 짝지으면 35)
  assert.equal(m['지역2'], '실B:65/35');            // 실적사 1순위
  const names = o.combos.flatMap(c => [c.region, c.partner]);
  assert.equal(new Set(names).size, names.length);   // 한 업체 한 조합
});
test('자동구성: 상대가 부족하면 적격 조합 수 최대까지만, 나머지 지역사는 미배정', () => {
  setup();
  ev(`state.db=state.db.filter(function(c){return c.업체명!=='실B'&&c.업체명!=='실C';});`);
  const o = JSON.parse(ev(`JSON.stringify(biddaiCompose())`));
  assert.equal(o.combos.length, 2);
  assert.deepEqual(o.unRegions, ['지역2']);
});
test('자동구성: 지역의무지분 없거나 복합·한전이면 건너뜀', () => {
  setup(); ev(`state.bid.지역의무지분=null;`);
  assert.match(ev(`biddaiCompose().skip`), /지역의무지분/);
  setup(); ev(`state.bid.적격기준='한전';`);
  assert.match(ev(`biddaiCompose().skip`), /한전/);
});
test('반영: 팝업 행 → 조합슬롯(기존 업체 조합은 뒤에 추가 / 교체)', () => {
  setup();
  ev(`state.combos=[{slots:[Object.assign(emptySlot(),{업체명:'기존',지분율:100}),emptySlot()]},emptyCombo()];`);
  const rows = ev(`JSON.stringify(biddaiCompose().combos)`);
  ev(`biddaiApplyRows(${rows},'append');`);
  let names = JSON.parse(ev(`JSON.stringify(state.combos.map(function(c){return c.slots.map(function(s){return s.업체명;}).join('+');}))`));
  assert.equal(names[0], '기존+');
  assert.equal(names.filter(n => n && n !== '+').length, 4);
  ev(`biddaiApplyRows(${rows},'replace');`);
  names = JSON.parse(ev(`JSON.stringify(state.combos.map(function(c){return c.slots.map(function(s){return s.업체명;}).join('+');}))`));
  assert.ok(!names.includes('기존+'));
  assert.equal(names.filter(n => n && n !== '+').length, 3);
});
test('실적사 순위: 미지정 실적업체는 뒤에, 업체명 변경·신규 자리표시 반영', () => {
  setup();
  assert.deepEqual(JSON.parse(ev(`JSON.stringify(perfRankList())`)), ['실B','실C','실A']);
  ev(`state.settings.실적순위=['실C',BIDDAI_PR_NEW];perfRankOnCompanySaved(null,'실신규',true);perfRankOnCompanySaved('실C','실C2',true);`);
  assert.deepEqual(JSON.parse(ev(`JSON.stringify(state.settings.실적순위)`)), ['실C2','실신규']);
});
test('상단 버튼: 자동구성 토글', () => {
  ev(`state.settings.biddaiCompose=false;biddaiToggle();`);
  assert.equal(ev(`biddaiComposeOn()`), true);
  assert.match(w.document.getElementById('btn-nav-agent').innerHTML, /on/);
  ev(`biddaiToggle();`);
});
