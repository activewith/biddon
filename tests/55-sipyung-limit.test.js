// 2026-12-31: 시평제한 — LH 단독은 시평 미달을 점수로 보완 불가, 놓친 문구 보완 추출, 금액 미검출 시 확인 표시
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadApp, plain } = require('./helpers/load-app');
const { window: w } = loadApp();
const ev = (s) => w.eval(s);
const E3 = 7763232000;
const judge = (org, slots) => {
  w.__o = org; w.__c = { slots: slots.map(([grp, n, p, si]) => ({ grp, 업체명: n, 지분율: p, 시평액: si, 실적: 1e11, '5년실적': 1e11, 신인도: 0, 감점: 0 })) };
  ev(`state.db=[];state.bid=Object.assign(defaultBidObj(),{적격기준:__o,공종:'전기',추정가격:${E3},기초금액:7926974000,시평제한:${E3},지역선택:['경기'],지역의무지분:30,최소지분율:10,투찰률:87.495})`);
  return plain(ev('(function(){var r=calcSlot(__c,comboCalcFor(__c,calcBid()));return{ok:r.적격,why:r.적격사유,mode:!!r.LH점수모드}})()'));
};
test('LH 단독: 시평 < 제한이면 점수와 무관하게 부적격, 이상이면 적격', () => {
  const r = judge('LH', [['지역', '갑', 100, 7653520000]]);
  assert.equal(r.ok, false); assert.match(r.why, /^시평 부족 \(단독/); assert.equal(r.mode, false);
  assert.equal(judge('LH', [['지역', '갑', 100, E3]]).ok, true);
  assert.equal(judge('LH', [['지역', '갑', 100, E3 * 1.1]]).why, '적격');
});
test('LH 협정 조합은 종전대로(시평 가중 미달 → 점수 판정), 조달청 단독은 시평 부족', () => {
  const r = judge('LH', [['지역', '갑', 50, E3 * 0.9], ['필요', '을', 50, E3 * 0.9]]);
  assert.equal(r.ok, true); assert.equal(r.mode, true);
  assert.equal(judge('조달청', [['지역', '갑', 100, E3 * 0.95]]).ok, false);
});
const ex = (s, org = '조달청') => { w.__t = `${org}\n종목 전기\n추정가격 : 2,000,000,000원\n${s}`; ev('state.bid=defaultBidObj()'); return plain(ev('extractBidFields(__t)')); };
test('추출: 새 문구', () => {
  for (const [s, v] of [
    ['시공능력평가액 : 2,500,000,000원 이상', 25e8], ['시공능력평가액이 금2,500,000,000원 이상인 업체', 25e8],
    ['시공능력평가액이 2,500,000,000원(금이십오억원) 이상인 자', 25e8], ['시공능력평가액(전기공사업)이 2,500,000,000원 이상인 업체', 25e8],
    ['시공능력평가액이 25억원 이상인 업체', 25e8], ['시공능력평가액이 25억 5천만원 이상인 업체', 255e7], ['시공능력평가액이 25.5억원 이상인 업체', 255e7],
    ['시공능력평가액이 아래 금액 이상인 자\n공사명\t구분\t시공능력평가액(원)\t비고\n시험\t전기공사업\t2,500,000,000원\t1배', 25e8],
    ['시공능력평가액이 추정가격의 2배(4,000,000,000원) 이상인 업체', 4e9],
  ]) { const r = ex(s); assert.equal(r.시평제한, v, s); assert.ok(!r.시평확인필요, s); }
});
test('추출: 금액이 없으면 확인 필요, 제한이 아닌 문장은 표시하지 않음', () => {
  assert.ok(ex('시공능력평가액이 별첨에서 정한 금액 이상인 업체').시평확인필요);
  for (const s of ['시공비율은 시공능력평가액을 초과할 수 없으며 10% 이상이어야 한다', '시공능력평가액에 해당하는 지분율 10% 이상인 자', '최근 5년간 실적이 25억원 이상인 자']) {
    const r = ex(s); assert.ok(r.시평제한 == null && !r.시평확인필요, s);
  }
});
test('화면: 확인 필요 표시는 있을 때만, 항목 목록에는 나오지 않음', () => {
  w.__f = ex('시공능력평가액이 별첨에서 정한 금액 이상인 업체'); ev("showPdfResultModal(__f,'')");
  assert.ok(w.document.getElementById('m-pdf-sipyung-warn')); assert.equal(w.document.querySelector('[data-pdf-key="시평확인필요"]'), null);
  w.document.getElementById('m-cancel').click();
  w.__f = ex('시공능력평가액이 25억원 이상인 업체'); ev("showPdfResultModal(__f,'')");
  assert.equal(w.document.getElementById('m-pdf-sipyung-warn'), null); w.document.getElementById('m-cancel').click();
});
