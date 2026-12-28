// 2026-12-28: 조합결과TXT 메모칸 — 구성 아래 한 줄 띄우고 표시, 복사 텍스트 포함, 공고별 저장
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./helpers/load-app');
const { window: w } = loadApp();
const ev = (s) => w.eval(s);
const setup = (memo, cmp) => ev(`state.db=[];state.bid=Object.assign(defaultBidObj(),{공고명:'가나공사',적격기준:'LH',추정가격:1461690000,기초금액:1607859000,조합메모:${JSON.stringify(memo)}});state.combos=[emptyCombo(),emptyCombo()];state.combos[0].slots[0]=Object.assign(emptySlot(),{업체명:'갑전기',지분율:100});state.combos[1].slots[0]=Object.assign(emptySlot(),{업체명:'을전기',지분율:100});state.combos[1].비교=${!!cmp};`);
const text = () => { w.__CT_RETURN_ONLY = true; const t = ev('exportCombosText()'); w.__CT_RETURN_ONLY = false; return t; };

test('구성 바로 아래: 빈 줄 + 메모 + 빈 줄 + 구분선', () => {
  setup('첫 줄\n둘째 $& 줄');
  assert.match(text(), /을전기 100[^\n]*\n\n첫 줄\n둘째 \$& 줄\n\n-{20}\n-최대지분율-/);
  setup('메모', true);
  assert.match(text(), /-비교-\n을전기 100[^\n]*\n\n메모\n\n-{20}/);
});
test('메모가 비면 기존 텍스트와 같음(마커·빈 줄 없음)', () => {
  setup('');
  assert.match(text(), /을전기 100[^\n]*\n\n-{20}/);
  assert.doesNotMatch(text(), /[\uE000-\uE006]/);
});
test('창에 입력하면 공고에 저장, 태그는 글자로 표시, 개인 메모는 노출 안 함', () => {
  setup('<b>x</b>'); ev(`state.bid.협정메세지='비밀';exportCombosText()`);
  const el = w.document.getElementById('m-ct-memo');
  assert.equal(el.textContent, '<b>x</b>');
  el.textContent = '새 메모'; el.dispatchEvent(new w.Event('input', { bubbles: true }));
  assert.equal(ev('state.bid.조합메모'), '새 메모');
  assert.match(text(), /새 메모/); assert.doesNotMatch(text(), /비밀/);
});
test('새 공고로 초기화하면 메모도 비워짐', () => {
  setup('옛 메모'); ev('resetBidForNewNotice(state.bid)');
  assert.equal(ev('state.bid.조합메모'), '');
});
