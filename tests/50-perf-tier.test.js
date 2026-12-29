// 2026-12-29: 실적사 a·b·c군(군 안 순위 없음) + 분류 라디오(자사/실적사/1회성/일반)
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./helpers/load-app');
const { window: w } = loadApp();
const ev = (s) => w.eval(s);
const J = (s) => JSON.parse(ev(`JSON.stringify(${s})`));
const $ = (q) => w.document.querySelector(q);
const co = (o) => Object.assign({is자사:false,is실적:false,지역:'서울',공사업종:'전기',공사업등록일:'2010-01-01',부채비율:40,유동비율:200,시평액:9e9,실적5:2e10,일자리가점:0,groups:[]}, o);
function setup(tier, over) {
  ev(`state.bid=Object.assign(defaultBidObj(),{적격기준:'조달청',공종:'전기',추정가격:2e9,기초금액:2.2e9,업계평균부채비율:100,업계평균유동비율:100,최소지분율:10,지역의무지분:40,지역선택:['대전'],구성업체수:3,기본지분율:65});
  state.groups=['G1'];state.db=${JSON.stringify([co({업체명:'지역1',지역:'대전',실적5:0}), co({업체명:'지역2',지역:'대전',실적5:0}), ...['실A','실B','실C','실D'].map((n) => co(Object.assign({업체명:n,is실적:true,groups:n==='실B'?['G1']:[]}, (over||{})[n])))])};
  state.settings.실적순위=['실A','실B','실C','실D'];state.settings.실적군=${JSON.stringify(tier || {})};
  state.combos=['지역1','지역2'].map(function(n){var c=emptyCombo();c.slots=[_bdaiSlot(state.db.find(function(x){return x.업체명===n;}),0,'지역',calcBid()),emptySlot(),emptySlot()];return c;});`);
}
const top = () => [...w.document.querySelectorAll('.modal')].pop();
const shown = () => [...top().querySelectorAll('[data-pt-row]')].map((r) => r.dataset.ptDrop + ':' + r.children[1].textContent.trim());
const pick = (id) => { const e = $('#' + id); e.checked = true; e.dispatchEvent(new w.Event('change', {bubbles:true})); };
const open = (n) => ev(`canManageCompanyDB=function(){return true;};MODAL_ROOT.innerHTML='';openCompanyModal(${n === null ? 'null' : `state.db.findIndex(function(c){return c.업체명===${JSON.stringify(n)};})`})`);

