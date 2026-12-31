// 2026-12-31: 전기넷 화면 붙여넣기 — 요약표 기초금액 우선(0원=미정), '계열사간 공동계약 불허' 오판 방지
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadApp, plain } = require('./helpers/load-app');
const { window: w } = loadApp();
const ex = (t) => plain(w.extractBidFields(t));
const BODY = '\n1\n입찰에 부치는 사항\n공사명\n\n삼척 도계 공공임대주택 건립사업 전기공사\n\n기초금액\n\n금\n\n3,826,991,000\n\n원\n\n추정가격\n\n금\n\n3,776,989,269\n\n원\n1.2. 지역의무공동도급(강원특별자치도) 대상 공사입니다.\n공동계약에 관한 사항\n1.1. 공동도급(공동이행방식)으로 입찰 참가가 가능합니다.\n1.1.2. 공동수급체의 구성원은 대표자를 포함해 2개 업체 이내로 하여야 합니다.\n1.1.3. 공동수급체의 구성원별 최소 출자비율은 5% 이상으로 해야 합니다.\n';
const page = (base) => `공고번호\tR26BK01930834-000복사 투찰하기 메모하기\t발주기관/수요기관\t강원개발공사
종목\t전기\t담당자(전화번호)\t최**(-)
지역제한\t전국/강원[지역의무비율 : 49%]\t계약방법\t일반경쟁
기초금액\t${base}원\t예가범위\t+3% ~ -3%
추정가격\t3,776,989,269원\t도급자관급액\t507,449,000원
투찰률\t88.745%\t관급자관급액\t922,035,000원
A값 \t0원\t예정(추정)금액\t4,334,440,350원
낙찰방법\t지방자치단체 입찰시 낙찰자 결정기준 - 추정가격이 50억원 미만 30억원 이상인 입찰공사` + BODY;

test('요약표 0원이면 본문 기초금액을 쓰지 않음(미정)', () => {
  const r = ex(page('0')); assert.equal(r.기초금액, null); assert.equal(r.추정가격, 3776989269);
});
test('요약표에 금액이 있으면 본문과 달라도 요약표 값', () => assert.equal(ex(page('3,900,000,000')).기초금액, 3900000000));
test('요약표가 없는 공고문 원문(파일)은 본문 기초금액 그대로', () => assert.equal(ex(BODY).기초금액, 3826991000));
test("'계열사간 공동계약은 불허'는 공동도급 불가가 아님", () => {
  for (const s of ['계열사간 공동계약은 불허합니다.', '계열회사 간의 공동계약은 불허합니다.']) {
    const r = ex(page('0') + s); assert.ok(!r.공동도급불가, s); assert.equal(r.지역의무지분, 49);
  }
  assert.ok(ex(page('0') + '4. 공동계약: 불허').공동도급불가);
});
test('실제 순서: 예상값이 저장된 공고를 다시 붙여넣어 반영하면 기초금액이 비워지고 협정 항목은 들어감', () => {
  w.eval('state.bid=defaultBidObj()');
  const apply = (t) => {
    w.__t = t; w.eval('showPdfResultModal(extractBidFields(__t),"")');
    const row = [...w.document.querySelectorAll('.modal tr')].find((x) => /기초금액/.test(x.textContent)).textContent;
    const btn = w.document.getElementById('m-apply-pdf'); assert.equal(btn.disabled, false); btn.click(); return row;
  };
  const tail = '계열사간 공동계약은 불허합니다.';
  assert.match(apply(page('3,826,991,000') + tail), /3,826,991,000/);
  assert.equal(w.eval('state.bid.기초금액'), 3826991000);
  assert.match(apply(page('0') + tail), /미정/);
  assert.equal(w.eval('state.bid.기초금액'), null);
  assert.equal(w.eval('state.bid.공고번호'), 'R26BK01930834-000');
  assert.equal(w.eval('state.bid.지역의무지분'), 49); assert.equal(w.eval('state.bid.최소지분율'), 5); assert.equal(w.eval('state.bid.구성업체수'), 2);
  assert.match(apply(page('3,900,000,000') + tail), /3,900,000,000/); // 발표 후 다시 붙여넣기
  assert.equal(w.eval('state.bid.기초금액'), 3900000000);
});
