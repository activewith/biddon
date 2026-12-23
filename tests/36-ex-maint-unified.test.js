// 2026-12-23: 도로공사 「유지보수 통합공종 단가계약 적격심사 세부기준」 — 신인도 항목 없음
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./helpers/load-app');
const { window: w } = loadApp();
const ev = (s) => w.eval(s);
const TXT = `입찰공고 제202612445호
종목	전기
지역제한	전국/인천/경기[지역의무비율 : 30%]
투찰률 88.745%
구성원수 : 대표사 포함 3개사 이내
구성원별 계약참여 최소지분율은 10% 이상
공 사 명 2027~2028년 군포지사 전기시설물 연간 유지보수공사
기초금액 3,170,240,188원 추정가격 2,882,036,535원
① 본 건에 대한 적격심사는 우리 공사 「유지보수 통합공종 단가계약 적격심사 세부기준(2026.1.30.시행)」[별표1]을 적용
한국도로공사 수도권본부장`;
const co = (o) => Object.assign({ 지역: '경기', 공사업종: '전기', 공사업등록일: '2010-01-01', 부채비율: 40, 유동비율: 250, 시평액: 9e9, 실적5: 9e9, 일자리가점: 0 }, o);
const setup = (bid) => ev(`state.db=${JSON.stringify([
  co({ 업체명: '갑', 지역: '충북', is자사: true, 일자리가점: 3, 안전보건시스템: 'K(291231)' }),
  co({ 업체명: '을', 부채비율: 70 }), // 부채 B등급 → 경영 14.2
])};state.combos=[];state.bid=Object.assign(defaultBidObj(),{적격기준:'도로공사',공종:'전기',추정가격:2882036535,기초금액:3170240188,업계평균부채비율:100,업계평균유동비율:100},${JSON.stringify(bid)});`);
const judge = (extra) => ev(`(function(){var r=calcSlot({slots:[Object.assign({grp:'실적',업체명:'갑',지분율:70},${JSON.stringify(extra || {})}),{grp:'지역',업체명:'을',지분율:30}]},calcBid());return JSON.parse(JSON.stringify({ok:r.적격,sin:r.신인도환산,why:r.적격사유}));})()`);

test('공고문에서 추출, 일반 도로공사 공고는 미추출', () => {
  const r = ev(`extractBidFields(${JSON.stringify(TXT)})`);
  assert.equal(r.적격기준, '도로공사'); assert.equal(r.유지보수통합, '해당');
  assert.equal(ev(`extractBidFields(${JSON.stringify(TXT.replace('유지보수 통합공종 단가계약', '공사'))})`).유지보수통합, undefined);
});
test('해당이면 신인도 0 → 경영 감점 조합 미달, 해제하면 기존대로 적격', () => {
  setup({ 유지보수통합: false });
  let r = judge(); assert.equal(r.ok, true); assert.ok(r.sin > 0);
  setup({ 유지보수통합: true });
  r = judge(); assert.equal(r.ok, false); assert.equal(r.sin, 0); assert.match(r.why, /신인도 감점 초과/);
});
test('수기 신인도를 넣어도 0', () => {
  setup({ 유지보수통합: true });
  assert.equal(judge({ 신인도: 3, 신인도Override: true }).sin, 0);
});
test('50억 이상도 0, 다른 적격기준에는 영향 없음', () => {
  setup({ 유지보수통합: true, 추정가격: 6e9, 기초금액: 6.6e9 });
  assert.equal(judge().sin, 0);
  setup({ 유지보수통합: true, 적격기준: '수자원공사' });
  assert.ok(judge().sin > 0);
});
test('한줄요약은 2번째 줄 { }에만 표시', () => {
  setup({ 유지보수통합: true });
  const [a, b] = ev('getOneLineSummary(state.bid,calcBid(),true)').split('\n');
  assert.doesNotMatch(a, /유지보수통합/); assert.equal(b, '{유지보수통합(신인도0)}');
  setup({ 유지보수통합: true, 적격기준: '조달청' });
  assert.doesNotMatch(ev('getOneLineSummary(state.bid,calcBid(),true)'), /유지보수통합/);
});
test('분석결과 모달: 개별항목 행 표시 → 반영, 다음 공고 반영 시 해제', () => {
  setup({});
  const apply = (t) => { ev(`showPdfResultModal(extractBidFields(${JSON.stringify(t)}),'')`);
    const cb = w.document.querySelector('#m-pdf-individual-tbody [data-pdf-key="유지보수통합"]');
    const shown = !!cb, on = !!(cb && cb.checked);
    w.document.querySelector('#m-apply-pdf').click();
    return { shown, on, v: ev('state.bid.유지보수통합') }; };
  assert.deepEqual(apply(TXT), { shown: true, on: true, v: true });
  const r = apply(TXT.replace('유지보수 통합공종 단가계약', '공사').replace('202612445', '202612999'));
  assert.deepEqual(r, { shown: true, on: false, v: false });
});