test('자동구성·BiddAI·필요 목록: a군 → b군 → c군', () => {
  setup({실D:'a',실C:'b'});
  const m = J('autoFillCompose().report.map(function(x){return x.slots[1].업체명+":"+x.msg;})');
  assert.deepEqual(m.sort(), ['실C:실적사 b군','실D:실적사 a군']);
  const b = J('biddaiCompose()').combos; assert.deepEqual(b.map((c) => c.partner).sort(), ['실C','실D']); assert.match(b.map((c) => c.why).join(), /실적사 a군/);
  assert.deepEqual(ev(`buildTypeCompanyOptions('필요','',calcBid(),0,1)`).match(/실적사 · [^"]+/g), ['실적사 · a군 · 개별','실적사 · b군 · 개별','실적사 · c군 · 개별','실적사 · c군 · G1']);
});
test('같은 군 안에서는 예전 순위와 무관하게 적격 여유가 큰 쪽', () => {
  setup({}, {실A:{실적5:7e9}, 실B:{실적5:7e9}, 실C:{실적5:7e9}});
  const r = J('autoFillCompose().report.map(function(x){return x.slots[1].업체명+":"+x.msg;})');
  assert.ok(r.includes('실D:실적사'), r.join()); // 군을 안 나눴으면 군 표시 없음, 예전 4순위라도 여유가 크면 선택
});
test('군 설정 창: 번호 없음, 버튼·끌어놓기로 이동, 저장·취소', () => {
  setup(); ev('openPerfTierModal()');
  assert.equal(top().querySelector('input'), null);
  const btn = (n, t) => [...top().querySelectorAll('[data-pt-row]')].find((r) => r.children[1].textContent.trim() === n).querySelector(`[data-pt-tier="${t}"]`).click();
  btn('실C','a'); assert.deepEqual(shown(), ['a:실C','c:실A','c:실B','c:실D']);
  const drag = (i, sel) => { top().querySelectorAll('[data-pt-row]')[i].dispatchEvent(new w.Event('dragstart')); top().querySelector(sel).dispatchEvent(new w.Event('drop')); };
  drag(3, '[data-pt-drop="b"]'); assert.deepEqual(shown(), ['a:실C','b:실D','c:실A','c:실B']); // 빈 군에 놓기
  drag(2, '[data-pt-row][data-pt-drop="a"]'); assert.deepEqual(shown(), ['a:실A','a:실C','b:실D','c:실B']); // 업체 줄에 놓기
  top().querySelector('[data-pt-save]').click();
  assert.equal(ev(`['실A','실B','실C','실D'].map(perfTierOf).join('')`), 'acab');
  ev('openPerfTierModal()'); btn('실A','c'); top().querySelector('[data-pt-cancel]').click(); assert.equal(ev(`perfTierOf('실A')`), 'a');
});
test('분류 라디오: 신규는 일반이 기본, 하나만 선택', () => {
  setup(); open(null);
  assert.equal($('#m-is일반').checked, true); assert.equal($('#m-실적군').disabled, true);
  assert.deepEqual([...w.document.querySelectorAll('[name="m-kind"]')].map((x) => x.type), ['radio','radio','radio','radio']);
  pick('m-is실적'); assert.equal($('#m-is일반').checked, false); assert.equal($('#m-실적군').disabled, false);
  pick('m-is자사'); assert.equal($('#m-is실적').checked, false); assert.equal($('#m-실적군').disabled, true); assert.equal($('#m-bjw-panel').style.display, '');
  pick('m-is일반'); assert.equal($('#m-bjw-panel').style.display, 'none'); // 다른 분류로 바꾸면 변전 패널 닫힘
  ev(`MODAL_ROOT.innerHTML=''`);
});
test('업체 저장: 분류 하나·군 저장, 이름을 바꿔도 군 유지', () => {
  setup({실A:'a'}); open('실A');
  assert.equal($('#m-is실적').checked, true); assert.equal($('#m-실적군').value, 'a');
  $('#m-업체명').value = '실A2'; $('#m-save').click();
  assert.equal(ev(`perfTierOf('실A2')`), 'a'); assert.equal(ev(`'실A' in state.settings.실적군`), false);
  open('실B'); $('#m-실적군').value = 'b'; $('#m-save').click(); assert.equal(ev(`perfTierOf('실B')`), 'b');
  open('실B'); pick('m-is임시'); $('#m-save').click();
  assert.deepEqual(J(`(function(){var c=state.db.find(function(x){return x.업체명==='실B';});return [c.is자사,c.is실적,c.is임시];})()`), [false,false,true]);
  open('실C'); pick('m-is일반'); $('#m-save').click();
  assert.equal(ev(`companyKindOf(state.db.find(function(x){return x.업체명==='실C';}))`), '일반');
});
test('예전 데이터 정리: 자사 우선으로 하나만, 투찰확인 알림은 자사도 유지(불러오기·동기화·복원)', () => {
  const kinds = () => J(`state.db.map(function(c){return c.업체명+':'+[c.is자사,c.is실적,c.is임시].filter(Boolean).length+companyKindOf(c);})`);
  const want = ['창흥:1자사','겹침:1실적','임시:1임시','일반:0일반'];
  const raw = () => ev(`state.db=${JSON.stringify([co({업체명:'창흥',is자사:true,is실적:true}), co({업체명:'겹침',is실적:true,is임시:true}), co({업체명:'임시',is임시:true}), co({업체명:'일반'})])};delete state.settings.투찰알람;`);
  raw(); ev('save();state.db=[];load();'); assert.deepEqual(kinds(), want);
  assert.deepEqual(J('getBidCheckTargets()'), {자사:true,실적:true,전체:false});
  for (const fn of ['gistApplyData','restoreStateFromBackupObj']) { raw(); ev(`var _o=JSON.parse(JSON.stringify(state));state.db=[];${fn}(_o);`); assert.deepEqual(kinds(), want, fn); assert.equal(J('getBidCheckTargets()').자사, true, fn); }
  ev(`state.db=[{업체명:'창흥',is자사:true,is실적:false}];state.settings.투찰알람={targets:{자사:false,실적:true}};normalizeCompanyKinds(state.db);`);
  assert.equal(J('getBidCheckTargets()').자사, false); // 이미 정리된 뒤 사용자가 끈 설정은 건드리지 않음
});
