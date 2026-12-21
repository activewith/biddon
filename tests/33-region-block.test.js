// [2026-12-21] 지역편집에 없는 지역제한 공고는 '입찰불가지역' 표시 + 반영 버튼 비활성화
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadApp, plain } = require('./helpers/load-app');

const w = loadApp().window;
const ex = (t) => plain(w.extractBidFields(t));
const $ = (q) => w.document.querySelector(q);
// 기본 목록에서 제주만 뺀 상태(현재 사용자 설정과 동일한 조건)
w.eval("state.settings.regionList=['서울','부산','대구','인천','전남광주','대전','울산','세종','경기','강원','충북','충남','전북','경북','경남','전남','광주']");

test('목록에 없는 지역제한은 불가, 목록에 있거나 전국이면 통과', () => {
  assert.deepEqual(ex('지역제한 제주특별자치도').입찰불가지역, ['제주']);
  assert.deepEqual(ex('본점 소재지가 제주도에 있는 업체').입찰불가지역, ['제주']);
  assert.deepEqual(ex('지역제한\n제주').입찰불가지역, ['제주']);
  assert.equal(ex('지역제한 대전광역시').입찰불가지역, undefined);
  assert.equal(ex('지역제한 제주/서울').입찰불가지역, undefined);
  assert.equal(ex('지역제한 전국').입찰불가지역, undefined);
});

test('지역제한이 아닌 지역명(발주처 주소·공사지역)으로는 막지 않음', () => {
  assert.equal(ex('발주처 주소 : 제주시 문연로 6').입찰불가지역, undefined);
  assert.equal(ex('공사지역 : 제주').입찰불가지역, undefined);
  assert.equal(ex('지역제한 : 해당없음\n현장 제주').입찰불가지역, undefined);
});

test('병합 지역이 목록에 있으면 구성 지역은 통과', () => {
  w.eval("var _bk=state.settings.regionList;state.settings.regionList=['전남광주']");
  assert.equal(ex('지역제한 광주광역시').입찰불가지역, undefined);
  w.eval('state.settings.regionList=_bk');
});

test('모달: 팝업·경고 표시, 반영 비활성화, 목록 지역을 직접 고르면 해제', () => {
  w.showPdfResultModal(w.extractBidFields('지역제한 제주\n종목 전기공사업'), '');
  assert.ok($('#m-region-pop'));
  assert.equal($('#m-apply-pdf').disabled, true);
  assert.match($('#m-apply-pdf').textContent, /입찰불가지역/);
  assert.equal($('[data-pdf-key="입찰불가지역"]'), null);
  $('#m-region-pop-ok').click();
  assert.equal($('#m-region-pop'), null);
  $('#m-edit-toggle').click();
  assert.equal($('#m-apply-pdf').disabled, true);
  const sel = $('[data-pdf-region-idx="1"]');
  sel.value = '서울';
  sel.dispatchEvent(new w.Event('change'));
  assert.doesNotMatch($('#m-apply-pdf').textContent, /입찰불가지역/);
  $('#m-cancel').click();
});
