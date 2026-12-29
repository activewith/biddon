// 2026-12-29: 실적사 필수 협정지역 — 조합에 없는 필수업체 수 표시(자동구성 우선순위에는 영향 없음)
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
const badge = () => { ev('refreshCombos()'); const e = $('#must-coop-badge'); return {n: Number((e.querySelector('summary span') || {textContent:'0'}).textContent), t: e.textContent}; };
const must3 = () => ['필1','필2','필3'].map((n) => co({업체명:n,is실적:true,필수협정지역:['충북']}));

test('충북 필수업체 3곳 중 2곳 구성 → 1, 목록에 빠진 업체', () => {
  setup([[['지1',60],['필1',40,'실적']],[['지2',60],['필2',40,'실적']]], [rg('지1',{지역:'충북'}), rg('지2',{지역:'충북'}), ...must3()], {지역선택:['충북']});
  const b = badge(); assert.equal(b.n, 1); assert.match(b.t, /필수업체 1개 남음/); assert.match(b.t, /3개 중 2개 구성/); assert.match(b.t, /필3/); assert.doesNotMatch(b.t, /필1/);
  assert.equal($('#must-coop-badge').nextElementSibling.id, 'btn-auto-compose');
  ev(`state.combos[1].비교=true;`); assert.equal(badge().n, 2); // 비교 조합은 구성으로 보지 않음
});
test('조합이 비어 있으면 전부, 모두 구성되거나 해당 없으면 표시 안 함', () => {
  const db = [rg('지1',{지역:'충북'}), ...must3()];
  setup([[]], db, {지역선택:['충북']}); assert.equal(badge().n, 3);
  setup([['필1','필2','필3'].map((n) => [n,30,'실적'])], db, {지역선택:['충북']}); assert.equal(badge().t, '');
  setup([[]], db, {지역선택:['대전']}); assert.equal(badge().t, '');
  setup([[]], db, {지역선택:['충북'],적격기준:'한전'}); assert.equal(badge().t, '');
  ev(`state.bid.적격기준='조달청';state.db.forEach(function(c){c.is실적=false;});`); assert.equal(badge().t, '');
});
test('자동구성·BiddAI 순서는 필수 지정과 무관', () => {
  setup([[['지1']]], [rg('지1'), ...P(['대전'])]); assert.deepEqual(fill(), ['지1+자사1']);
  assert.doesNotMatch($('#m-auto-fill').textContent, /필수/); assert.equal(badge().n, 1);
  setup([], [rg('지1'), ...P(['대전'])]); assert.equal(J('biddaiCompose()').combos[0].partner, '자사1');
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
test('실적업체 체크 시에만 필수 협정지역 선택 가능(업체등록·경영확인서 메뉴 공통)', () => {
  setup([[]], [rg('지1'), ...P(['대전'], {is실적:false})]);
  ev(`canManageCompanyDB=function(){return true;};openCompanyModal(state.db.findIndex(function(c){return c.업체명==='실C';}))`);
  const st = () => { const d = $('#m-필수지역'); return [d.style.pointerEvents === 'none', d.querySelector('summary').tabIndex, [...d.querySelectorAll('[data-mr]')].every((x) => x.disabled)]; };
  assert.deepEqual(st(), [true, -1, true]);
  const cb = $('#m-is실적'); const flip = (v) => { cb.checked = v; cb.dispatchEvent(new w.Event('change', {bubbles:true})); };
  flip(true); assert.deepEqual(st(), [false, 0, false]);
  flip(false); assert.deepEqual(st(), [true, -1, true]);
  for (const on of [true, false]) assert.equal(/data-mr="대전"[^>]*disabled/.test(ev(`mustRegionHTML('m-c',{is실적:${on}})`)), !on);
  ev(`document.querySelectorAll('.modal-back').forEach(function(x){x.remove();});`);
});
