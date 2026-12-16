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
test('한전 아닌 공고: 협정마감일 문구 없으면 협정마감일_YMD 비움(기존 동작 유지)', () => {
  const r = ex('조달청\n입찰참가자격등록 마감일시 : 2026.12.20 18:00');
  assert.strictEqual(r.등록마감일, '12/20');
  assert.ok(!r.협정마감일_YMD);
});
test('기존 저장된 한전 탭 보정: 마감일 MM/DD + 저장일시 연도', () => {
  w.eval(`window.__b1={적격기준:'한전',마감일:'12/17',협정마감일_YMD:'',공고명저장일시:'2026-12-10T01:00:00Z'};
          window.__b2={적격기준:'한전',마감일:'01/05',협정마감일_YMD:'',공고명저장일시:'2026-12-28T01:00:00Z'};
          window.__b3={적격기준:'조달청',마감일:'12/17',협정마감일_YMD:''};
          fillKepcoAgreeYMD(__b1);fillKepcoAgreeYMD(__b2);fillKepcoAgreeYMD(__b3);`);
  assert.strictEqual(w.__b1.협정마감일_YMD, '2026-12-17');
  assert.strictEqual(w.__b2.협정마감일_YMD, '2027-01-05');
  assert.strictEqual(w.__b3.협정마감일_YMD, '');
});
