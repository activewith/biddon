// 2026-12-02: 한전 충장S/S GIS 교체공사(E012608456) 공고문 — 개별항목 추출
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { loadApp } = require('./helpers/load-app');

const { window: w } = loadApp();
const ex = (s) => { w.__s = s; return w.eval('extractBidFields(__s)'); };
const T = fs.readFileSync(path.join(__dirname, 'fixtures/kepco-chungjang-gis-2026-12.txt'), 'utf8');

test('주공정예정기간: 괄호 설명(숫자 포함) 뒤 기간, 2개 기간 모두, 중복 제거', () => {
  assert.strictEqual(ex(T).주공정예정기간,
    '(23kV GIS 교체) 2027. 1. 11 ~ 2027. 8. 14 / (154kV GIS 교체) 2027. 9. 1 ~ 2028. 5. 31');
});
test('주공정예정기간: 기존 형식 유지', () => {
  assert.strictEqual(ex('한국전력공사 주 공정기간 : 2026. 11. 09. ~ 2026. 12. 24. / 2027. 03. 08. ~ 2027. 06. 25.').주공정예정기간,
    '2026. 11. 9 ~ 2026. 12. 24 / 2027. 3. 8 ~ 2027. 6. 25');
});
test('변전전문자격: 로마숫자 Ⅱ급 → 개폐기 2급, 아라비아 숫자 유지', () => {
  assert.strictEqual(ex(T).한전전문자격, '개폐기 2급');
  assert.strictEqual(ex('한국전력공사 변압기 1급, 개폐기 2급').한전전문자격, '변압기 1급, 개폐기 2급');
});
test('변전기자재: 공사명 GIS 교체 → 해당 / 변전전기원 문구 있으면 추정 안 함', () => {
  assert.strictEqual(ex(T).한전기자재, '해당');
  const r = ex('한국전력공사\n1. 공 사 명 : OO S/S GIS 교체공사\n변전전기원 양성 또는 보유실적');
  assert.strictEqual(r.한전기자재, undefined);
  assert.strictEqual(r.한전변전, '해당');
});
