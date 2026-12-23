// 2026-12-23: 공개되는 index.html에 실제 업체 정보(사업자번호 묶음)가 다시 들어가지 않게 검사
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { loadApp } = require('./helpers/load-app');
const html = fs.readFileSync(process.env.APP_HTML || path.join(__dirname, '..', 'index.html'), 'utf8');

test('index.html에 예시 외 사업자번호가 없음', () => {
  const found = [...new Set(html.match(/\b\d{3}-\d{2}-\d{5}\b/g) || [])].filter((x) => !['123-45-67890', '987-65-43210'].includes(x));
  assert.deepEqual(found, []);
});
test('스냅샷이 없는 상태에서 유지보수 루틴·DB기준 판정 정상', () => {
  const { window: w } = loadApp();
  const r = w.eval(`(function(){state.dbLegacySnapshot=null;state.dbLegacySnapshotMeta=null;runExpiryMaintenance();return activeDbModeForCalc();})()`);
  assert.equal(r, 'live');
});
test('8/1 초기화가 만든 스냅샷은 그대로 동작(갱신전 선택 시 옛 값으로 계산 후 복원)', () => {
  const { window: w } = loadApp();
  const r = w.eval(`(function(){
    state.db=[{업체명:'갑',시평액:100}];
    state.dbLegacySnapshot={'갑':{시평액:55}};state.dbLegacySnapshotMeta={expireAt:'2999-01-01',finY:2027};
    state.bid.dbFixed='갱신전';var a=withLegacyDBIfNeeded(function(){return state.db[0].시평액;});
    var b=state.db[0].시평액;state.bid.dbFixed='갱신후';state.dbLegacySnapshot=null;state.dbLegacySnapshotMeta=null;return a+','+b;})()`);
  assert.equal(r, '55,100');
});
