// 2026-12-23: 같은 탭에 다른 공고 반영 시 이전 값 초기화, 반영 규칙(applyFoundToBid) 분리, 오류 기록, 엑셀 라이브러리 지연 로드
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { loadApp, plain } = require('./helpers/load-app');
const { window: w, file } = loadApp();
const ev = (s) => w.eval(s);
const $ = (s) => w.document.querySelector(s);
const OLD = { 공고번호: 'R26BK00000001-000', 공고명: '옛 공고', 추정가격: 5e9, 시평제한: 5e9, 분담시평: 1e9, 배수: 3, A값: 99, 기초금액: 7e9, 기초배율: 1.2, lh지분율기준: 1e9, lh순공사원가: 1e9, 소방통신추정가: 5, 투찰확인: true, 재공고: true, 마감일: '01/01', 협정마감일_YMD: '2026-01-01', 표시실적합: true, 기본지분율: 50 };
const NEW = { 공사명: '새 공고', 공고번호: 'R26BK00000002-000', 공종: '전기', 지역선택: ['충북'], 추정가격: 2e9, 적격기준: '조달청', 투찰률: 88.745, 지역의무지분: 30, 최소지분율: 10, 구성업체수: 3 };
function run(found, bid, combos, ok) {
  w.__asked = []; w.confirm = (m) => { w.__asked.push(m); return ok !== false; };
  ev(`state.settings.biddaiCompose=false;state.db=[];state.cancelledBids=[];state.bid=Object.assign(defaultBidObj(),${JSON.stringify(bid || OLD)});state.combos=${JSON.stringify(combos || [{ slots: [{ grp: '지역', 업체명: '' }] }])};showPdfResultModal(${JSON.stringify(Object.assign({}, NEW, found || {}))},'');`);
  $('#m-apply-pdf').click();
  return plain(ev('state.bid'));
}
const CO = [{ slots: [{ grp: '지역', 업체명: '갑', 지분율: 50 }] }];

