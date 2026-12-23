// 2026-12-23: 용량 경고 기준 3MB + 브라우저 저장 실패 경고 띠
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./helpers/load-app');
const { window: w } = loadApp();
const ev = (s) => w.eval(s);
const bar = () => w.document.getElementById('local-save-fail');
const breakStorage = () => ev(`window.__si=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k===STORE_KEY){var e=new Error('q');e.name='QuotaExceededError';throw e;}return window.__si.call(this,k,v);};`);
const fixStorage = () => ev(`Storage.prototype.setItem=window.__si;`);

test('용량 경고 기준 3MB, 표기 단위', () => {
  assert.equal(ev('SYNC_LIMIT_BYTES'), 3000000);
  assert.equal(ev('_kb(529000)'), '529KB');
  assert.equal(ev('_kb(3000000)'), '3.0MB');
});
test('정상 저장이면 경고 없음', () => {
  assert.equal(ev('writeLocalState()'), true);
  ev('save()'); assert.equal(bar(), null);
});
test('저장 실패: 경고 띠 1개 표시, 저장시각 미갱신, Push 대상으로 남음', () => {
  ev(`localStorage.setItem(LAST_LOCAL_SAVE_KEY,'old');_gistDirty=false;`);
  breakStorage();
  try {
    ev('save();save();');
    assert.equal(w.document.querySelectorAll('#local-save-fail').length, 1);
    assert.match(bar().textContent, /저장 공간 부족/);
    assert.equal(ev('localStorage.getItem(LAST_LOCAL_SAVE_KEY)'), 'old');
    assert.equal(ev('_gistDirty'), true);
    bar().querySelector('[data-lsf-close]').onclick();
    ev('save()'); assert.equal(bar(), null, '숨긴 동안 다시 뜨지 않음');
    ev('window._localSaveFailHideUntil=0;save()'); assert.ok(bar());
  } finally { fixStorage(); }
});
test('다시 저장되면 경고 띠 자동 제거', () => {
  ev('save()'); assert.equal(bar(), null);
});
test('지금 Push: 실패하면 실패로 표시', async () => {
  breakStorage(); ev('save()'); 
  try {
    ev(`window.__gp=gistPushNow;gistPushNow=async function(){window._gistLastPushOk=false;};`);
    await bar().querySelector('[data-lsf-push]').onclick();
    assert.match(bar().textContent, /Push 실패/);
    ev(`gistPushNow=async function(){window._gistLastPushOk=true;};`);
    await bar().querySelector('[data-lsf-push]').onclick();
    assert.match(bar().textContent, /Push 완료/);
  } finally { ev('gistPushNow=window.__gp;'); fixStorage(); ev('save()'); }
});
