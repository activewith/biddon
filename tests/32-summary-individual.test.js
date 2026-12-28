// 2026-12-21: 공고문분석 개별항목이 한줄요약에 표시되는지
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./helpers/load-app');
const { window: w } = loadApp();
const sum = (bid) => w.eval(`Object.assign(state.bid,{적격기준:'',한전변전가점:false,한전케이블:false,한전기자재:false,한전전문자격:null,한전사정가격:null,주공정예정기간:null,분담시평:null,lh순공사원가:null,lh지분율기준:null,기술자요구:null},${JSON.stringify(bid)});getOneLineSummary(state.bid,calcBid(),true)`);

test('한전: 변전전기원·케이블·전문자격·주공정', () => {
  const s = sum({ 적격기준: '한전', 한전변전가점: true, 한전케이블: true, 한전전문자격: { 변압기: 1 }, 주공정예정기간: '2026. 10. 19 ~ 2026. 12. 13' });
  assert.match(s, /\n\{변전전기원\/전력케이블\(Plug-in\)\/변압기 1급\/주공정10\/19~12\/13\}$/);
});
test('한전 전용 항목은 다른 기준에 표시하지 않음', () => {
  assert.doesNotMatch(sum({ 적격기준: '조달청', 한전변전가점: true, 한전기자재: true }), /변전/);
});
test('LH 순공사원가 미표시, 분담시평, 철도 기술자 요구', () => {
  assert.doesNotMatch(sum({ 적격기준: 'LH', lh순공사원가: 1230000000 }), /순공사원가/); // 2026-12-28: LH 점수계산에만 표시
  assert.match(sum({ 적격기준: '조달청', 분담시평: 500000000 }), /분담시평5\.0억/);
  const [r1, r2] = sum({ 적격기준: "철도공단", 추정가격: 3000000000, 기술자요구: "전기, 초급, 3년" }).split("\n");
  assert.doesNotMatch(r1, /기술/);
  assert.match(r2, /^\{기술[0-9.]+점\(전기\/초급\/3년\)\}$/);
});
test('자유입력의 태그 문자는 제거', () => {
  assert.doesNotMatch(sum({ 적격기준: '한전', 주공정예정기간: '<img src=x>' }), /<img/);
});
test('개별항목이 없으면 1줄, 1번째 줄 항목은 2번째 줄에 반복하지 않음', () => {
  assert.doesNotMatch(sum({ 적격기준: '조달청' }), /\n/);
  const s = sum({ 적격기준: 'LH', lh지분율기준: 3000000000, 분담시평: 500000000 });
  const [a, b] = s.split('\n');
  assert.match(a, /지분기준30\.0억/);
  assert.equal(b, '{분담시평5.0억}');
});
