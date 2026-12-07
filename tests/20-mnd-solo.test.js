// 2026-12-07: 국방부(국군재정관리단) 별지4 자사 단독 판정 — 3억~50억, 가격 65 고정, 수행능력 30 만점 필요
const test = require('node:test');
const assert = require('node:assert');
const { loadApp } = require('./helpers/load-app');
const { window: w } = loadApp();
const ev = (s) => w.eval(s);
const plain = (o) => JSON.parse(JSON.stringify(o));
ev(`state.bid=Object.assign(defaultBidObj(),{적격기준:'국방부',공종:'전기',추정가격:2000000000,기초금액:2200000000,업계평균부채비율:100,업계평균유동비율:100});`);
const co = (o) => Object.assign({업체명:'갑',is자사:true,공사업등록일:'2010-01-01',부채비율:40,유동비율:200,실적5:2200000000,일자리가점:0}, o);
const score = (o) => plain(w.mndSoloScore(co(o), w.calcBid()));

test('레지스트리·구간', () => {
  assert.strictEqual(ev(`resolveEligibilityModule('국방부')===적격기준_국방부`), true);
  assert.strictEqual(ev(`mndSoloTier(2e9).key`), 'A');
  assert.strictEqual(ev(`mndSoloTier(5e8).perfFull`), 0.5);
  assert.strictEqual(ev(`mndSoloTier(2.9e8).supported`), false);
  assert.strictEqual(ev(`mndSoloTier(5e9).supported`), false);
});
test('실적 1배·재무 A·A·3년 → 30점 통과, 총점 95', () => {
  const r = score({});
  assert.strictEqual(r.시공, 15); assert.strictEqual(r.경영, 15); assert.strictEqual(r.total, 95); assert.strictEqual(r.ok, true);
});
test('A공사 부채 경계: 50% 미만 A, 50%는 B(6.3)', () => {
  assert.strictEqual(score({부채비율:50}).fin.부채.s, 6.3);
  assert.strictEqual(score({부채비율:49.9}).fin.부채.s, 7);
});
test('부족분은 신인도로 보완, 신인도 한도 +2', () => {
  const r = score({부채비율:50, 일자리가점:3});  // 15 + 14.3 + 2 = 31.3
  assert.strictEqual(r.신인도, 2); assert.strictEqual(r.ok, true);
  const r2 = score({부채비율:110, 유동비율:110}); // 부채 D 4.9 + 유동 C 5.6 + 1 = 11.5 → 26.5
  assert.strictEqual(r2.ok, false); assert.strictEqual(r2.perfImpossible, true);
});
test('필요실적 계산 — 실적 부족', () => {
  const r = score({실적5:1100000000, 일자리가점:0}); // 7.5 + 15 → 7.5점 부족, 필요 = 기초×1
  assert.strictEqual(r.시공, 7.5); assert.strictEqual(r.needPerf, 2200000000);
});
test('B공사(3억~10억): 실적계수 기초×1/2 만점', () => {
  ev(`state.bid.추정가격=500000000;state.bid.기초금액=550000000;`);
  const r = score({실적5:275000000, 부채비율:120, 유동비율:95}); // B공사 부채 B(6.3) 유동 B(6.3)
  assert.strictEqual(r.시공, 15); assert.strictEqual(r.경영, 13.6);
  ev(`state.bid.추정가격=2000000000;state.bid.기초금액=2200000000;`);
});
test('신용평가 ×15/35 (등급제한 이외 열) — 재무보다 유리하면 채택', () => {
  assert.strictEqual(ev(`mndCreditScore({신용평가:'BB0'}).score`), 15);
  assert.strictEqual(ev(`mndCreditScore({신용평가:'BB-'}).score`), 14.6);
  assert.strictEqual(ev(`mndCreditScore({신용평가:'B0'}).score`), 14.3);
  assert.strictEqual(ev(`mndCreditScore({신용평가:'CCC'}).score`), 12.9);
  const r = score({부채비율:110, 유동비율:110, 신용평가:'BBB0'});
  assert.strictEqual(r.경영방식, '신용 BBB0'); assert.strictEqual(r.ok, true);
});
test('조합 판정은 미적용 문구', () => {
  assert.match(ev(`적격기준_국방부.judge().적격사유`), /공동도급 없음/);
});
test('공고문분석: 국군재정관리단 → 국방부, 조달청 낙찰방법이면 조달청', () => {
  assert.strictEqual(ev(`extractBidFields('공고기관 국군재정관리단\\n추정가격 500,000,000원').적격기준`), '국방부');
  assert.strictEqual(ev(`extractBidFields('수요기관 국방부 육군 제0000부대\\n낙찰방법 : 조달청 시설공사 적격심사세부기준').적격기준`), '조달청');
});
test('렌더: 국방부일 때만 패널 표시', () => {
  ev(`state.db=[${JSON.stringify(co({}))}];renderMndSolo(calcBid());`);
  const el = w.document.getElementById('mnd-solo');
  assert.notStrictEqual(el.style.display, 'none'); assert.match(el.innerHTML, /통과/);
  ev(`state.bid.적격기준='조달청';renderMndSolo(calcBid());`);
  assert.strictEqual(el.style.display, 'none');
});
test('creditGradeScore: BB0 이상은 0 표기 포함 35점 (BBB0·A0·AA0)', () => {
  for (const g of ['BBB0','A0','AA0','BB0','BB+','A+','BBB-']) assert.strictEqual(ev(`creditGradeScore('${g}')`), 35, g);
  assert.strictEqual(ev(`creditGradeScore('BB-')`), 34.5);
  assert.strictEqual(ev(`creditGradeScore('B0')`), 34);
  assert.strictEqual(ev(`creditGradeScore('CCC')`), 30);
});
test('공고문분석 모달: 국방부는 지역의무지분·최소지분율·구성업체수 없이 반영 버튼 활성', () => {
  ev(`showPdfResultModal({공사명:'병원 전기공사',공종:'전기',지역선택:['전국'],추정가격:4505605454,기초금액:4858986270,적격기준:'국방부',투찰률:88.745,A값:295759672})`);
  const d = w.document;
  for (const k of ['지역의무지분','최소지분율','구성업체수']) assert.strictEqual(d.querySelector(`[data-pdf-key="${k}"]`), null, k);
  assert.strictEqual(d.getElementById('m-apply-pdf').disabled, false);
  ev(`showPdfResultModal({공사명:'x',공종:'전기',지역선택:['대전'],추정가격:2e9,기초금액:2.2e9,적격기준:'조달청',투찰률:88.745,A값:1})`);
  assert.notStrictEqual(d.querySelector('[data-pdf-key="최소지분율"]'), null);
  assert.strictEqual(d.getElementById('m-apply-pdf').disabled, true);
});
