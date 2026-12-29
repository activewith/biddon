// 2026-12-29: 조합 섹션 [자동구성] — 현재 슬롯에서 빈 부분만 채우기
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./helpers/load-app');
const { window: w } = loadApp();
const ev = (s) => w.eval(s);
const co = (o) => Object.assign({is자사:false,is실적:false,지역:'대전',공사업종:'전기',공사업등록일:'2010-01-01',부채비율:40,유동비율:200,시평액:5e9,실적5:0,일자리가점:0}, o);
const out = (n,o) => co(Object.assign({업체명:n,지역:'서울',실적5:2e10}, o));
// combos: [[업체,지분,유형]...]
function setup(combos, bid, db){
  ev(`state.bid=Object.assign(defaultBidObj(),${JSON.stringify(Object.assign({적격기준:'조달청',공종:'전기',추정가격:2e9,기초금액:2.2e9,업계평균부채비율:100,업계평균유동비율:100,최소지분율:10,지역의무지분:40,지역선택:['대전'],구성업체수:3,기본지분율:65}, bid))});`);
  ev(`state.db=${JSON.stringify(db || [co({업체명:'지역1',개별최대지분율:60}), co({업체명:'지역2'}), co({업체명:'지역3',전기_우선협정:'실A'}), out('자사1',{is자사:true}), out('실A',{is실적:true}), out('실B',{is실적:true}), out('실C',{is실적:true})])};state.settings.실적순위=['실B','실C','실A'];`);
  ev(`state.combos=${JSON.stringify(combos)}.map(function(l){var c=emptyCombo();c.slots=l.map(function(x){var d=state.db.find(function(y){return y.업체명===x[0];});return d?Object.assign(_bdaiSlot(d,x[1]||0,x[2]||'지역',calcBid()),{isRec:false}):emptySlot();});while(c.slots.length<Number(state.bid.구성업체수))c.slots.push(emptySlot());return c;});`);
}
const run = () => { ev(`var _o=document.getElementById('m-auto-fill');if(_o)_o.remove();runAutoFill();`); return state(); };
const state = () => JSON.parse(ev(`JSON.stringify(state.combos.map(function(c){return c.slots.filter(function(s){return s.업체명;}).map(function(s){return s.업체명+':'+s.지분율;}).join('+');}))`));
const okAll = () => ev(`state.combos.filter(function(c){return c.slots.some(function(s){return s.업체명;});}).every(function(c){return calcSlot(c,calcBid()).적격;})`);
const modal = () => (w.document.getElementById('m-auto-fill') || {textContent:''}).textContent;

test('버튼이 조합 제목줄에 있다', () => { assert.equal(w.document.getElementById('btn-auto-compose').textContent, '자동구성'); });
test('지역업체만 → 지역 지분 + 필요업체 + 지분(우선협정·자사 최대·실적사 순위)', () => {
  setup([[['지역1']],[['지역2']],[['지역3']]]);
  assert.deepEqual(run(), ['지역1:60+자사1:40','지역2:65+실B:35','지역3:65+실A:35']);
  assert.equal(okAll(), true);
  assert.equal(ev(`state.combos[0].slots[1].grp`), '필요');
});
test('버튼 클릭으로 실행, 되돌리기로 복원', () => {
  setup([[['지역1']]]);
  ev('bind()'); setup([[['지역1']]]);
  let o = w.document.getElementById('m-auto-fill'); if (o) o.remove();
  w.document.getElementById('btn-auto-compose').click();
  assert.equal(state()[0], '지역1:60+자사1:40');
  w.document.querySelector('[data-af-undo]').click();
  assert.equal(state()[0], '지역1:0');
});
test('지역 지분율이 입력돼 있으면 그대로 두고 나머지만 채움', () => {
  setup([[['지역1',45]]]);
  assert.deepEqual(run(), ['지역1:45+자사1:55']);
});
test('지역사 2곳: 지분 없음 / 한 곳만 입력', () => {
  setup([[['지역1'],['지역2']]]);
  let r = run()[0]; assert.match(r, /자사1/); assert.equal(okAll(), true);
  setup([[['지역1',20],['지역2']]]);
  r = run()[0]; assert.match(r, /지역1:20\+/); assert.match(r, /자사1/); assert.equal(okAll(), true);
});
test('필요업체가 이미 있으면 지분율만 채움(새 업체 추가 없음)', () => {
  setup([[['지역1'],['실C',0,'실적']]]);
  assert.deepEqual(run(), ['지역1:60+실C:40']);
  setup([[['지역1'],['실C',45,'실적']]]);
  assert.deepEqual(run(), ['지역1:55+실C:45']);
  setup([[['지역1',50],['실C',0,'실적']]]);
  assert.deepEqual(run(), ['지역1:50+실C:50']);
});
test('다른 조합에 있는 업체는 다시 쓰지 않음, 완성·전송·비교 조합은 유지', () => {
  setup([[['지역1',50],['자사1',50,'실적']],[['지역2']],[['지역3']]]);
  ev(`state.combos[2].전송=true;`);
  assert.deepEqual(run(), ['지역1:50+자사1:50','지역2:65+실B:35','지역3:0']);
  assert.match(modal(), /전송된 조합/);
  setup([[['지역1']]]); ev(`state.combos[0].비교=true;`);
  assert.deepEqual(run(), ['지역1:0']);
});
test('적격이 되는 상대가 없으면 바꾸지 않고 사유 표시', () => {
  setup([[['지역2']]], {}, [co({업체명:'지역2'}), out('실B',{is실적:true,실적5:1e8})]);
  assert.deepEqual(run(), ['지역2:0']);
  assert.match(modal(), /적격이 되는 필요업체 없음/);
});
test('신인도로 실적 부족을 메우는 필요업체도 사용', () => {
  setup([[['지역2']]], {}, [co({업체명:'지역2',일자리가점:3}), out('실B',{is실적:true,실적5:3.3e9*1.35,일자리가점:3})]);
  const r = run()[0]; assert.match(r, /실B/); assert.equal(okAll(), true);
});
test('빈 슬롯 없음·지분 초과·한전·빈 조합', () => {
  setup([[['지역1'],['지역2']]], {구성업체수:2});
  run(); assert.match(modal(), /빈 슬롯이 없어/);
  setup([[['지역1',100],['지역2']]]);
  run(); assert.match(modal(), /채울 지분이 없음/);
  setup([[['지역1']]], {적격기준:'한전'}); assert.match(ev(`autoFillCompose().skip`), /한전/);
  setup([[]]); assert.equal(ev(`autoFillCompose().report.length`), 0);
});
test('의무지분 30·5인 공고, 조합별 사정률', () => {
  setup([[['지역1']],[['지역2']]], {지역의무지분:30,구성업체수:5});
  ev(`state.combos[0].사정률D7=1.03;`);
  run(); assert.equal(ev(`state.combos[0].slots.length`), 5); assert.equal(ev(`state.combos.every(function(c){return calcSlot(c,comboCalcFor(c,calcBid())).적격;})`), true);
});
