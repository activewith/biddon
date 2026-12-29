// 2026-12-10: 자사 최적 조합 제안 — 우선순위·허용폭, 자사 교체, 지분 재배분
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./helpers/load-app');
const { window: w } = loadApp();
const ev = (s) => w.eval(s);
test('2026-12-29: 화면에서 제거 — 체크박스·설정 없음, 예전에 체크해 둔 공고도 비교 창이 뜨지 않음', () => {
  assert.equal(w.document.getElementById('chk-자사최적제안'), null);
  ev(`state.bid.자사최적제안=true;state.settings.jasaOpt={defaultOn:true};`);
  assert.equal(ev('jasaOptChecked()'), false);
  ev('delete state.bid.자사최적제안;delete state.settings.jasaOpt;JASA_OPT_ENABLED=true;'); // 아래는 남겨 둔 계산 코드 확인용
});
const base = {is자사:false,지역:'대전',공사업종:'전기',공사업등록일:'2010-01-01',부채비율:40,유동비율:200,시평액:5000000000,실적5:3000000000,일자리가점:0};
const co = (o) => Object.assign({}, base, o);

test('jasaOptPick: 허용폭 미만이면 상위 순위(신용 후순위) 우선, 이상이면 자사지분 우선', () => {
  const cands = (a, b) => JSON.stringify([{share:a,sinindo:0,credit:1,diff:0,id:'credit'},{share:b,sinindo:0,credit:0,diff:0,id:'nocredit'}]);
  const pick = (c, tol) => ev(`jasaOptPick(${c},['credit','share','sinindo'],${tol}).id`);
  assert.equal(pick(cands(53, 50), 5), 'nocredit');  // 3%p 차이 → 미미
  assert.equal(pick(cands(57, 50), 5), 'credit');    // 7%p 차이 → 자사지분
  assert.equal(pick(cands(57, 50), 0), 'nocredit');  // 허용폭 0 → 순수 우선순위
});
test('jasaOptPick: 자사지분 1순위면 허용폭 안에서 하위 조건으로 결정', () => {
  const c = JSON.stringify([{share:50,sinindo:0,credit:1,diff:0,id:'a'},{share:46,sinindo:0,credit:0,diff:0,id:'b'},{share:40,sinindo:0,credit:0,diff:0,id:'c'}]);
  assert.equal(ev(`jasaOptPick(${c},['share','credit','sinindo'],5).id`), 'b');
  assert.equal(ev(`jasaOptPick(${c},['share','credit','sinindo'],0).id`), 'a');
});
test('조달청 2개사: 자사지분 최대로 재배분 + 더 큰 자사로 교체', () => {
  ev(`state.bid=Object.assign(defaultBidObj(),{적격기준:'조달청',공종:'전기',추정가격:2000000000,기초금액:2200000000,업계평균부채비율:100,업계평균유동비율:100,최소지분율:10,구성업체수:2});`);
  ev(`state.db=${JSON.stringify([co({업체명:'자사작',is자사:true,시평액:800000000}), co({업체명:'자사큰',is자사:true,시평액:5000000000}), co({업체명:'파트너'})])};`);
  ev(`state.settings.jasaOpt={order:['share','sinindo','credit'],tol:5,step:1,defaultOn:false};`);
  ev(`state.combos=[{slots:[Object.assign(emptySlot(),{grp:'실적',업체명:'자사작',지분율:30}),Object.assign(emptySlot(),{grp:'실적',업체명:'파트너',지분율:70})]}];`);
  const r = ev(`(function(){var o=jasaOptimizeAll()[0];return JSON.stringify({changed:o.changed,names:o.combo.slots.map(function(s){return s.업체명+':'+s.지분율;})});})()`);
  const o = JSON.parse(r);
  assert.equal(o.changed, true);
  assert.deepEqual(o.names, ['자사큰:90', '파트너:10']); // 최소지분율 10% 남기고 자사 최대
});
test('자사 없는 조합은 건너뜀', () => {
  ev(`state.combos=[{slots:[Object.assign(emptySlot(),{grp:'실적',업체명:'파트너',지분율:100})]}];`);
  assert.equal(ev(`jasaOptimizeAll()[0].skip`), '자사 없음');
});
test('조합결과TXT: 체크 시 좌우 비교 창, 해제 시 기존 창', () => {
  ev(`state.combos=[{slots:[Object.assign(emptySlot(),{grp:'실적',업체명:'자사작',지분율:30}),Object.assign(emptySlot(),{grp:'실적',업체명:'파트너',지분율:70})]}];`);
  ev(`state.bid.자사최적제안=true;exportCombosText();`);
  const opt = w.document.getElementById('m-ct-opt');
  assert.ok(opt); assert.match(opt.textContent, /자사큰/);
  assert.ok(w.document.getElementById('m-ct-opt-apply'));
  ev(`MODAL_ROOT.innerHTML='';state.bid.자사최적제안=false;exportCombosText();`);
  assert.equal(w.document.getElementById('m-ct-opt'), null);
  assert.ok(w.document.getElementById('m-ct-txt'));
  ev(`MODAL_ROOT.innerHTML='';`);
});
test('기본 체크 설정: 공고에 값이 없으면 설정 기본값을 따름', () => {
  ev(`delete state.bid.자사최적제안;state.settings.jasaOpt.defaultOn=true;`);
  assert.equal(ev(`jasaOptChecked()`), true);
  ev(`state.settings.jasaOpt.defaultOn=false;`);
  assert.equal(ev(`jasaOptChecked()`), false);
});
test('설정 HTML: 우선순위 3개 + 허용폭 + 기본 체크', () => {
  const h = ev(`jasaOptTabHTML()`);
  for (const t of ['자사 지분율 최대','신인도 가점 의존 최소','신용평가 대체 구성 후순위','지분율 허용폭','자사최적제안']) assert.ok(h.includes(t), t);
});
test('약정지분율 준수가 자사 지분율보다 먼저: 파트너 약정 30%면 30% 유지', () => {
  ev(`state.bid=Object.assign(defaultBidObj(),{적격기준:'조달청',공종:'전기',추정가격:2000000000,기초금액:2200000000,업계평균부채비율:100,업계평균유동비율:100,최소지분율:10,구성업체수:2});`);
  ev(`state.db=${JSON.stringify([co({업체명:'자사큰',is자사:true,시평액:5000000000}), co({업체명:'파트너',개별최대지분율:27})])};`);
  ev(`state.settings.jasaOpt={order:['share','sinindo','credit'],tol:5,step:5,defaultOn:false};`);
  ev(`state.combos=[{slots:[Object.assign(emptySlot(),{grp:'실적',업체명:'자사큰',지분율:50}),Object.assign(emptySlot(),{grp:'실적',업체명:'파트너',지분율:50,개별최대지분율:27})]}];`);
  const names = JSON.parse(ev(`JSON.stringify(jasaOptimizeAll()[0].combo.slots.map(function(s){return s.업체명+':'+s.지분율;}))`));
  assert.deepEqual(names, ['자사큰:75', '파트너:25']); // 탐색 단위 5%여도 약정값 27은 후보에 포함
});
test('약정을 지키면 부적격일 때만 약정을 최소로 줄임', () => {
  // 파트너 실적만 있고 자사 실적 0 → 파트너 지분이 일정 이상이어야 실적 통과. 약정 27%로는 부족하면 줄이는 대신... 약정 초과는 안 하므로 적격 구성 없음
  ev(`state.db=${JSON.stringify([co({업체명:'자사큰',is자사:true,시평액:5000000000,실적5:0}), co({업체명:'파트너',개별최대지분율:27,실적5:3000000000})])};`);
  ev(`state.combos=[{slots:[Object.assign(emptySlot(),{grp:'실적',업체명:'자사큰',지분율:50}),Object.assign(emptySlot(),{grp:'실적',업체명:'파트너',지분율:50,개별최대지분율:27})]}];`);
  const o = ev(`(function(){var o=jasaOptimizeAll()[0];return o.none?'none':JSON.stringify(o.combo.slots.map(function(s){return s.지분율;}));})()`);
  assert.equal(o, 'none');
});
test('약정 미달이 허용폭(전체 %p) 미만이면 자사 업체 전원 구성을 우선 — 창흥 중복 대신 창전 유지', () => {
  ev(`state.bid=Object.assign(defaultBidObj(),{적격기준:'조달청',공종:'전기',추정가격:2000000000,기초금액:2200000000,업계평균부채비율:100,업계평균유동비율:100,최소지분율:10,구성업체수:2});`);
  ev(`state.db=${JSON.stringify([co({업체명:'창흥',is자사:true,실적5:10000000000}), co({업체명:'창전',is자사:true,실적5:3900000000}), co({업체명:'동은'}), co({업체명:'삼성',실적5:1000000000,개별최대지분율:60})])};`);
  ev(`state.settings.jasaOpt={order:['coverage','share','sinindo','credit'],tol:5,step:1,defaultOn:false};`);
  ev(`state.combos=[{slots:[Object.assign(emptySlot(),{grp:'실적',업체명:'창흥',지분율:51}),Object.assign(emptySlot(),{grp:'실적',업체명:'동은',지분율:49})]},
                   {slots:[Object.assign(emptySlot(),{grp:'실적',업체명:'삼성',지분율:55,개별최대지분율:60}),Object.assign(emptySlot(),{grp:'실적',업체명:'창전',지분율:45})]}];`);
  const r = JSON.parse(ev(`JSON.stringify(jasaOptimizeAll().map(function(o){return o.combo.slots.map(function(s){return s.업체명+':'+s.지분율;});}))`));
  assert.equal(r[0][0].split(':')[0], '창흥');
  assert.deepEqual(r[1], ['삼성:55', '창전:45']); // 창전이 실적을 채우는 최소 약정 미달 2%p(<5)
  // 허용폭 0이면 약정 우선 → 창전은 40%로 실적 미달이라 창흥으로 교체(중복)
  ev(`state.settings.jasaOpt.tol=0;`);
  const r0 = JSON.parse(ev(`JSON.stringify(jasaOptimizeAll()[1].combo.slots.map(function(s){return s.업체명+':'+s.지분율;}))`));
  assert.deepEqual(r0, ['삼성:60', '창흥:40']);
  ev(`state.settings.jasaOpt.tol=5;`);
});
test('기존 저장 순서에 자사 전원 구성이 없으면 1순위로 추가', () => {
  ev(`state.settings.jasaOpt={order:['share','credit','sinindo'],tol:5,step:1,defaultOn:false};`);
  assert.deepEqual(JSON.parse(ev(`JSON.stringify(jasaOptSettings().order)`)), ['coverage','share','credit','sinindo']);
});
test('허용폭은 이하: 차이가 정확히 5%p면 같은 것으로 봄', () => {
  const c = JSON.stringify([{share:55,sinindo:0,credit:1,diff:0,agreed:0,id:'credit'},{share:50,sinindo:0,credit:0,diff:0,agreed:0,id:'nocredit'}]);
  assert.equal(ev(`jasaOptPick(${c},['credit','share','sinindo'],5).id`), 'nocredit');
  const c2 = JSON.stringify([{share:50,sinindo:0,credit:0,diff:0,agreed:5,names:['창전'],id:'a'},{share:50,sinindo:0,credit:0,diff:0,agreed:0,id:'b'}]);
  assert.equal(ev(`_jasaAgreedFilter(${c2},5).length`), 2);
  assert.equal(ev(`_jasaAgreedFilter(${c2},4).length`), 1);
});
test('제안 지분율은 5% 단위 + 49·51만 (2026-12-11)', () => {
  assert.equal(ev(`[30,35,45,49,50,51,55,70,25].every(jasaOptShareOK)`), true);
  assert.equal(ev(`[43,57,48,52,33].some(jasaOptShareOK)`), false);
  ev(`state.bid=Object.assign(defaultBidObj(),{적격기준:'조달청',공종:'전기',추정가격:2000000000,기초금액:2200000000,업계평균부채비율:100,업계평균유동비율:100,최소지분율:10,구성업체수:2});`);
  ev(`state.db=${JSON.stringify([co({업체명:'자사큰',is자사:true,시평액:5000000000}), co({업체명:'파트너'})])};`);
  ev(`state.settings.jasaOpt={order:['share','sinindo','credit'],tol:0,step:1,defaultOn:false};`);
  ev(`state.combos=[{slots:[Object.assign(emptySlot(),{grp:'실적',업체명:'자사큰',지분율:57}),Object.assign(emptySlot(),{grp:'실적',업체명:'파트너',지분율:43,개별최대지분율:43})]}];`);
  const o = ev(`(function(){var o=jasaOptimizeAll()[0];return JSON.stringify(o.combo?o.combo.slots.map(function(s){return Number(s.지분율);}):null);})()`);
  const shares = JSON.parse(o);
  assert.ok(shares, '제안 없음');
  shares.forEach(v => assert.ok(v % 5 === 0 || v === 49 || v === 51, 'share ' + v));
});
test('약정 없는 비자사 지역사는 65% 가정 — 자사 지분 최대보다 우선 (2026-12-11)', () => {
  ev(`state.bid=Object.assign(defaultBidObj(),{적격기준:'조달청',공종:'전기',추정가격:2000000000,기초금액:2200000000,업계평균부채비율:100,업계평균유동비율:100,최소지분율:10,구성업체수:2,지역선택:'충남'});`);
  ev(`state.db=${JSON.stringify([co({업체명:'자사큰',is자사:true,시평액:5000000000,지역:'대전'}), co({업체명:'지역사',지역:'충남',시평액:5000000000}), co({업체명:'타지역',지역:'경기',시평액:5000000000})])};`);
  ev(`if(typeof updateRegionState==='function'){try{updateRegionState();}catch(e){}}`);
  const regs = ev(`JSON.stringify(getRegionList())`);
  ev(`state.settings.jasaOpt={order:['share','sinindo','credit'],tol:0,step:5,defaultOn:false};`);
  if (JSON.parse(regs).indexOf('충남') < 0) { ev(`window.__regsBak=getRegionList;getRegionList=function(){return ['충남'];};`); }
  ev(`state.combos=[{slots:[Object.assign(emptySlot(),{grp:'실적',업체명:'자사큰',지분율:70}),Object.assign(emptySlot(),{grp:'지역',업체명:'지역사',지분율:30})]}];`);
  let o = JSON.parse(ev(`JSON.stringify(jasaOptimizeAll()[0].combo.slots.map(function(s){return s.업체명+':'+s.지분율;}))`));
  assert.deepEqual(o, ['자사큰:35', '지역사:65']);
  // 지역 불일치 업체는 가정 없음 → 자사 최대
  ev(`state.combos=[{slots:[Object.assign(emptySlot(),{grp:'실적',업체명:'자사큰',지분율:70}),Object.assign(emptySlot(),{grp:'실적',업체명:'타지역',지분율:30})]}];`);
  o = JSON.parse(ev(`JSON.stringify(jasaOptimizeAll()[0].combo.slots.map(function(s){return s.업체명+':'+s.지분율;}))`));
  assert.equal(o[1], '타지역:10');
  ev(`if(window.__regsBak){getRegionList=window.__regsBak;delete window.__regsBak;}`);
});
