// 2026-12-29: 실적사 필수 협정지역 — 그 지역 공고에는 조합 하나에 반드시 구성
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./helpers/load-app');
const { window: w } = loadApp();
const ev = (s) => w.eval(s);
const J = (s) => JSON.parse(ev(`JSON.stringify(${s})`));
const $ = (q) => w.document.querySelector(q);
const co = (o) => Object.assign({is자사:false,is실적:false,지역:'서울',공사업종:'전기',공사업등록일:'2010-01-01',부채비율:40,유동비율:200,시평액:9e9,실적5:2e10,일자리가점:0,groups:[]}, o);
const rg = (n, o) => co(Object.assign({업체명:n,지역:'대전',실적5:0}, o));
function setup(combos, db, bid) {
  ev(`state.bid=Object.assign(defaultBidObj(),${JSON.stringify(Object.assign({적격기준:'조달청',공종:'전기',추정가격:2e9,기초금액:2.2e9,업계평균부채비율:100,업계평균유동비율:100,최소지분율:10,지역의무지분:40,지역선택:['대전','충남'],구성업체수:3,기본지분율:65}, bid))});
  state.db=${JSON.stringify(db)};state.settings.실적순위=['실A','실B','실C'];state.settings.실적군={실A:'a'};
  state.combos=${JSON.stringify(combos)}.map(function(l){var c=emptyCombo();c.slots=l.map(function(x){return _bdaiSlot(state.db.find(function(y){return y.업체명===x[0];}),x[1]||0,x[2]||'지역',calcBid());});while(c.slots.length<3)c.slots.push(emptySlot());return c;});`);
}
const P = (must, o) => [co({업체명:'자사1',is자사:true}), co({업체명:'실A',is실적:true}), co({업체명:'실B',is실적:true}), co(Object.assign({업체명:'실C',is실적:true,필수협정지역:must}, o))];
const fill = () => { const o = $('#m-auto-fill'); if (o) o.remove(); ev('runAutoFill()'); return J(`state.combos.map(function(c){return c.slots.filter(function(s){return s.업체명;}).map(function(s){return s.업체명;}).join('+');})`); };
const warn = () => ($('#must-coop-warn') || {textContent:''}).textContent;

test('자동구성: 필수 지역이면 자사·a군보다 먼저 한 조합에 들어감', () => {
  setup([[['지1']]], [rg('지1'), ...P(['대전'])]);
  assert.deepEqual(fill(), ['지1+실C']); assert.match($('#m-auto-fill').textContent, /필수 협정지역\(대전\)/);
  setup([[['지1']]], [rg('지1'), ...P(['부산'])]); assert.deepEqual(fill(), ['지1+자사1']); // 다른 지역 공고엔 영향 없음
  setup([[['지1']]], [rg('지1'), ...P(['대전'], {is실적:false})]); assert.deepEqual(fill(), ['지1+자사1']); // 실적업체 해제
});
test('자동구성: 하나에만 들어가고 나머지 조합은 기존 우선순위', () => {
  setup([[['지1']],[['지2']],[['지3']]], [rg('지1'), rg('지2'), rg('지3'), ...P(['충남'])]);
  assert.deepEqual(fill().map((x) => x.split('+')[1]).sort(), ['실A','실C','자사1'].sort());
  setup([[['지1',60],['실C',40,'실적']],[['지2']]], [rg('지1'), rg('지2'), ...P(['대전'])]); // 이미 구성돼 있으면 그대로
  assert.deepEqual(fill(), ['지1+실C','지2+자사1']);
});
test('자동구성: 우선협정이 있는 지역사뿐이어도 필수업체 우선', () => {
  setup([[['지1']]], [rg('지1', {전기_우선협정:'실B'}), ...P(['대전'])]); assert.deepEqual(fill(), ['지1+실C']);
});
test('자동구성: 넣을 수 없으면 사유 표시', () => {
  setup([[['지1',60],['자사1',40,'실적']]], [rg('지1'), ...P(['대전'])]);
  assert.deepEqual(fill(), ['지1+자사1']); assert.match($('#m-auto-fill').textContent, /필수 협정업체 미구성: 실C \(대전\).*새로 넣을 조합이 없음/);
  setup([[['지1']]], [rg('지1'), ...P(['대전'], {실적5:1e6})]);
  assert.deepEqual(fill(), ['지1+자사1']); assert.match($('#m-auto-fill').textContent, /적격이 되지 않음/);
});
test('BiddAI: 필수업체 포함', () => {
  setup([], [rg('지1'), ...P(['대전'])]);
  let b = J('biddaiCompose()'); assert.equal(b.combos.length, 1); assert.equal(b.combos[0].partner, '실C'); assert.match(b.combos[0].why, /필수 협정지역\(대전\)/); assert.deepEqual(b.unMust, []);
  setup([], [rg('지1'), ...P(['대전'], {실적5:1e6})]);
  b = J('biddaiCompose()'); assert.equal(b.combos[0].partner, '자사1'); assert.match(b.unMust[0], /실C \(대전\)/);
});
test('BiddAI: 필수업체가 지역사 자신이면 그 지역사를 우선 구성', () => {
  setup([], [rg('지1'), rg('지2', {is실적:true,필수협정지역:['대전']}), co({업체명:'자사1',is자사:true})]);
  const b = J('biddaiCompose()'); assert.equal(b.combos[0].region, '지2'); assert.deepEqual(b.unMust, []);
});
test('조합 섹션 경고: 빠지면 표시, 넣으면 사라짐, 비교 조합은 구성으로 안 봄, 한전 제외', () => {
  setup([[['지1',60],['자사1',40,'실적']],[['지2',60],['실C',40,'실적']]], [rg('지1'), rg('지2'), ...P(['대전'])]);
  ev('refreshCombos()'); assert.equal(warn(), '');
  ev('state.combos[1].비교=true;refreshCombos()'); assert.match(warn(), /필수 협정업체가 조합에 없습니다: 실C \(대전\)/);
  ev(`state.bid.적격기준='한전';refreshCombos()`); assert.equal(warn(), '');
  setup([[]], [rg('지1'), ...P(['대전'])]); ev('refreshCombos()'); assert.equal(warn(), '');
});
test('업체등록: 실적업체 오른쪽 메뉴에서 여러 지역 선택·저장·다시 열기', () => {
  setup([[]], [rg('지1'), ...P([])]);
  ev(`canManageCompanyDB=function(){return true;};openCompanyModal(state.db.findIndex(function(c){return c.업체명==='실C';}))`);
  const d = $('#m-필수지역'); assert.ok(d); assert.equal(d.previousElementSibling.textContent, '순위');
  for (const x of ['대전','충남']) { const c = d.querySelector(`[data-mr="${x}"]`); c.checked = true; c.dispatchEvent(new w.Event('change', {bubbles:true})); }
  assert.match(d.querySelector('summary').textContent, /대전, 충남|충남, 대전/);
  $('#m-save').click();
  assert.deepEqual(J(`state.db.find(function(c){return c.업체명==='실C';}).필수협정지역`).sort(), ['대전','충남']);
  ev(`openCompanyModal(state.db.findIndex(function(c){return c.업체명==='실C';}))`);
  assert.equal($('#m-필수지역 [data-mr="대전"]').checked, true); ev(`MODAL_ROOT.innerHTML=''`);
  ev(`save();state.db=[];load();`); assert.equal(J(`state.db.find(function(c){return c.업체명==='실C';}).필수협정지역`).length, 2);
});
