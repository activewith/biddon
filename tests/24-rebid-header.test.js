// 2026-12-10: 취소 후 재공고 반영 공고는 조합결과TXT·확정메세지 첫 줄에 (재공고), 전송 상태는 가져오지 않음.
const test = require('node:test');
const assert = require('node:assert');
const { loadApp } = require('./helpers/load-app');

test('재공고 플래그 → 헤더 첫 줄 (재공고), 다음 줄부터 본문', () => {
  const { window: w } = loadApp();
  const st = w.eval('state');
  st.bid.공고명 = '테스트 전기공사';
  st.bid.재공고 = true;
  const lines = w.eval('buildBidMsgHeader(state.bid)').split('\n');
  assert.strictEqual(lines[0], '(재공고)');
  assert.strictEqual(lines[1], '테스트 전기공사');
});
test('재공고 아님 → (재공고) 없음', () => {
  const { window: w } = loadApp();
  const st = w.eval('state');
  st.bid.공고명 = '테스트 전기공사';
  st.bid.재공고 = false;
  const h = w.eval('buildBidMsgHeader(state.bid)');
  assert.ok(!/재공고/.test(h));
  assert.strictEqual(h.split('\n')[0], '테스트 전기공사');
});
