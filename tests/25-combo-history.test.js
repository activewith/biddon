// 2026-12-11: 협정 기록(비다이 학습 데이터) — 전송 체크 시 기록·갱신·삭제, 공고취소 결과, 기기 간 병합, CSV
const test = require('node:test');
const assert = require('node:assert');
const { loadApp } = require('./helpers/load-app');

function setup() {
  const { window: w } = loadApp();
  const st = w.eval('state');
  st.comboHistory = [];
  st.db.push({ 업체명: '기록테스트A', 사업자번호: '111-11-11111', 지역: '대전', is자사: true });
  st.db.push({ 업체명: '기록테스트B', 사업자번호: '222-22-22222', 지역: '충남', is자사: false });
  st.bid.공고명 = '테스트 전기공사';
  st.bid.공고번호 = 'R26BK0000001';
  st.bid.추정가격 = 500000000;
  st.bid.지역선택 = ['대전'];
  st.combos.length = 0;
  const c = w.eval('emptyCombo()');
  c.slots[0].업체명 = '기록테스트A'; c.slots[0].지분율 = 65; c.slots[0].grp = '지역';
  c.slots[1].업체명 = '기록테스트B'; c.slots[1].지분율 = 35; c.slots[1].grp = '실적';
  c.전송 = true; c.전송시각 = '2026-12-11T09:00:00.000Z';
  st.combos.push(c, w.eval('emptyCombo()'));
  return { w, st };
}

test('전송 조합 기록: 공고 조건·업체·지분율·자사·지역 저장', () => {
  const { w, st } = setup();
  const rec = w.eval('recordComboHistory(0)');
  assert.ok(rec && rec.id);
  assert.strictEqual(st.combos[0].기록ID, rec.id);
  assert.strictEqual(rec.공고번호, 'R26BK0000001');
  assert.strictEqual(rec.추정가격, 500000000);
  assert.deepStrictEqual(Array.from(rec.지역선택), ['대전']);
  assert.strictEqual(rec.업체.length, 2);
  const a = rec.업체.find((m) => m.업체명 === '기록테스트A');
  assert.strictEqual(a.지역, '대전');
  assert.strictEqual(a.자사, true);
  assert.strictEqual(rec.at, '2026-12-11T09:00:00.000Z');
});

test('빈 조합은 기록하지 않음', () => {
  const { w } = setup();
  assert.strictEqual(w.eval('recordComboHistory(1)'), null);
  assert.strictEqual(w.eval('comboHistLive().length'), 0);
});

test('다시 체크하면 같은 기록 갱신, 해제하면 삭제 표시', () => {
  const { w, st } = setup();
  const r1 = w.eval('recordComboHistory(0)');
  st.combos[0].slots[1].업체명 = '기록테스트A';
  w.eval('recordComboHistory(0)');
  assert.strictEqual(w.eval('comboHistLive().length'), 1);
  assert.strictEqual(w.eval('comboHistLive()[0].id'), r1.id);
  assert.ok(w.eval('unrecordComboHistory(0)'));
  assert.strictEqual(w.eval('comboHistLive().length'), 0);
  assert.strictEqual(st.comboHistory[0].del, true);
});

test('복사된 조합(같은 기록ID)은 새 기록으로', () => {
  const { w, st } = setup();
  w.eval('recordComboHistory(0)');
  st.combos[1] = JSON.parse(JSON.stringify(st.combos[0]));
  w.eval('recordComboHistory(1)');
  assert.strictEqual(w.eval('comboHistLive().length'), 2);
  assert.notStrictEqual(st.combos[0].기록ID, st.combos[1].기록ID);
});

test('공고취소 → 결과 취소', () => {
  const { w } = setup();
  w.eval('recordComboHistory(0)');
  assert.strictEqual(w.eval('markComboHistResult(state.combos,"취소")'), 1);
  assert.strictEqual(w.eval('comboHistLive()[0].결과'), '취소');
});

test('기기 간 병합: id 기준 합치기, 최신 upd 우선(삭제 표시 포함)', () => {
  const { w } = setup();
  const local = [{ id: 'x1', upd: '2026-12-01', at: '2026-12-01', 업체: [] }, { id: 'x2', upd: '2026-12-05', at: '2026-12-05', 업체: [] }];
  const remote = [{ id: 'x2', del: true, upd: '2026-12-06' }, { id: 'x3', upd: '2026-12-03', at: '2026-12-03', 업체: [] }];
  w.__L = local; w.__R = remote;
  const m = w.eval('mergeComboHistLists(window.__L,window.__R)');
  assert.strictEqual(m.length, 3);
  assert.strictEqual(m.find((r) => r.id === 'x2').del, true);
  assert.ok(w.eval('comboHistHasLocalExtra(window.__L,window.__R)'), 'x1은 로컬에만 있음');
  assert.ok(!w.eval('comboHistHasLocalExtra(window.__R,window.__R)'));
});

