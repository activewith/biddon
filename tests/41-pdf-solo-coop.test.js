// 2026-12-23: 공고문분석 — 자사 단독 통과·공동도급 불가 공고는 협정 항목(지역의무지분·최소지분율·구성업체수)을 빼고 반영
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./helpers/load-app');
const { window: w } = loadApp();
const ev = (s) => w.eval(s);
const $ = (s) => w.document.querySelector(s);
const K = ['지역의무지분', '최소지분율', '구성업체수'];
const co = (o) => Object.assign({ 업체명: '갑', is자사: true, 지역: '충북', 공사업종: '전기', 공사업등록일: '2010-01-01', 부채비율: 40, 유동비율: 200, 시평액: 5e9, 실적5: 3e9, 일자리가점: 0 }, o);
// 실제 사례: 충북대학교 전기공사 (추정 258,970,000 / 기초 284,867,000)
const F = { 공사명: '충북대 전기공사', 공고번호: 'R26BK01914953-000', 공종: '전기', 지역선택: ['충북'], 추정가격: 258970000, 기초금액: 284867000, 적격기준: '조달청', 투찰률: 89.745, A값: 16604724 };
function open(found, db, bid, combos) {
  ev(`state.settings.companyAvg=Object.assign(state.settings.companyAvg||{},{전기_평균부채:100,전기_평균유동:100});state.settings.biddaiCompose=false;
      state.db=${JSON.stringify(db || [co({})])};state.bid=Object.assign(defaultBidObj(),${JSON.stringify(bid || {})});
      state.combos=${JSON.stringify(combos || [{ slots: [{ grp: '지역', 업체명: '' }, { grp: '실적', 업체명: '' }] }])};
      showPdfResultModal(${JSON.stringify(Object.assign({}, F, found || {}))},'');`);
}
const hidden = () => K.filter((k) => { const r = $(`[data-pdf-row="${k}"]`); return r && r.style.display === 'none'; });
const disabled = () => $('#m-apply-pdf').disabled;
const set = (sel, v) => { const e = $(sel); e.value = v; e.dispatchEvent(new w.Event('change')); };

