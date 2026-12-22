// 2026-12-22: 기초금액 입력 전후 지역업체 점검 — 단독가능→단독 미달 누락, 구성 조합 적격 미달, 단독 전환
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./helpers/load-app');
const { window: w } = loadApp();
const ev = (s) => w.eval(s);
const J = (s) => JSON.parse(ev(`JSON.stringify(${s})`));
const co = (o) => Object.assign({ 지역: '충남', 공사업종: '전기', 공사업등록일: '2010-01-01', 부채비율: 40, 유동비율: 200, 시평액: 5e9, 실적5: 0, 일자리가점: 0 }, o);
// 추정 2,573,980,000 → 추정×1.1 = 2,831,378,000 / 기초금액 2,912,236,000 (실제 사례 금액)
function setup(extra) {
  ev(`document.querySelectorAll('#m-base-region').forEach(function(x){x.remove();});`);
  ev(`state.bid=Object.assign(defaultBidObj(),{적격기준:'조달청',공종:'전기',추정가격:2573980000,업계평균부채비율:100,업계평균유동비율:100,투찰률:88.745,최소지분율:10,지역의무지분:30,지역선택:['충남'],구성업체수:5},${JSON.stringify(extra || {})});`);
  ev(`applyRegionSelects(state.bid.지역선택);`);
  ev(`state.db=${JSON.stringify([
    co({ 업체명: '경계사', 실적5: 2870000000 }),              // 입력 전 단독가능 → 입력 후 미달
    co({ 업체명: '항상단독', 실적5: 9e9 }),
    co({ 업체명: '구성사' }), co({ 업체명: '누락사' }),
    co({ 업체명: '작은사', 시평액: 3e8 }),                     // 최대지분율 약 11% → 의무지분 미충족
    co({ 업체명: '통신사', 공사업종: '통신' }),
    co({ 업체명: '타지역', 지역: '서울', 실적5: 5.75e9 }),
    co({ 업체명: '큰실적', 지역: '서울', 실적5: 2e10 }),
  ])};`);
  ev(`(function(){var S=function(n,p,g){return Object.assign(emptySlot(),{업체명:n,지분율:p,grp:g});};
    state.combos=[{slots:[S('구성사',50,'지역'),S('타지역',50,'실적')],사정률D7:null},{slots:[emptySlot(),emptySlot()],사정률D7:null}];})();`);
}
const apply = (chg) => ev(`(function(){var p=baseCheckSnap();Object.assign(state.bid,${JSON.stringify(chg)});window.__d=baseRegionDiff(p);checkBaseRegion(p);})()`);
const names = (k) => J(`window.__d.${k}.map(function(x){return x.name;})`);
const BASE = { 기초금액: 2912236000 };