test('CSV: 업체 1명당 1줄, 엑셀용 BOM', () => {
  const { w } = setup();
  w.eval('recordComboHistory(0)');
  const csv = w.eval('comboHistCSV()');
  assert.ok(csv.charCodeAt(0) === 0xfeff);
  const lines = csv.slice(1).split('\r\n');
  assert.strictEqual(lines.length, 3);
  assert.ok(lines[1].includes('R26BK0000001') && lines[1].includes('기록테스트'));
});

test('열린 탭 일괄 기록: 전송 체크됐는데 기록 없는 조합만', () => {
  const { w, st } = setup();
  st.bidScreens = [{ name: 'A', bid: st.bid, combos: st.combos }];
  st.activeBidScreenIndex = 0;
  assert.strictEqual(w.eval('backfillComboHistFromScreens()'), 1);
  assert.strictEqual(w.eval('backfillComboHistFromScreens()'), 0, '두 번째는 새로 기록할 것 없음');
});

test('동기화 용량 계산은 압축 크기 기준', () => {
  const { w, st } = setup();
  w.eval('recordComboHistory(0)');
  w._comboHistGzBytes = 123;
  const part = w.eval('getSyncPayloadInfo()').parts.find((p) => p.key === 'comboHistory');
  assert.strictEqual(part.bytes, 123);
  delete w._comboHistGzBytes;
  st.comboHistory = [];
});

test('최대 보관 1,000건: 넘으면 오래된 기록부터 정리', () => {
  const { w, st } = setup();
  assert.strictEqual(w.eval('COMBO_HIST_MAX'), 1000);
  st.comboHistory = [];
  for (let i = 0; i < 1005; i++) st.comboHistory.push({ id: 'p' + i, at: new Date(2026, 0, 1, 0, i).toISOString(), upd: 'x', 업체: [] });
  w.eval('pruneComboHist()');
  assert.strictEqual(w.eval('comboHistLive().length'), 1000);
  assert.ok(!w.eval('state.comboHistory.some(r=>r.id==="p0")'), '가장 오래된 기록 정리');
});

test('보관: 1,000건 넘친 기록은 보관 대기로 이동(중복 없이), 동기화 데이터엔 미포함', () => {
  const { w, st } = setup();
  w.localStorage.removeItem(w.eval('COMBO_HIST_ARCHIVE_KEY'));
  st.comboHistory = [];
  for (let i = 0; i < 1003; i++) st.comboHistory.push({ id: 'q' + i, at: new Date(2026, 0, 1, 0, i).toISOString(), upd: 'x', 업체: [] });
  w.eval('pruneComboHist()');
  let pend = w.eval('comboHistArchiveGet()');
  assert.strictEqual(pend.map((r) => r.id).sort().join(','), 'q0,q1,q2');
  w.eval('comboHistArchiveAdd(comboHistArchiveGet())');
  assert.strictEqual(w.eval('comboHistArchiveGet().length'), 3, '같은 id 중복 추가 안 됨');
  assert.ok(!('comboHistArchive' in st));
  assert.ok(!w.eval('getSyncPayloadInfo()').parts.some((p) => /Archive/.test(p.key)));
});

test('보관 파일 저장 성공 시 대기 목록 비움, 저장 중 새로 들어온 건 남김', async () => {
  const { w } = setup();
  w.eval('comboHistArchiveSet([{id:"a1",at:"x",업체:[]},{id:"a2",at:"x",업체:[]}])');
  const files = {};
  const dir = {
    getFileHandle: async (name) => ({
      createWritable: async () => ({
        write: async (d) => { files[name] = d; w.eval('comboHistArchiveAdd([{id:"a3",at:"y",업체:[]}])'); },
        close: async () => {},
      }),
    }),
  };
  w.__dir = dir;
  const n = await w.eval('writeComboHistArchiveFile(window.__dir,"2026-12-12_010000")');
  assert.strictEqual(n, 2);
  const name = Object.keys(files)[0];
  assert.ok(name.startsWith('협정기록_보관_2026-12-12_010000'));
  assert.strictEqual(w.eval('comboHistArchiveGet()').map((r) => r.id).join(','), 'a3');
  w.eval('comboHistArchiveSet([])');
});
