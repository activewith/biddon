// 2026-12-28: 순공사원가는 LH 점수계산 창에만 표시(분석창 개별항목·한줄요약 제외), 값은 자동 반영
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { loadApp } = require('./helpers/load-app');
const { window: w } = loadApp();
const ev = (s) => w.eval(s);
const $ = (s) => w.document.querySelector(s);
const 기준들 = ['조달청', '인천공항', '철도공단', '지자체', 'LH', '도로공사', '수자원공사', '한전', '국방부'];

test('LH 공고: 분석창에 행이 없고, 반영하면 값이 들어가 점수계산 창에 표시·하한가 적용', () => {
  const txt = fs.readFileSync(path.join(__dirname, 'fixtures/lh-hanam-songjeon-2026-12.txt'), 'utf8');
  w.__txt = txt; w.confirm = () => true;
  ev(`state.settings.biddaiCompose=false;state.db=[];state.bid=defaultBidObj();state.combos=[emptyCombo()];window.__f=extractBidFields(__txt);showPdfResultModal(__f,'');`);
  assert.equal(ev('__f.lh순공사원가'), 4249439844);
  assert.equal($('[data-pdf-key="lh순공사원가"]'), null);
  assert.doesNotMatch($('.modal').textContent, /순공사원가/);
  $('#m-edit-toggle').click();
  assert.equal($('[data-pdf-key="lh순공사원가"]'), null);
  $('#m-edit-toggle').click();
  // 필수 항목이 미검출이어도 반영 규칙은 같다
  ev(`applyFoundToBid(state.bid,__f,Object.keys(__f).filter(function(k){return k!=='lh순공사원가';}),{});`);
  assert.equal(ev('state.bid.lh순공사원가'), 4249439844);
  assert.doesNotMatch(ev('getOneLineSummary(state.bid,calcBid(),true)'), /순공사원가/);
  ev(`state.combos[0].slots[0]=Object.assign(emptySlot(),{업체명:'갑',지분율:100,실적5:9e10,시평액:9e10});showLHComboPop(0);`);
  assert.match($('#lh-pop-overlay').textContent, /순공사원가 4,249,439,844/);
  assert.match($('#lh-pop-overlay').textContent, /하한 [\d,]+/);
});

test('반영 버튼 경로: 체크 행이 없어도 값이 반영됨', () => {
  ev(`state.bid=defaultBidObj();state.combos=[emptyCombo()];showPdfResultModal({공사명:'LH 시험',공고번호:'2600001-00',공종:'전기',지역선택:['경기'],추정가격:7763232000,적격기준:'LH',투찰률:87.495,지역의무지분:30,최소지분율:10,구성업체수:5,lh순공사원가:7123896419},'');`);
  $('#m-apply-pdf').click();
  assert.equal(ev('state.bid.lh순공사원가'), 7123896419);
  assert.equal($('#in-lh순공사원가').value, '7,123,896,419');
});

test('모든 적격기준: 순공사원가를 바꿔도 적격판정 계산값은 같음', () => {
  for (const g of 기준들) for (const p of [5e7, 2e8, 6e8, 2e9, 4e9, 7.7e9, 1.2e10]) {
    const f = (v) => ev(`(function(){state.bid=Object.assign(defaultBidObj(),{적격기준:'${g}',공종:'전기',추정가격:${p},기초금액:${p * 1.1},A값:${p * 0.05},지역선택:['경기'],lh순공사원가:${v}});state.combos=[{slots:[{grp:'실적',업체명:'갑',지분율:70,실적5:9e9,시평액:9e9},{grp:'지역',업체명:'을',지분율:30,실적5:3e9,시평액:3e9}]}];var c=calcBid();return JSON.stringify([c,calcSlot(state.combos[0],c)]);})()`);
    assert.equal(f('null'), f(p * 1.09), g + ' ' + p);
  }
});
