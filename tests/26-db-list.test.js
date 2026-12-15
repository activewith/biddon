// 2026-12-15 업체DB 리스트: 지역 앞 체크박스 → 리스트 버튼 → 설정 항목대로 표 + 수정/다운로드
const test = require('node:test');
const assert = require('node:assert');
const { loadApp } = require('./helpers/load-app');

test('리스트 항목 기본값', () => {
  const { window: w } = loadApp();
  w.localStorage.removeItem('jodal_dblist_cols_v1');
  assert.deepStrictEqual(Array.from(w.eval('dbListLoadCols()')),
    ['지역','업체명','종목','실적5','시평액','실적3','신용평가','안전보건','사업자번호']);
});

test('체크한 업체만 표로, 열은 설정 순서, 수정 내용은 DB에 반영 안 됨', () => {
  const { window: w } = loadApp();
  // 버튼·체크박스 이벤트는 boot()→bind()에서 연결됨(테스트 로더는 로그인 전 상태라 직접 호출)
  try { w.eval('boot()'); } catch (e) {}
  const d = w.document;
  w.eval(`state.db.push({지역:'충남',업체명:'테스트전기A',사업자번호:'111-11-11111',is실적:false,시평액:1500000000,실적5:2000000000,실적3:900000000,신용평가:'A+(2704)'});
          state.db.push({지역:'대전',업체명:'테스트전기B',사업자번호:'222-22-22222',시평액:500000000,실적5:0,실적3:0});
          dbListSel.clear(); refreshDB();`);
  const cbs = Array.from(d.querySelectorAll('#db-table tbody .dblist-row-chk'));
  const a = cbs.find(cb => cb.dataset.key === '111-11-11111');
  assert.ok(a, '행 체크박스 존재');
  assert.ok(d.getElementById('dblist-all-chk'), '헤더 전체선택 존재');
  a.checked = true; a.dispatchEvent(new w.Event('change', { bubbles: true }));
  assert.match(d.getElementById('btn-db-list').textContent, /\(1\)/);
  w.localStorage.setItem('jodal_dblist_cols_v1', JSON.stringify(['업체명','시평액','사업자번호']));
  d.getElementById('btn-db-list').click();
  const ths = Array.from(d.querySelectorAll('#dbl-table thead th')).map(t => t.textContent);
  assert.deepStrictEqual(ths, ['#','업체명','시평액','사업자번호']);
  const rows = d.querySelectorAll('#dbl-table tbody tr');
  assert.strictEqual(rows.length, 1);
  assert.strictEqual(rows[0].querySelectorAll('td')[1].textContent, '테스트전기A');
  // 수정 → 셀 편집 → 수정완료 → DB 원본은 그대로
  d.getElementById('dbl-edit').click();
  const cell = d.querySelector('#dbl-table .dbl-c[data-ci="0"]');
  assert.strictEqual(cell.contentEditable, 'true');
  cell.textContent = '바꾼이름';
  d.getElementById('dbl-edit').click();
  assert.strictEqual(d.querySelector('#dbl-table .dbl-c[data-ci="0"]').textContent, '바꾼이름');
  assert.strictEqual(w.eval(`state.db.find(c=>c.사업자번호==='111-11-11111').업체명`), '테스트전기A');
  d.getElementById('dbl-close').click();
  w.eval(`state.db=state.db.filter(c=>c.업체명.indexOf('테스트전기')!==0); dbListSel.clear(); refreshDB();`);
});

test.after(() => { try { loadApp().window.close(); } catch (e) {} });