test('다른 공고 반영: 검출되지 않은 항목에 이전 값이 남지 않음', () => {
  const b = run();
  for (const k of ['시평제한', '분담시평', '배수', 'A값', '기초금액', '기초배율', 'lh지분율기준', 'lh순공사원가', '소방통신추정가']) assert.equal(b[k], null, k);
  for (const k of ['투찰확인', '재공고', '마감일', '협정마감일_YMD']) assert.ok(!b[k], k);
  assert.equal(b.공고명, '새 공고'); assert.equal(b.추정가격, 2e9); assert.equal(b.구성업체수, 3);
  assert.equal(b.표시실적합, true); assert.equal(b.기본지분율, 50);
  assert.equal($('#in-시평제한').value, ''); assert.equal($('#in-A값').value, ''); assert.equal($('#in-추정가격').value, '2,000,000,000');
  assert.equal(w.__asked.length, 0); assert.equal(ev('state.combos[0].slots.length'), 3);
});
test('이전 조합·메모가 있으면 확인, 취소하면 그대로', () => {
  let b = run({}, null, CO, false);
  assert.equal(w.__asked.length, 1); assert.match(w.__asked[0], /조합 1개/);
  assert.equal(b.공고명, '옛 공고'); assert.equal(b.기초금액, 7e9); assert.equal(ev('state.combos[0].slots[0].업체명'), '갑');
  b = run({}, null, CO, true);
  assert.equal(b.공고명, '새 공고'); assert.equal(ev(`state.combos.some(function(c){return c.slots.some(function(s){return s.업체명;});})`), false);
  run({}, Object.assign({}, OLD, { 협정메세지: '메모' }), null, false); assert.match(w.__asked[0], /메모/);
});
test('같은 공고 재분석(차수 변경·재공고)은 수기 값·조합 유지, 확인 없음', () => {
  for (const f of [{ 공고번호: 'R26BK00000001-001' }, { 공사명: '옛 공고 (재공고)' }]) {
    const b = run(f, null, CO, false);
    assert.equal(w.__asked.length, 0); assert.equal(b.시평제한, 5e9); assert.equal(b.기초금액, 7e9); assert.equal(b.추정가격, 2e9);
    assert.equal(ev('state.combos[0].slots[0].업체명'), '갑');
  }
});
test('같은 공고 판별', () => {
  const d = (a, b) => ev(`isDifferentNotice(${JSON.stringify(a)},${JSON.stringify(b)})`);
  assert.equal(d({}, NEW), false); // 빈 탭
  assert.equal(d({ 공고명: 'A', 추정가격: 5 }, { 공사명: 'B', 추정가격: 5 }), false); // 번호 없이 공고명만 고침
  assert.equal(d({ 공고명: 'A', 추정가격: 5 }, { 공사명: 'B', 추정가격: 6 }), true);
  assert.equal(d({ 공고번호: '1' }, { 공고번호: '2' }), true);
});
test('applyFoundToBid: 전역 state·화면을 바꾸지 않음, 체크한 항목만 반영', () => {
  ev(`state.bid=Object.assign(defaultBidObj(),{추정가격:1});window.__s0=JSON.stringify(state.bid);window.__b=applyFoundToBid(defaultBidObj(),${JSON.stringify(NEW)},['공종','추정가격'],{});`);
  assert.equal(ev('JSON.stringify(state.bid)===__s0'), true);
  assert.equal(ev('__b.추정가격'), 2e9); assert.equal(ev('__b.지역의무지분'), null);
});
test('한전 실적제한: 다른 공고면 이전 수기값을 가져오지 않음', () => {
  const kb = { 공고번호: 'E1-1', 공고명: '한전 옛', 적격기준: '한전', 한전실적입력: { 배수: 1, 설계사용: true, 설계금액: 123, 전기_manual: true, 전기_amt: 777 } };
  const b = run({ 적격기준: '한전', 공고번호: 'E2-1' }, kb);
  assert.ok(!b.한전실적입력.설계금액); assert.ok(!b.한전실적입력.전기_amt); assert.ok(!b.한전실적입력.배수);
  const c = run({ 적격기준: '한전', 공고번호: 'E1-2' }, kb);
  assert.equal(c.한전실적입력.설계금액, 123); assert.equal(c.한전실적입력.전기_amt, 777); assert.equal(c.한전실적입력.배수, 1);
});
test('단독 미리보기는 이전 공고의 시평제한으로 판정하지 않음', () => {
  const r = ev(`(function(){state.db=[{업체명:'갑',is자사:true,지역:'충북',공사업종:'전기',공사업등록일:'2010-01-01',부채비율:40,유동비율:200,시평액:4e9,실적5:5e9}];state.settings.companyAvg=Object.assign(state.settings.companyAvg||{},{전기_평균부채:100,전기_평균유동:100});
    state.bid=Object.assign(defaultBidObj(),${JSON.stringify(OLD)});var r=pdfSoloPreview(${JSON.stringify(NEW)},{});return JSON.stringify([r.ok,state.bid.시평제한]);})()`);
  assert.deepEqual(JSON.parse(r), [['갑'], 5e9]);
});
test('오류 기록: 같은 오류는 횟수로 묶고 50종까지, 태그 이스케이프', () => {
  ev(`localStorage.removeItem(ERR_LOG_KEY);logErr('저장',new Error('<b>x'));logErr('저장',new Error('<b>x'));`);
  assert.equal(ev('errLogList().length'), 1); assert.equal(ev('errLogList()[0].n'), 2);
  assert.ok(ev('errLogHTML()').includes('&lt;b&gt;x'));
  ev(`for(var i=0;i<60;i++)logErr('t'+i,'m');`); assert.equal(ev('errLogList().length'), 50);
});
test('엑셀 라이브러리: 시작할 때 받지 않고, 필요할 때 integrity와 함께 한 번만', async () => {
  const html = fs.readFileSync(file, 'utf8');
  assert.equal(/<script[^>]+src=/.test(html), false);
  let n = 0; w.__again = () => n++;
  assert.equal(ev(`needLib('XLSX',__again)`), true); assert.equal(ev(`needLib('XLSX',__again)`), true);
  const el = w.document.querySelectorAll('script[src*="xlsx"]'); assert.equal(el.length, 1); assert.match(el[0].integrity || el[0].getAttribute('integrity') || '', /^sha384-/);
  w.XLSX = {}; el[0].onload(); await new Promise((r) => setTimeout(r, 0));
  assert.equal(n, 2); assert.equal(ev(`needLib('XLSX',__again)`), false); delete w.XLSX;
});
test.after(() => w.close());
