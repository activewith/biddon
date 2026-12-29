// 2026-12-29: 실적사 a·b·c군 — 군 → 군 안 순위
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./helpers/load-app');
const { window: w } = loadApp();
const ev = (s) => w.eval(s);
const J = (s) => JSON.parse(ev(`JSON.stringify(${s})`));
const co = (o) => Object.assign({is자사:false,is실적:false,지역:'서울',공사업종:'전기',공사업등록일:'2010-01-01',부채비율:40,유동비율:200,시평액:9e9,실적5:2e10,일자리가점:0,groups:[]}, o);
function setup(tier) {
  ev(`state.bid=Object.assign(defaultBidObj(),{적격기준:'조달청',공종:'전기',추정가격:2e9,기초금액:2.2e9,업계평균부채비율:100,업계평균유동비율:100,최소지분율:10,지역의무지분:40,지역선택:['대전'],구성업체수:3,기본지분율:65});
  state.groups=['G1'];state.db=${JSON.stringify([co({업체명:'지역1',지역:'대전',실적5:0}), co({업체명:'지역2',지역:'대전',실적5:0}), ...['실A','실B','실C','실D'].map((n) => co({업체명:n,is실적:true,groups:n==='실B'?['G1']:[]}))])};
  state.settings.실적순위=['실A','실B','실C','실D'];state.settings.실적군=${JSON.stringify(tier || {})};
  state.combos=['지역1','지역2'].map(function(n){var c=emptyCombo();c.slots=[_bdaiSlot(state.db.find(function(x){return x.업체명===n;}),0,'지역',calcBid()),emptySlot(),emptySlot()];return c;});`);
}
const top = () => [...w.document.querySelectorAll('.modal')].pop();
const shown = () => [...top().querySelectorAll('[data-pr-row]')].map((r) => r.querySelector('[data-pr-tier][style*="#2563eb"]').dataset.prTier + r.querySelector('[data-pr-num]').value + r.children[2].textContent.trim());

test('군을 나누기 전에는 종전 순서·표시 그대로', () => {
  setup(); assert.deepEqual(J('perfRankList()'), ['실A','실B','실C','실D']);
  assert.equal(ev(`perfRankLabel('실B')`), '2순위');
});
test('a군 → b군 → c군, 군 안에서는 순위 순', () => {
  setup({실D:'a',실C:'b',실B:'a'});
  assert.deepEqual(J('perfRankList()'), ['실B','실D','실C','실A']);
  assert.equal(ev(`perfRankLabel('실D')`), 'a군 2순위'); assert.equal(ev(`perfRankLabel('실A')`), 'c군 1순위');
});
test('자동구성·BiddAI·필요 목록이 군 순서를 따른다', () => {
  setup({실D:'a',실C:'b'});
  const r = J('autoFillCompose().report.map(function(x){return x.slots[1].업체명+":"+x.msg;})');
  assert.deepEqual(r.sort(), ['실C:실적사 b군 1순위','실D:실적사 a군 1순위']);
  const b = J('biddaiCompose()'); assert.match(JSON.stringify(b), /실D/); assert.match(JSON.stringify(b), /a군 1순위/); assert.doesNotMatch(JSON.stringify(b.combos), /실A/);
  const labels = ev(`buildTypeCompanyOptions('필요','',calcBid(),0,1)`).match(/실적사 · [^"]+/g);
  assert.deepEqual(labels, ['실적사 · a군 · 개별','실적사 · b군 · 개별','실적사 · c군 · 개별','실적사 · c군 · G1']);
});
test('순위 창: 버튼으로 군 이동, 군 안 번호, 빈 군·제목줄에 놓기, 저장·취소', () => {
  setup(); ev('openPerfRankModal({})');
  const btn = (n, t) => { const tr = [...top().querySelectorAll('[data-pr-row]')].find((r) => r.children[2].textContent.trim() === n); tr.querySelector(`[data-pr-tier="${t}"]`).click(); };
  btn('실C','a'); btn('실D','a');
  assert.deepEqual(shown(), ['a1실C','a2실D','c1실A','c2실B']);
  const num = top().querySelector('[data-pr-num="1"]'); num.value = '1'; num.dispatchEvent(new w.KeyboardEvent('keydown', {key:'Enter'}));
  assert.deepEqual(shown(), ['a1실D','a2실C','c1실A','c2실B']);
  const n9 = top().querySelector('[data-pr-num="0"]'); n9.value = '9'; n9.dispatchEvent(new w.KeyboardEvent('keydown', {key:'Enter'})); // 군 밖으로는 안 나감
  assert.deepEqual(shown(), ['a1실C','a2실D','c1실A','c2실B']);
  top().querySelectorAll('[data-pr-row]')[3].dispatchEvent(new w.Event('dragstart'));
  top().querySelector('[data-pr-head="b"]').dispatchEvent(new w.Event('drop'));
  assert.deepEqual(shown(), ['a1실C','a2실D','b1실B','c1실A']);
  top().querySelectorAll('[data-pr-row]')[3].dispatchEvent(new w.Event('dragstart')); // c → a군 업체 아래로 끌기
  const d = new w.Event('drop'); d.clientY = 9999; top().querySelectorAll('[data-pr-row]')[0].dispatchEvent(d);
  assert.deepEqual(shown(), ['a1실C','a2실A','a3실D','b1실B']);
  top().querySelector('[data-pr-save]').click();
  assert.deepEqual(J('perfRankList()'), ['실C','실A','실D','실B']);
  ev('openPerfRankModal({})'); btn('실C','c'); top().querySelector('[data-pr-cancel]').click();
  assert.equal(ev(`perfTierOf('실C')`), 'a');
});
test('업체명 변경·신규 업체에 군이 따라간다', () => {
  setup({실A:'a'}); ev(`state.settings.실적군[BIDDAI_PR_NEW]='b';perfRankOnCompanySaved('실A','실A2',true);perfRankOnCompanySaved(null,'신규',true);`);
  assert.equal(ev(`perfTierOf('실A2')`), 'a');
});
test('새로고침·동기화·백업 복원 후에도 유지', () => {
  setup({실D:'a',실C:'b'});
  ev(`save();state.settings.실적군={};load();`); assert.equal(ev(`perfTierOf('실D')`), 'a');
  for (const fn of ['gistApplyData','restoreStateFromBackupObj']) {
    ev(`var _o=JSON.parse(JSON.stringify(state));state.settings.실적군={};${fn}(_o);`);
    assert.equal(ev(`perfTierOf('실D')+perfTierOf('실C')`), 'ab', fn);
  }
});
