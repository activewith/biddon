// 2026-12-04: 실적합/시평합 개별 체크 자동화(여유비율 기준)
const test = require('node:test');
const assert = require('node:assert');
const { loadApp } = require('./helpers/load-app');

function run(w, combo, cc, r, settings) {
  w.eval('state.settings=state.settings||{}');
  w.__s = settings || {};
  w.eval('delete state.settings.autoSumChk;delete state.settings.autoSumMarginPct;Object.assign(state.settings,window.__s)');
  w.__combo = combo; w.__cc = cc; w.__r = r;
  const ch = w.eval('applyAutoSumChecks(window.__combo, window.__cc, window.__r)');
  return { ch, combo: w.__combo };
}

test('스크린샷 사례: 실적 여유 1.8% → 실적합 자동체크, 시평제한 없음 → 시평합 해제', () => {
  const { window: w } = loadApp();
  const { ch, combo } = run(w, { 표시실적합: false, 표시시평합: true },
    { E6: 2322130909, E3: null }, { used: 2, 합산실적: 2365010030, 합산시평: 2145623710 });
  assert.strictEqual(ch, true);
  assert.strictEqual(combo.표시실적합, true);
  assert.strictEqual(combo.표시시평합, false);
});

test('여유비율 이상이면 해제, 기본 10%', () => {
  const { window: w } = loadApp();
  const { combo } = run(w, { 표시실적합: true, 표시시평합: false },
    { E6: 1e9, E3: 1e9 }, { used: 2, 합산실적: 1.1e9, 합산시평: 1.09e9 });
  assert.strictEqual(combo.표시실적합, false);
  assert.strictEqual(combo.표시시평합, true);
});

test('설정 여유비율 반영', () => {
  const { window: w } = loadApp();
  const { combo } = run(w, {}, { E6: 1e9, E3: 1e9 }, { used: 1, 합산실적: 1.15e9, 합산시평: 1.25e9 }, { autoSumMarginPct: 20 });
  assert.strictEqual(combo.표시실적합, true);
  assert.strictEqual(!!combo.표시시평합, false);
});

test('수동 지정 칸·사용 끔·한전·빈 조합은 그대로', () => {
  const { window: w } = loadApp();
  let o = run(w, { 표시실적합: false, 표시실적합수동: true }, { E6: 1e9, E3: 1e9 }, { used: 2, 합산실적: 1.01e9, 합산시평: 1.01e9 });
  assert.strictEqual(o.combo.표시실적합, false);
  assert.strictEqual(o.combo.표시시평합, true);
  o = run(w, { 표시실적합: false }, { E6: 1e9 }, { used: 2, 합산실적: 1.01e9 }, { autoSumChk: false });
  assert.strictEqual(o.ch, false);
  o = run(w, { 표시실적합: false }, { E6: 1e9, isKEPCO: true }, { used: 2, 합산실적: 1.01e9 });
  assert.strictEqual(o.ch, false);
  o = run(w, { 표시실적합: false }, { E6: 1e9, E3: 1e9 }, { used: 0, 합산실적: 0, 합산시평: 0 });
  assert.strictEqual(o.combo.표시실적합, false);
});

// 2026-12-15: 여유비율·사용 여부가 다시 열면 기본값으로 돌아가던 문제(불러오기·Pull 복원 누락) 수정
test('여유비율·사용 설정이 불러오기/Pull 후에도 유지', () => {
  const { window: w } = loadApp();
  w.eval('delete state.settings.autoSumChk;delete state.settings.autoSumMarginPct');
  w.eval("localStorage.setItem(STORE_KEY,JSON.stringify({settings:{autoSumChk:false,autoSumMarginPct:20}}));load()");
  assert.strictEqual(w.eval('autoSumMarginPct()'), 20);
  assert.strictEqual(w.eval('state.settings.autoSumChk'), false);
  w.eval('delete state.settings.autoSumChk;delete state.settings.autoSumMarginPct');
  w.eval('gistApplyData({settings:{autoSumChk:false,autoSumMarginPct:15}})');
  assert.strictEqual(w.eval('autoSumMarginPct()'), 15);
  assert.strictEqual(w.eval('state.settings.autoSumChk'), false);
  w.eval('delete state.settings.autoSumChk;delete state.settings.autoSumMarginPct');
});
