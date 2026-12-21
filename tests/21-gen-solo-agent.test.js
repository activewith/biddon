// 2026-12-10: 모든 적격기준 자사 단독 판정(한전·국방부 제외) + 설정 > 에이전트(기본 꺼짐)
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./helpers/load-app');
const { window: w } = loadApp();
const ev = (s) => w.eval(s);
const co = (o) => Object.assign({업체명:'갑',is자사:true,지역:'대전',공사업종:'전기',공사업등록일:'2010-01-01',부채비율:40,유동비율:200,시평액:5000000000,실적5:3000000000,일자리가점:0}, o);
function setBid(o){ ev(`state.combos=[];state.bid=Object.assign(defaultBidObj(),${JSON.stringify(o)});`); }
function setDb(list){ ev(`state.db=${JSON.stringify(list)};`); }
const solo = (name) => ev(`(function(){var c=state.db.find(function(x){return x.업체명===${JSON.stringify(name)};});var s=genericSoloScore(c,calcBid());return JSON.parse(JSON.stringify({ok:s.ok,적격:s.r.적격,사유:s.r.적격사유,needPerf:s.needPerf,regionOK:s.regionOK,over:!!s.row.over,func:s.combo.slots[0].Func||0,slots:s.combo.slots.length}));})()`);

test('조달청: 실적·시평 충분 → 통과', () => {
  setBid({적격기준:'조달청',공종:'전기',추정가격:2000000000,기초금액:2200000000,업계평균부채비율:100,업계평균유동비율:100});
  setDb([co({})]);
  const r = solo('갑');
  assert.equal(r.적격, true, r.사유); assert.equal(r.ok, true);
});
test('조달청: 실적 부족 → 미달 + 필요실적 표시', () => {
  setDb([co({실적5:100000000})]);
  const r = solo('갑');
  assert.equal(r.ok, false); assert.match(r.사유, /실적/); assert.ok(r.needPerf > 0);
});
test('조달청 단독: 시평이 투찰금액보다 작아도 최대지분율 게이트 미적용', () => {
  setDb([co({시평액:500000000})]);
  const r = solo('갑');
  assert.equal(r.over, false, r.사유); assert.equal(r.ok, true, r.사유);
});
test('조달청 단독: 공고에 시평제한이 있으면 그대로 미달', () => {
  ev(`state.bid.시평제한=1000000000;`);
  setDb([co({시평액:500000000})]);
  const r = solo('갑');
  ev(`state.bid.시평제한=null;`);
  assert.equal(r.ok, false); assert.match(r.사유, /시평/);
});
test('조달청 2개사 조합: 시평 기반 최대지분율 게이트는 유지', () => {
  setDb([co({시평액:500000000}), co({업체명:'을'})]);
  const r = ev(`(function(){var x=calcSlot({slots:[{grp:'실적',업체명:'갑',지분율:50},{grp:'지역',업체명:'을',지분율:50}]},calcBid());return {적격:x.적격,사유:x.적격사유,over:x.ROW[0].over};})()`);
  assert.equal(r.over, true); assert.equal(r.적격, false); assert.match(r.사유, /최대지분율/);
});
test('지역 선택이 있으면 자사 소재지가 달라 미달', () => {
  ev(`state.bid.지역선택=['서울'];`);
  setDb([co({})]);
  assert.equal(ev(`getRegionList().length`), 1);
  const r = solo('갑');
  ev(`state.bid.지역선택=[];`);
  assert.equal(r.regionOK, false); assert.equal(r.ok, false);
  assert.equal(solo('갑').regionOK, true);
});
test('복합(전기+통신): 자사 참여종목에 통신이 있으면 분담 슬롯 자동 구성', () => {
  setBid({적격기준:'조달청',공종:'복합(전기+통신)',추정가격:2000000000,기초금액:2200000000,업계평균부채비율:100,업계평균유동비율:100});
  setDb([co({공사업종:'전기,통신'}), co({업체명:'을'})]);
  assert.equal(solo('갑').slots, 2);
  const r = solo('을');
  assert.equal(r.slots, 1); assert.equal(r.ok, false);
});
test('철도공단: 기술점수는 철도기술점수 DB 합산값을 Func로 사용', () => {
  setBid({적격기준:'철도공단',공종:'전기',추정가격:2000000000,기초금액:2200000000,업계평균부채비율:100,업계평균유동비율:100});
  setDb([co({})]);
  ev(`state.railTechDB=[{id:'r1',업체명:'갑',rows:[{이름:'a',등급:'고급',참여일수:3650,소장참여일수:0,포함:true}]}];`);
  const want = ev(`railTechCompanyTotal(state.railTechDB[0])`);
  assert.equal(solo('갑').func, want);
  ev(`state.railTechDB=[];`);
});
test('LH·지자체에서도 판정이 오류 없이 동작', () => {
  for (const 기준 of ['LH','지자체','도로공사','수자원공사','인천공항']) {
    setBid({적격기준:기준,공종:'전기',추정가격:3500000000,기초금액:3850000000,업계평균부채비율:100,업계평균유동비율:100});
    setDb([co({})]);
    const r = solo('갑');
    assert.equal(typeof r.적격, 'boolean', 기준);
  }
});
test('렌더: 지역 요건 충족 자사만 표시, 없으면 표 숨김, 전국은 표시', () => {
  setDb([co({업체명:'대전사'}), co({업체명:'충북사',지역:'충북'})]);
  setBid({적격기준:'조달청',공종:'전기',추정가격:2000000000,기초금액:2200000000,지역선택:['충북']});
  ev(`renderGenericSolo(calcBid());`);
  let el = w.document.getElementById('gen-solo');
  assert.notEqual(el.style.display, 'none'); assert.match(el.textContent, /충북사/); assert.doesNotMatch(el.textContent, /대전사/);
  setBid({적격기준:'조달청',공종:'전기',추정가격:2000000000,기초금액:2200000000,지역선택:['서울']});
  ev(`renderGenericSolo(calcBid());`);
  assert.equal(w.document.getElementById('gen-solo').style.display, 'none');
  setBid({적격기준:'조달청',공종:'전기',추정가격:2000000000,기초금액:2200000000,지역선택:['전국']});
  ev(`renderGenericSolo(calcBid());`);
  el = w.document.getElementById('gen-solo');
  assert.match(el.textContent, /충북사/); assert.match(el.textContent, /대전사/);
});
test('렌더: 한전·국방부는 숨김, 나머지는 표시', () => {
  setDb([co({})]);
  for (const [기준, show] of [['조달청',true],['LH',true],['한전',false],['국방부',false]]) {
    setBid({적격기준:기준,공종:'전기',추정가격:2000000000,기초금액:2200000000});
    ev(`renderGenericSolo(calcBid());`);
    const el = w.document.getElementById('gen-solo');
    assert.equal(el.style.display !== 'none', show, 기준);
    if (show) assert.match(el.textContent, /자사 단독 판정/);
  }
});
test('에이전트: 자동 활성화 기본값은 꺼짐, 부팅 시 켜지지 않음', () => {
  ev(`delete state.settings.agent;`);
  assert.equal(ev(`agentSettings().autoStart`), false);
  ev(`initAgentOnBoot();`);
  assert.equal(ev(`AGENT_RT.active`), false);
  assert.match(w.document.getElementById('btn-nav-agent').textContent, /^BiddAIoff$/);
});
test('에이전트: 자동 활성화 켜면 부팅 시 활성, 설정에서 끄기 — 상단 버튼은 자동구성 토글(2026-12-17)', () => {
  ev(`state.settings.agent.autoStart=true;state.settings.biddaiCompose=false;initAgentOnBoot();`);
  assert.equal(ev(`AGENT_RT.active`), true);
  w.document.getElementById('btn-nav-agent').click();
  assert.equal(ev(`AGENT_RT.active`), true);       // 상단 버튼은 수집 에이전트를 건드리지 않음
  assert.equal(ev(`biddaiComposeOn()`), true);
  ev(`agentSetActive(false,{silent:true});state.settings.biddaiCompose=false;`);
  assert.equal(ev(`AGENT_RT.active`), false);
  ev(`state.settings.agent.autoStart=false;`);
});
test('에이전트: 인증키는 state(동기화 대상)에 들어가지 않음', () => {
  ev(`setAgentKey('dataGoKr','TESTKEY');`);
  assert.equal(ev(`agentKeys().dataGoKr`), 'TESTKEY');
  assert.equal(ev(`JSON.stringify(state).indexOf('TESTKEY')`), -1);
  assert.equal(ev(`agentPreflight().some(function(x){return /인증키/.test(x);})`), false);
  ev(`setAgentKey('dataGoKr','');`);
});
test('에이전트: 설정 탭 HTML 생성', () => {
  const h = ev(`agentTabHTML()`);
  assert.match(h, /앱 실행 시 에이전트 자동 활성화/);
  assert.match(h, /data-agent="autoStart"(?! checked)/);
});
test('자동분배: 도로공사는 시평 기반 최대지분율로 깎지 않고 약정지분율 그대로', () => {
  setBid({적격기준:'도로공사',공종:'전기',추정가격:2462580000,기초금액:2708838000,지역의무지분:30,최소지분율:10,구성업체수:5,지역선택:['경기'],업계평균부채비율:120.77,업계평균유동비율:142.57});
  setDb([co({업체명:'지역A',is자사:false,지역:'경기',시평액:565623000,실적5:0,개별최대지분율:30})]);
  ev(`state.combos=[{slots:[{grp:'지역',업체명:'지역A',지분율:0,시평액:565623000,개별최대지분율:30},{grp:'지역',업체명:'',지분율:0}]}];recommendRegional(0);`);
  const pct = ev(`state.combos[0].slots.find(function(s){return s.업체명==='지역A';}).지분율`);
  assert.equal(Number(pct), 30);
});
test('한전·국방부 단독판정표도 지역 요건 충족 자사만, 없으면 숨김', () => {
  setDb([co({업체명:'대전사'}), co({업체명:'충북사',지역:'충북'})]);
  for (const [기준, id] of [['한전','kepco-solo'],['국방부','mnd-solo']]) {
    const fn = 기준==='한전' ? 'renderKepcoSolo' : 'renderMndSolo';
    setBid({적격기준:기준,공종:'전기',추정가격:2000000000,기초금액:2200000000,지역선택:['충북']});
    ev(`${fn}(calcBid());`);
    let el = w.document.getElementById(id);
    assert.notEqual(el.style.display, 'none', 기준); assert.match(el.textContent, /충북사/); assert.doesNotMatch(el.textContent, /대전사/);
    setBid({적격기준:기준,공종:'전기',추정가격:2000000000,기초금액:2200000000,지역선택:['서울']});
    ev(`${fn}(calcBid());`);
    assert.equal(w.document.getElementById(id).style.display, 'none', 기준);
    setBid({적격기준:기준,공종:'전기',추정가격:2000000000,기초금액:2200000000,지역선택:[]});
    ev(`${fn}(calcBid());`);
    el = w.document.getElementById(id);
    assert.match(el.textContent, /대전사/, 기준);
  }
});
