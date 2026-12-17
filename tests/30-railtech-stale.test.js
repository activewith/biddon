// 2026-12-17: 철도기술점수 최종수정 2개월(달력 기준) 경과 판정·알림 대상
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./helpers/load-app');

function ago(months, days){ const d=new Date(); d.setMonth(d.getMonth()-months); d.setDate(d.getDate()-(days||0)); return d.toISOString(); }

test('railTechIsStale: 2개월 경과 true, 미만 false, 수정일 없음 false', () => {
  const w = loadApp().window;
  assert.equal(w.railTechIsStale({수정일: ago(2,1)}), true);
  assert.equal(w.railTechIsStale({수정일: ago(1,25)}), false);
  assert.equal(w.railTechIsStale({}), false);
});

test('getRailTechStaleAlerts: 경과 업체만, 확인 후 2개월 동안 제외, 빈 업체명 제외', () => {
  const w = loadApp().window;
  w.__rt = [
    {id:'a', 업체명:'가', 수정일: ago(3), rows:[]},
    {id:'b', 업체명:'나', 수정일: ago(0,3), rows:[]},
    {id:'c', 업체명:'다', 수정일: ago(3), 경과확인일: ago(0,1), rows:[]},
    {id:'d', 업체명:'라', 수정일: ago(6), 경과확인일: ago(2,1), rows:[]},
    {id:'e', 업체명:'', 수정일: ago(3), rows:[]},
  ];
  w.eval('state.railTechDB = window.__rt');
  assert.deepEqual(Array.from(w.getRailTechStaleAlerts().map(x=>x.id)), ['a','d']);
});