test('자사 단독 통과 → 세 항목 제외, 바로 반영 가능, 이전 공고 값 해제', () => {
  open({}, null, { 지역의무지분: 30, 최소지분율: 10 });
  assert.deepEqual(hidden(), K); assert.equal(disabled(), false);
  assert.match($('#m-pdf-coop').textContent, /단독 적격 통과: 갑/);
  assert.equal(ev('state.bid.추정가격') || null, null); // 미리보기는 저장값을 바꾸지 않음
  $('#m-apply-pdf').click();
  assert.equal(ev('state.bid.추정가격'), 258970000);
  assert.equal(ev('state.bid.지역의무지분'), null); assert.equal(ev('state.bid.최소지분율'), null);
  assert.equal(ev('state.bid.단독진행'), true);
});
test('자사 단독 미달·타지역·자사 없음 → 기존처럼 입력 필요', () => {
  for (const db of [[co({ 실적5: 1e7 })], [co({ 지역: '대전' })], [co({ is자사: false })]]) {
    open({}, db); assert.deepEqual(hidden(), []); assert.equal(disabled(), true);
    assert.equal($('#m-pdf-coop').style.display, 'none');
  }
});
test('협정으로 진행 ↔ 단독으로 진행 전환, 입력값 반영', () => {
  open();
  $('#m-pdf-coop-toggle').click();
  assert.deepEqual(hidden(), []); assert.equal(disabled(), true);
  set('[data-pdf-manual="지역의무지분"]', '30'); set('[data-pdf-manual="최소지분율"]', '10'); set('[data-pdf-manual="구성업체수"]', '3');
  assert.equal(disabled(), false);
  $('#m-pdf-coop-toggle').click(); assert.deepEqual(hidden(), K);
  $('#m-pdf-coop-toggle').click(); assert.deepEqual(hidden(), []); assert.equal(disabled(), false);
  $('#m-apply-pdf').click();
  assert.equal(ev('state.bid.지역의무지분'), 30); assert.equal(ev('state.bid.구성업체수'), 3); assert.equal(ev('state.bid.단독진행'), false);
});
test('공고문에서 검출된 협정 항목은 빼지 않고 그대로 반영', () => {
  open({ 지역의무지분: 30 });
  assert.deepEqual(hidden(), ['최소지분율', '구성업체수']); assert.equal(disabled(), false);
  $('#m-apply-pdf').click(); assert.equal(ev('state.bid.지역의무지분'), 30);
  open({ 지역의무지분: 30, 최소지분율: 10, 구성업체수: 5 });
  assert.deepEqual(hidden(), []); assert.equal($('#m-pdf-coop-toggle'), null);
  $('#m-apply-pdf').click(); assert.equal(ev('state.bid.단독진행'), false);
});
test('지역 미검출이면 판정 보류, 지역을 고르면 다시 판정', () => {
  open({ 지역선택: undefined }, null, { 지역선택: ['충북'] }); // 이전 공고 지역이 남아 있어도 보류
  assert.deepEqual(hidden(), []);
  set('[data-pdf-region-idx="1"]', '충북'); assert.deepEqual(hidden(), K); assert.equal(disabled(), false);
  set('[data-pdf-region-idx="1"]', '대전'); assert.deepEqual(hidden(), []); assert.equal(disabled(), true);
});
test('같은 공고의 협정 조합이 이미 있으면 기본은 협정', () => {
  const joint = [{ slots: [{ grp: '지역', 업체명: 'A' }, { grp: '실적', 업체명: 'B' }] }];
  open({}, null, { 공고번호: F.공고번호, 지역의무지분: 30 }, joint); assert.deepEqual(hidden(), []);
  open({}, null, { 공고번호: '다른공고' }, joint); assert.deepEqual(hidden(), K);
});
test('공동도급 불가 공고: 자사 미달이어도 협정 항목 제외', () => {
  open({ 공동도급불가: '공동계약 불허' }, [co({ 실적5: 1e7 })]);
  assert.deepEqual(hidden(), K); assert.equal(disabled(), false);
  assert.match($('#m-pdf-coop').textContent, /공동도급 불가.*통과하는 자사 없음/);
});
test('추출: 공동도급 불가 문구만 인식, 일부 제한 문구는 제외', () => {
  const x = (t) => { w.__s = t; return ev('extractBidFields(__s)').공동도급불가 || ''; };
  for (const t of ['공동계약 : 불허', '공동도급은 허용하지 않습니다', '공동수급 불가', '공동계약 허용여부 : 불가', '공동도급계약에 관한 사항 : 해당사항 없음']) assert.ok(x(t), t);
  for (const t of ['공동계약 가능', '공동계약(분담이행방식)은 불허', '공동수급체 구성원은 중복 결성이 불가', '공동계약은 불가피한 경우', '공동이행방식만 허용']) assert.equal(x(t), '', t);
});
test('한전·국방부 분석창은 변경 없음', () => {
  for (const o of ['한전', '국방부']) { open({ 적격기준: o }); assert.equal($('#m-pdf-coop').style.display, 'none', o); assert.equal(disabled(), false, o); }
});
test('단독 반영 후 협정 조합을 넣으면 의무지분 미판정 경고, 값 입력 시 사라짐', () => {
  open(); $('#m-apply-pdf').click();
  assert.equal($('#solo-coop-warn'), null);
  ev(`state.combos=[{slots:[{grp:'지역',업체명:'갑',지분율:50},{grp:'실적',업체명:'을',지분율:50}]}];refreshCombos();`);
  assert.ok($('#solo-coop-warn'));
  ev(`state.bid.지역의무지분=30;refreshCombos();`); assert.equal($('#solo-coop-warn'), null);
});
test.after(() => w.close());
