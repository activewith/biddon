// 2026-12-17: 점수 표시는 반올림 대신 소수 2째자리 미만 버림(보수적 표시).
// 95점 문턱 판정(PASS95)도 같은 기준 — 94.995~94.999는 94.99점·미달, 부동소수점 오차(94.9999999999)는 95점·통과.
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./helpers/load-app');
const ev = (code) => loadApp().window.eval(code);

test('FIX2: 버림 — 94.997은 95.00이 아니라 94.99', () => {
  assert.equal(ev('FIX2(94.997)'), '94.99');
  assert.equal(ev('FIX2(94.995)'), '94.99');
  assert.equal(ev('FIX2(95)'), '95.00');
  assert.equal(ev('FIX2(95.009)'), '95.00');
});

test('FIX2: 부동소수점 오차 보정 — 0.1+0.2 계열·95 근사값', () => {
  assert.equal(ev('FIX2(94.99999999999999)'), '95.00');
  assert.equal(ev('FIX2(0.1+0.2)'), '0.30');
  assert.equal(ev('FIX2(1.005)'), '1.00');
});

test('FIX2: 음수는 더 작은 쪽으로(보수적), -0 표시 없음', () => {
  assert.equal(ev('FIX2(-0.003)'), '-0.01');
  assert.equal(ev('FIX2(-0)'), '0.00');
});

test('FIX3: 3자리 버림 — 1.9996은 2.000이 아니라 1.999', () => {
  assert.equal(ev('FIX3(1.9996)'), '1.999');
  assert.equal(ev('FIX3(2)'), '2.000');
});

test('PASS95: 표시값과 판정 일치', () => {
  assert.equal(ev('PASS95(94.997)'), false);
  assert.equal(ev('PASS95(95)'), true);
  assert.equal(ev('PASS95(94.99999999999999)'), true);
});
