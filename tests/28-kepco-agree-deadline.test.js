// 2026-12-16: 한전 공고는 '협정마감일' 문구가 없음 → 협정마감일=등록마감일(신청 마감일시)로 간주
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { loadApp } = require('./helpers/load-app');

const { window: w } = loadApp();
const ex = (s) => { w.__s = s; return w.eval('extractBidFields(__s)'); };
const T = fs.readFileSync(path.join(__dirname, 'fixtures/kepco-chungjang-gis-2026-12.txt'), 'utf8');

test('한전 공고: 신청 마감일시 → 협정마감일_YMD', () => {
  const r = ex(T);
  assert.strictEqual(r.적격기준, '한전');
  assert.strictEqual(r.등록마감일, '12/17');
  assert.strictEqual(r.협정마감일_YMD, '2026-12-17');
});
test('협정마감일 없는 공고(국방부 등): 등록마감일 라벨 → 협정마감일_YMD', () => {
  const r = ex('국군재정관리단\n입찰일정\n등록마감일\n2026/12/20 18:00\n투찰마감일\n2026/12/21 10:00');
  assert.strictEqual(r.협정마감일_YMD, '2026-12-20');
});
test('협정마감일 있으면 협정마감일 우선', () => {
  const r = ex('입찰일정\n등록마감일\n2026/12/20 18:00\n협정마감일\n2026/12/19 18:00');
  assert.strictEqual(r.협정마감일_YMD, '2026-12-19');
});
test('"입찰참가자격 등록 마감" 본문 문구는 제외', () => {
  assert.ok(!ex('조달청\n입찰참가자격등록 마감일시 : 2026.12.20 18:00').협정마감일_YMD);
  assert.ok(!ex('입찰참가자격 등록 마감일 2026. 12. 20.').협정마감일_YMD);
  assert.ok(!ex('입찰참가 등록마감일: 2026-12-20').협정마감일_YMD);
});
test('마감일시만 있는 문구(입찰마감 등)는 협정마감일로 안 씀', () => {
  assert.ok(!ex('입찰 마감일시 : 2026. 12. 18. 14:00').협정마감일_YMD);
});
test('기존 저장된 한전 탭 보정: 마감일 MM/DD + 저장일시 연도', () => {
  w.eval(`window.__b1={적격기준:'한전',마감일:'12/17',협정마감일_YMD:'',공고명저장일시:'2026-12-10T01:00:00Z'};
          window.__b2={적격기준:'한전',마감일:'01/05',협정마감일_YMD:'',공고명저장일시:'2026-12-28T01:00:00Z'};
          window.__b3={적격기준:'조달청',마감일:'12/17',협정마감일_YMD:''};
          window.__b4={적격기준:'국방부',마감일:'12/20',협정마감일_YMD:'',공고명저장일시:'2026-12-15T01:00:00Z'};
          fillKepcoAgreeYMD(__b1);fillKepcoAgreeYMD(__b2);fillKepcoAgreeYMD(__b3);fillKepcoAgreeYMD(__b4);`);
  assert.strictEqual(w.__b1.협정마감일_YMD, '2026-12-17');
  assert.strictEqual(w.__b2.협정마감일_YMD, '2027-01-05');
  assert.strictEqual(w.__b3.협정마감일_YMD, '');
  assert.strictEqual(w.__b4.협정마감일_YMD, '2026-12-20');
});
test('국방부 실공고(26-A-00부대 전기공사 1772): 등록마감일 2026/12/15 → 협정마감일', () => {
  const M = fs.readFileSync(path.join(__dirname, 'fixtures/mnd-1772-2026-12.txt'), 'utf8');
  const r = ex(M);
  assert.strictEqual(r.적격기준, '국방부');
  assert.strictEqual(r.협정마감일_YMD, '2026-12-15');
});
