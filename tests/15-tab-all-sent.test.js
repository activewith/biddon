// 2026-12-02: 업체가 들어간 조합이 모두 '전송' 체크되면 화면탭 배경 초록(all-sent). 빈 조합은 판정 제외.
const test = require('node:test');
const assert = require('node:assert');
const { loadApp } = require('./helpers/load-app');

function setup(list) { // list: [[업체명, 전송]]
  const { window: w } = loadApp();
  const st = w.eval('state');
  st.combos.length = 0;
  list.forEach(([nm, sent]) => {
    const c = w.eval('emptyCombo()');
    if (nm) c.slots[0].업체명 = nm;
    if (sent) c.전송 = true;
    st.combos.push(c);
  });
  w.eval('renderBidScreenTabs()');
  const wrap = () => w.document.querySelector('#bid-screen-tabs .bid-screen-tab-wrap.active-wrap');
  return { w, wrap };
}

test('업체 있는 조합 전부 전송 → all-sent (빈 조합은 무시)', () => {
  const { wrap } = setup([['A', true], ['B', true], ['', false]]);
  assert.ok(wrap().classList.contains('all-sent'));
});
test('하나라도 미전송 → all-sent 아님', () => {
  const { wrap } = setup([['A', true], ['B', false]]);
  assert.ok(!wrap().classList.contains('all-sent'));
});
test('업체 있는 조합이 없으면 → all-sent 아님', () => {
  const { wrap } = setup([['', true], ['', false]]);
  assert.ok(!wrap().classList.contains('all-sent'));
});
test('조합 변경 후 refreshCombos만 해도 탭 갱신', () => {
  const { w, wrap } = setup([['A', true]]);
  assert.ok(wrap().classList.contains('all-sent'));
  const c = w.eval('emptyCombo()'); c.slots[0].업체명 = 'B';
  w.eval('state').combos.push(c);
  w.eval('refreshCombos()');
  assert.ok(!wrap().classList.contains('all-sent'));
});
