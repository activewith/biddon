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
  assert.deepEqual(o.unRegions, ['지역2(a)']);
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

test('b영역: 혼자 의무지분 못 채우는 지역사 2곳 + 상대 1곳 (구성업체수 3)', () => {
  setup();
  const e7 = ev(`calcBid().E7`);
  ev(`state.bid.구성업체수=3;state.db=state.db.filter(function(c){return !/^지역/.test(c.업체명);});`);
  ev(`state.db.push(${JSON.stringify(co({업체명:'작은1',시평액:0}))},${JSON.stringify(co({업체명:'작은2',시평액:0}))});`);
  ev(`state.db.forEach(function(c){if(/^작은/.test(c.업체명))c.시평액=${e7}*0.25;});`);
  const o = JSON.parse(ev(`JSON.stringify(biddaiCompose())`));
  assert.equal(o.nB, 2);
  const b = o.combos.find(c => c.area === 'b');
  assert.ok(b, 'b 조합 생성');
  assert.deepEqual([b.region, b.region2].sort(), ['작은1','작은2']);
  assert.ok(b.rs + b.rs2 >= 40 && b.rs <= 25 && b.rs2 <= 25);
  assert.equal(Math.round(b.rs + b.rs2 + b.ps), 100);
  assert.equal(ev(`biddaiJudgeRow(${JSON.stringify(b)}).적격`), true);
  ev(`state.bid.구성업체수=2;`);
  const o2 = JSON.parse(ev(`JSON.stringify(biddaiCompose())`));
  assert.equal(o2.pairOff, true);
  assert.equal(o2.combos.filter(c => c.area === 'b').length, 0);
});
test('c영역: 감점 지역사는 a 다음 순서, 적격(신인도 보완 포함) 조합만 제안', () => {
  setup();
  ev(`state.db.push(${JSON.stringify(co({업체명:'감점사',부채비율:900,유동비율:20}))});`);
  const o = JSON.parse(ev(`JSON.stringify(biddaiCompose())`));
  assert.equal(o.nC, 1);
  o.combos.forEach(c => assert.equal(ev(`biddaiJudgeRow(${JSON.stringify(c)}).적격`), true));
  const areas = o.combos.map(c => c.area);
  assert.deepEqual(areas, areas.slice().sort());     // a → b → c 순서
});

test('c영역: 신인도 보완 가능하면 지역사 지분을 낮춰 조합, 불가능하면 제외', () => {
  setup();
  ev(`state.db=${JSON.stringify([co({업체명:'감점사',부채비율:110,유동비율:110}), co({업체명:'실A',지역:'서울',is실적:true,실적5:20000000000,일자리가점:3})])};`);
  let o = JSON.parse(ev(`JSON.stringify(biddaiCompose())`));
  assert.equal(o.combos.length, 1);
  assert.equal(o.combos[0].area, 'c');
  assert.ok(o.combos[0].rs < 65);
  ev(`state.db[0].부채비율=900;state.db[0].유동비율=20;`);
  o = JSON.parse(ev(`JSON.stringify(biddaiCompose())`));
  assert.equal(o.combos.length, 0);
  assert.deepEqual(o.unRegions, ['감점사(c)']);
});
test('실적사 순위 창: 기존 실적업체 체크·[순위] 버튼으로 열림, 번호 입력·드래그로 이동', () => {
  setup();
  ev(`canManageCompanyDB=function(){return true;};MODAL_ROOT.innerHTML='';openCompanyModal(state.db.findIndex(function(c){return c.업체명==='실A';}));`);
  const cb = w.document.getElementById('m-is실적');
  cb.checked = false; cb.dispatchEvent(new w.Event('change',{bubbles:true}));
  cb.checked = true; cb.dispatchEvent(new w.Event('change',{bubbles:true}));
  const top = () => [...w.document.querySelectorAll('.modal')].pop();
  assert.match(top().textContent, /실A\s*이 업체/);                       // 이미 있는 업체는 '이 업체'로 강조
  // 번호 입력: 실A(3위) → 1위
  const inp = top().querySelector('[data-pr-num="2"]'); inp.value = '1';
  inp.dispatchEvent(new w.KeyboardEvent('keydown',{key:'Enter'}));
  const names = () => [...top().querySelectorAll('[data-pr-row] td:nth-child(3)')].map(td => td.textContent.replace(/(이 업체|추가)$/,'').trim());
  assert.deepEqual(names(), ['실A','실B','실C']);
  // 드래그: 실C(3위)를 실A 위(1위)로
  const rows = top().querySelectorAll('[data-pr-row]');
  rows[2].dispatchEvent(new w.Event('dragstart'));
  const drop = new w.Event('drop'); drop.clientY = -9999; rows[0].dispatchEvent(drop);
  assert.deepEqual(names(), ['실C','실A','실B']);
  top().querySelector('[data-pr-save]').click();
  assert.deepEqual(JSON.parse(ev(`JSON.stringify(perfRankList())`)), ['실C','실A','실B']);
  w.document.querySelector('[data-perf-rank-for="m"]').click();
  assert.match(top().textContent, /실적사 우선순위/);
  top().querySelector('[data-pr-cancel]').click();
  ev(`MODAL_ROOT.innerHTML='';`);
});
