// 2026-12-15: 투찰알람 알람 대상(자사/실적사/모든업체) — 기본값 실적사. 대표사(지분율 최댓값) 기준.
const test = require('node:test');
const assert = require('node:assert');
const { loadApp } = require('./helpers/load-app');

function setup(targets) {
  const { window: w } = loadApp();
  const st = w.eval('state');
  st.db.push({ 업체명: '자사A', is자사: true, is실적: false });
  st.db.push({ 업체명: '실적B', is자사: false, is실적: true });
  st.db.push({ 업체명: '일반C', is자사: false, is실적: false });
  if (targets === undefined) delete st.settings.투찰알람.targets; else st.settings.투찰알람.targets = targets;
  const scr = { combos: ['자사A', '실적B', '일반C', '미등록D'].map(nm => {
    const c = w.eval('emptyCombo()'); c.slots[0].업체명 = nm; c.slots[0].지분율 = 60; return c; }) };
  return Array.from(w.eval('getBidCheckJeokReps').call(null, scr));
}
test('기본값(targets 없음) → 실적사만', () => assert.deepStrictEqual(setup(undefined), ['실적B']));
test('자사만', () => assert.deepStrictEqual(setup({ 자사: true, 실적: false, 전체: false }), ['자사A']));
test('자사+실적사', () => assert.deepStrictEqual(setup({ 자사: true, 실적: true, 전체: false }), ['자사A', '실적B']));
test('모든업체 → DB 미등록 포함 전부', () => assert.deepStrictEqual(setup({ 자사: false, 실적: false, 전체: true }), ['자사A', '실적B', '일반C', '미등록D']));
test('아무것도 선택 안 함 → 대상 없음', () => assert.deepStrictEqual(setup({ 자사: false, 실적: false, 전체: false }), []));
