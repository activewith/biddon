// [2026-12-22] '필요' 업체 목록 순서, 실적사 우선순위 복원, 참여 불가 키워드
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./helpers/load-app');
const w = loadApp().window;
const ev = (s) => w.eval(s);
const $ = (q) => w.document.querySelector(q);
const co = (o) => Object.assign({ is자사: false, is실적: false, 지역: '서울', 공사업종: '전기', 공사업등록일: '2010-01-01', 부채비율: 40, 유동비율: 200, 시평액: 9e9, 실적5: 2e10, 일자리가점: 0, groups: [] }, o);

function list(grp) {
  w.__h = ev(`(function(){var c=calcBid();return buildTypeCompanyOptions('${grp}','',c,0,1);})()`);
  const sel = w.document.createElement('select'); sel.innerHTML = w.__h;
  return [...sel.children].filter((e) => e.tagName === 'OPTGROUP').map((g) => g.label + ':' + [...g.children].map((o) => o.value).join(','));
}
function setup() {
  ev(`state.bid=Object.assign(defaultBidObj(),{적격기준:'조달청',공종:'전기',추정가격:2000000000,기초금액:2200000000,업계평균부채비율:100,업계평균유동비율:100,최소지분율:10,지역의무지분:40,지역선택:['대전'],구성업체수:2});state.combos=[emptyCombo()];`);
  ev(`state.groups=['G1','G2'];state.db=${JSON.stringify([
    co({ 업체명: '일반1', groups: ['G1'] }), co({ 업체명: '실1', is실적: true, groups: ['G1'] }), co({ 업체명: '실2', is실적: true, groups: ['G2'] }),
    co({ 업체명: '실3', is실적: true, groups: ['G1'] }), co({ 업체명: '실개', is실적: true }), co({ 업체명: '무소속' }),
    co({ 업체명: '일반2', groups: ['G2'] }), co({ 업체명: '자사1', is자사: true, is실적: true }),
    co({ 업체명: '실감점', is실적: true, groups: ['G2'], 부채비율: 900, 유동비율: 10 }),
  ])};state.settings.실적순위=['실감점','실2','실3','실개','실1'];state.settings.실적군={실2:'a',실3:'b',실개:'b'};`);
}

test("필요: 자사 → 실적사(군 → 그룹별) → 그 외 그룹 → 개별 → 감점", () => {
  setup();
  const L = '─────────────:';
  assert.deepEqual(list('필요'), ['⭐ 자사:자사1', '실적사 · a군 · G2:실2', '실적사 · b군 · G1:실3', '실적사 · b군 · 개별:실개', '실적사 · c군 · G1:실1', 'G1:일반1', 'G2:일반2', L + '무소속', L + '실감점']);
});
test('실적 유형 목록 순서는 기존 그대로', () => {
  setup();
  assert.ok(list('실적').every((g) => !g.startsWith('실적사 ·')));
});
test('실적사 우선순위·참여 불가 키워드는 새로고침·동기화·복원 후에도 유지', () => {
  setup();
  ev(`state.settings.참여불가={kw:['가','나',''],op:['and','or']};save();state.settings.실적순위=[];delete state.settings.참여불가;load();`);
  const get = () => ev('JSON.stringify([state.settings.실적순위,state.settings.참여불가])');
  const want = '[["실감점","실2","실3","실개","실1"],{"kw":["가","나",""],"op":["and","or"]}]';
  assert.equal(get(), want);
  for (const fn of ['gistApplyData', 'restoreStateFromBackupObj']) {
    ev(`var _o=JSON.parse(JSON.stringify(state));state.settings.실적순위=[];delete state.settings.참여불가;${fn}(_o);`);
    assert.equal(get(), want, fn);
  }
});
test('참여 불가 판정: or/and 조합, 빈 칸 무시, 띄어쓰기 무시', () => {
  const r = (kw, op, name) => { ev(`state.settings.참여불가=${JSON.stringify({ kw, op })}`); return w.noBidReason(name); };
  assert.equal(r(['포장', '철거', ''], ['or', 'or'], '도로 포 장 공사'), '"포장"');
  assert.equal(r(['포장', '철거', ''], ['and', 'or'], '도로 포장 공사'), '');
  assert.equal(r(['포장', '철거', ''], ['and', 'or'], '포장 철거 공사'), '"포장" + "철거"');
  assert.equal(r(['가로등', '포장', '철거'], ['or', 'and'], '가로등 공사'), '"가로등"');
  assert.equal(r(['가로등', '포장', '철거'], ['or', 'and'], '포장 공사'), '');
  assert.equal(r(['', '', '철거'], ['and', 'and'], '철거 공사'), '"철거"');
  assert.equal(r(['', '', ''], ['or', 'or'], '철거 공사'), '');
  ev('delete state.settings.참여불가'); assert.equal(w.noBidReason('철거'), '');
});
test('분석 결과 모달: 공고명 적색·사유 표시, 공고명을 고치면 해제, 반영은 막지 않음', () => {
  ev(`state.settings.참여불가={kw:['포장','',''],op:['or','or']}`);
  w.showPdfResultModal({ 공사명: '도로 포장 공사', 공종: '전기', 추정가격: 1e9 }, '');
  const n = $('#m-pdf-bidname');
  assert.match($('#m-pdf-nobid').textContent, /참여 불가.*"포장"/);
  assert.equal(n.style.color, 'rgb(220, 38, 38)');
  assert.doesNotMatch($('#m-apply-pdf').textContent, /불가/);
  n.value = '전기 공사'; n.dispatchEvent(new w.Event('input'));
  assert.equal($('#m-pdf-nobid').style.display, 'none');
  $('#m-cancel').click();
});
test('설정 화면: 입력·저장·미리보기, 기존 추가 키워드 저장도 유지', () => {
  try { ev('boot()'); } catch (e) {} // 버튼 이벤트 연결(로그인 전 상태)
  ev('delete state.settings.참여불가');
  $('#btn-settings').click();
  assert.equal($('#skw-불가-op0').value, 'or');
  $('#skw-불가-kw0').value = ' 포장 '; $('#skw-불가-kw1').value = '철거'; $('#skw-불가-op0').value = 'and';
  $('#skw-불가-op0').dispatchEvent(new w.Event('change'));
  assert.equal($('#skw-불가-preview').textContent, '적용 조건: "포장" and "철거"');
  $('#skw-시평제한').value = '시공능력평가액이';
  $('#skw-save').click();
  assert.equal(ev('JSON.stringify(state.settings.참여불가)'), '{"kw":["포장","철거",""],"op":["and","or"]}');
  assert.equal(ev('state.settings.keywords.시평제한'), '시공능력평가액이');
});
test.after(() => { try { loadApp().window.close(); } catch (e) {} });
