// 2026-12-29: 조합결과TXT [협정진행] → 입찰페이지 창(있으면 재사용) / 조합별 [확정](항상 활성) → 확정메세지를 TXT 창 위에 표시
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./helpers/load-app');
const { window: w } = loadApp();
const ev = (s) => w.eval(s);
const $ = (id) => w.document.getElementById(id);
const btns = () => Array.from(w.document.querySelectorAll('#m-ct-txt .ct-cf'));
let wins = {}, nav = [], focused = [];
function setup(inst) {
  wins = {}; nav = []; focused = []; w.__BID_SITE_WINS = {};
  w.open = (u, n) => { // 이름이 같은 창이 있으면 재사용, 다른 사이트로 이동한 창은 주소 읽기 불가
    if (!wins[n]) { let moved = false; wins[n] = { focus: () => focused.push(n), location: {
      get href() { if (moved) throw new Error('cross-origin'); return 'about:blank'; }, set href(v) { moved = true; nav.push(v); } } }; }
    return wins[n];
  };
  ev(`MODAL_ROOT2.innerHTML='';state.db=[];state.settings.eligGuideUrls={};state.bid=Object.assign(defaultBidObj(),{공고명:'가나공사',적격기준:'${inst}',추정가격:1461690000,기초금액:1607859000});
  state.combos=['갑전기','을전기'].map(function(n){var c=emptyCombo();c.slots[0]=Object.assign(emptySlot(),{업체명:n,지분율:100});return c;});exportCombosText();`);
}

test('확정은 처음부터 활성, 협정진행과 무관', () => {
  setup('한전');
  assert.equal(btns().length, 2);
  assert.ok(btns().every((b) => !b.disabled && !b.classList.contains('ct-cf-done')));
  btns()[0].click(); assert.ok($('m-cf-txt')); assert.deepEqual(nav, []);
});

test('협정진행: 없으면 새 창, 있으면 다시 불러오지 않고 앞으로, 다른 발주처는 다른 창', () => {
  setup('한전');
  $('m-ct-agree').click(); $('m-ct-agree').click();
  assert.deepEqual(nav, ['https://srm.kepco.net/']); assert.equal(focused.length, 2);
  ev("state.bid.적격기준='LH';exportCombosText()"); $('m-ct-agree').click();
  assert.deepEqual(nav, ['https://srm.kepco.net/', 'https://ebid.lh.or.kr/']); assert.equal(Object.keys(wins).length, 2);
});

test('확정 → TXT 창은 유지된 채 확정메세지 표시, 누른 버튼만 흐린 블루', () => {
  setup('한전'); $('m-ct-agree').click();
  const box = $('m-ct-txt'); btns()[1].click();
  assert.match($('m-cf-txt').value, /을전기/);
  assert.equal($('m-ct-txt'), box);
  assert.deepEqual(btns().map((b) => b.classList.contains('ct-cf-done')), [false, true]);
  $('m-cf-close').click();
  assert.equal($('m-cf-txt'), null); assert.equal($('m-ct-txt'), box);
});

test('부적격 조합: 경고에서 아니오면 색 유지, 예면 완료 표시', () => {
  setup('LH'); $('m-ct-agree').click();
  btns()[0].click(); $('m-cfw-no').click();
  assert.ok(!btns()[0].classList.contains('ct-cf-done')); assert.ok($('m-ct-txt'));
  btns()[0].click(); $('m-cfw-yes').click();
  assert.ok($('m-cf-txt')); assert.ok(btns()[0].classList.contains('ct-cf-done'));
});

test('순서 이동 후에도 완료 상태가 조합을 따라감, 새로 열면 초기화', () => {
  setup('한전'); $('m-ct-agree').click(); btns()[1].click(); $('m-cf-close').click();
  w.document.querySelector('[data-ct-grip="1"]').dispatchEvent(new w.MouseEvent('mousedown', { bubbles: true, button: 0 }));
  w.document.dispatchEvent(new w.MouseEvent('mousemove', { bubbles: true, clientY: -5 }));
  w.document.dispatchEvent(new w.MouseEvent('mouseup', { bubbles: true }));
  assert.equal(ev('state.combos[0].slots[0].업체명'), '을전기');
  assert.deepEqual(btns().map((b) => [b.disabled, b.classList.contains('ct-cf-done')]), [[false, true], [false, false]]);
  btns()[0].click(); assert.match($('m-cf-txt').value, /을전기/); $('m-cf-close').click();
  ev('exportCombosText()');
  assert.ok(btns().every((b) => !b.disabled && !b.classList.contains('ct-cf-done')));
});

test('복사 텍스트에 확정 버튼 글자 없음', () => {
  setup('한전'); let t = null; const old = w.copyToClipboard;
  w.copyToClipboard = (x) => { t = x; }; $('m-ct-copy').click(); w.copyToClipboard = old;
  assert.match(t, /갑전기/); assert.doesNotMatch(t, /확정|⠿/);
});

test('입찰페이지 주소: 설정 우선, 없으면 기본값, 주소가 아니면 무시', () => {
  setup('LH');
  const u = (n) => ev(`getBidSiteUrl('${n}')`);
  ev(`state.settings.eligGuideUrls={가스공사:'bid.kogas.or.kr:9443/',LH:'담당자 문의',한전:'srm.kepco.net/index.do',수자원공사:'javascript:alert(1)'}`);
  assert.equal(u('가스공사'), 'https://bid.kogas.or.kr:9443/');
  assert.equal(u('한전'), 'https://srm.kepco.net/index.do');
  assert.equal(u('LH'), 'https://ebid.lh.or.kr/');
  assert.equal(u('수자원공사'), 'https://ebid.kwater.or.kr/');
  assert.equal(u('지자체'), 'https://www.g2b.go.kr/');
  assert.equal(u('없는곳'), ''); assert.equal(u(''), '');
});

test('비교 조합 줄에는 확정 버튼 없음(협정진행 후·순서 이동 후에도)', () => {
  setup('한전');
  ev(`state.combos.push(JSON.parse(JSON.stringify(state.combos[0])));state.combos[1].비교=true;state.combos[2].비교=true;exportCombosText()`);
  const cis = () => btns().map((b) => b.dataset.ctCf);
  assert.match($('m-ct-txt').textContent, /-비교-/);
  assert.deepEqual(cis(), ['0']);
  $('m-ct-agree').click(); assert.deepEqual(cis(), ['0']);
  ev('ctDropCombo(2,1);window.__CT_KEEP=true;exportCombosText()');
  assert.deepEqual(cis(), ['0']); assert.equal(btns()[0].disabled, false);
});

test('창 이름을 바꾸는 사이트(나라장터): 열려 있으면 같은 창, 닫았으면 새 창', () => {
  setup('조달청');
  $('m-ct-agree').click(); const first = Object.values(wins)[0];
  wins = {}; // 사이트가 창 이름을 바꿔 이름으로는 못 찾는 상태
  $('m-ct-agree').click();
  assert.equal(Object.keys(wins).length, 0); assert.deepEqual(nav, ['https://www.g2b.go.kr/']); assert.equal(focused.length, 2);
  first.closed = true; $('m-ct-agree').click();
  assert.equal(nav.length, 2);
});