test('단독가능 → 단독 미달 업체는 변동 누락, 원래 대상이던 업체는 기존 누락', () => {
  setup(); apply(BASE);
  assert.deepEqual(names('missNew'), ['경계사']);
  assert.equal(ev('window.__d.missNew[0].s0'), 'solo');
  assert.deepEqual(names('missOld'), ['누락사']);
  const m = w.document.getElementById('m-base-region');
  assert.match(m.textContent, /경계사/); assert.match(m.textContent, /단독 미달/);
  m.querySelector('[data-bc-close]').click();
  assert.equal(w.document.getElementById('m-base-region'), null);
});
test('이미 구성된 조합이 적격 → 부적격이 되면 알림', () => {
  setup(); apply(BASE); // 합산실적 28.75억: 28.31억 초과 → 29.12억 미달
  const f = J('window.__d.fail');
  assert.equal(f.length, 1); assert.equal(f[0].ci, 0); assert.equal(f[0].was, true);
  assert.deepEqual(f[0].names.map((x) => [x.name, x.region]), [['구성사', true], ['타지역', false]]);
});
test('최대지분율을 새로 초과한 지역업체 표시', () => {
  setup(); ev(`state.db.find(function(c){return c.업체명==='구성사';}).시평액=1300000000;`); // 투찰금액 25.6억→26.4억: 50.7%→49.3%
  ev(`state.combos[0].slots[1].업체명='큰실적';`); apply(BASE);
  const f = J('window.__d.fail');
  assert.equal(f.length, 1); assert.equal(f[0].over[0].name, '구성사');
});
test('기초금액이 낮아져 단독가능이 된 구성업체', () => {
  setup(BASE); ev(`state.combos[0].slots[0].업체명='경계사';state.combos[0].slots[1].업체명='큰실적';`);
  apply({ 기초금액: null });
  assert.deepEqual(names('solo'), ['경계사']);
});
test('구성에 있으면 누락 아님, 비교 조합에만 있으면 누락', () => {
  setup(); ev(`state.combos[1].slots[0]=Object.assign(emptySlot(),{업체명:'경계사',지분율:43});`); apply(BASE);
  assert.deepEqual(names('missNew'), []);
  setup(); ev(`state.combos[1].slots[0]=Object.assign(emptySlot(),{업체명:'경계사',지분율:43});state.combos[1].비교=true;`); apply(BASE);
  assert.deepEqual(names('missNew'), ['경계사']); assert.equal(ev('window.__d.missNew[0].cmp'), true);
});
test('값이 그대로거나, 조합이 비었거나, 한전·국방부면 알림 없음 / 전국은 누락 점검 제외', () => {
  setup(BASE); apply(BASE); assert.equal(ev('window.__d'), null);
  setup(); ev(`state.combos=[emptyCombo()];`); apply(BASE); assert.equal(ev('window.__d'), null);
  setup({ 적격기준: '한전' }); apply(BASE); assert.equal(ev('window.__d'), null);
  assert.equal(w.document.getElementById('m-base-region'), null);
  setup({ 지역선택: ['전국'] }); ev(`getRegionList=(function(o){window.__gr=o;return function(){return ['전국'];};})(getRegionList);`);
  apply(BASE); assert.deepEqual(names('missNew').concat(names('missOld')), []); ev(`getRegionList=window.__gr;`);
});
test('다른 공고로 바뀐 탭은 이 공고의 추정가격×배율과 비교, 점검 후 공고값 유지', () => {
  setup({ 추정가격: 100000000, 기초금액: 110000000 }); apply({ 추정가격: 2573980000, 기초금액: 2912236000 });
  assert.equal(Math.round(ev('window.__d.c0.E4_eff')), 2831378000);
  assert.equal(ev('state.bid.기초금액'), 2912236000);
});
test('공고입력 배율 칸·A값 칸, 공고문분석 반영에서 점검 실행', () => {
  try { ev('boot()'); } catch (e) {} // 입력칸 이벤트 연결(로그인 전 상태)
  setup();
  const bf = w.document.getElementById('in-기초금액');
  bf.value = '1.14'; bf.dispatchEvent(new w.Event('blur'));
  assert.ok(w.document.getElementById('m-base-region'));
  setup();
  const af = w.document.getElementById('in-A값');
  af.value = '174039009'; af.dispatchEvent(new w.Event('blur'));
  assert.ok(ev('state.bid.A값') === 174039009 && w.document.getElementById('m-base-region'));
  setup();
  ev(`showPdfResultModal({공종:'전기',적격기준:'조달청',추정가격:2573980000,기초금액:2912236000,지역선택:['충남'],지역의무지분:30,최소지분율:10,구성업체수:5,투찰률:88.745},'');`);
  const btn = w.document.getElementById('m-apply-pdf');
  assert.equal(btn.disabled, false);
  btn.click();
  assert.equal(ev('state.bid.기초금액'), 2912236000);
  assert.match(w.document.getElementById('m-base-region').textContent, /경계사/);
});
test.after(() => w.close());
