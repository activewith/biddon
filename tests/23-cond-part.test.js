// 2026-12-10: 업체등록 공종별 참가여부 — 참여/조건부(추정가격 N억 미만/이상 불가)
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./helpers/load-app');
const { window: w } = loadApp();
const ev = (s) => w.eval(s);
const base = {is자사:false,지역:'대전',공사업종:'전기',공사업등록일:'2010-01-01',부채비율:40,유동비율:200,시평액:5000000000,실적5:3000000000,일자리가점:0};
const co = (o) => Object.assign({}, base, o);

test('condPartBlocked: 20억 미만 불가 / 이상 불가', () => {
  ev(`state.bid=Object.assign(defaultBidObj(),{적격기준:'조달청',공종:'전기',추정가격:1500000000,기초금액:1650000000});`);
  const c = JSON.stringify(co({조건부참여:{전기:{억:20,구분:'미만'}}}));
  assert.equal(ev(`condPartBlocked(${c},'전기',calcBid())`), '20억 미만 불가');
  ev(`state.bid.추정가격=2500000000;`);
  assert.equal(ev(`condPartBlocked(${c},'전기',calcBid())`), null);
  const c2 = JSON.stringify(co({조건부참여:{전기:{억:20,구분:'이상'}}}));
  assert.equal(ev(`condPartBlocked(${c2},'전기',calcBid())`), '20억 이상 불가');
  assert.equal(ev(`condPartBlocked(${c2},'통신',calcBid())`), null);
});
test('조합 업체선택: 조건 해당 업체는 ==== 아래 [20억 미만 불가]로', () => {
  ev(`state.bid=Object.assign(defaultBidObj(),{적격기준:'조달청',공종:'전기',추정가격:1500000000,기초금액:1650000000,업계평균부채비율:100,업계평균유동비율:100,최소지분율:10,지역선택:['대전'],지역의무지분:30});`);
  ev(`state.db=${JSON.stringify([co({업체명:'조건사',실적5:500000000,조건부참여:{전기:{억:20,구분:'미만'}}}), co({업체명:'일반사',실적5:500000000})])};`);
  const html = ev(`buildTypeCompanyOptions('지역','',calcBid(),null,null)`);
  const sep = html.indexOf('================');
  assert.ok(sep > 0);
  const pos = html.indexOf('조건사');
  assert.ok(pos > sep, '구분선 아래');
  assert.match(html, /조건사[^<]*\[20억 미만 불가\]/);
  assert.ok(html.indexOf('일반사') < sep);
  // 추정가격이 조건 밖이면 정상 목록
  ev(`state.bid.추정가격=2500000000;state.bid.기초금액=2750000000;`);
  const html2 = ev(`buildTypeCompanyOptions('지역','',calcBid(),null,null)`);
  assert.doesNotMatch(html2, /불가\]/);
});
test('업체등록 모달: 참가여부 드롭다운 + 조건부 표시, 저장값', () => {
  ev(`state.db=${JSON.stringify([co({업체명:'조건사',공사업종:'전기통신',_공종수동설정:true,조건부참여:{전기:{억:20,구분:'미만'}}})])};`);
  ev('canManageCompanyDB=function(){return true;}');
  ev(`openCompanyModal(0)`);
  const sel = w.document.getElementById('m-part-전기');
  assert.ok(sel);
  assert.equal(sel.value, '조건부');
  assert.equal(w.document.getElementById('m-part-통신').value, '참여');
  assert.equal(w.document.getElementById('m-part-소방').value, '');
  assert.match(w.document.getElementById('m-cond-전기').textContent, /20억 미만 불가/);
  assert.deepEqual(JSON.parse(ev(`JSON.stringify(_readPartConds())`)), {전기:{억:20,구분:'미만'}});
  // 조건부 선택 → 팝업 확인
  w.document.getElementById('m-part-소방').value='조건부'; w.document.getElementById('m-part-소방').dispatchEvent(new w.Event('change'));
  w.document.getElementById('cp-eok').value='30'; w.document.getElementById('cp-dir').value='이상'; w.document.getElementById('cp-ok').click();
  assert.equal(w.document.getElementById('m-chk-소방').checked, true);
  assert.match(w.document.getElementById('m-cond-소방').textContent, /30억 이상 불가/);
  w.document.getElementById('m-part-소방').value=''; w.document.getElementById('m-part-소방').dispatchEvent(new w.Event('change'));
  assert.equal(w.document.getElementById('m-chk-소방').checked, false);
  sel.value = '참여'; sel.dispatchEvent(new w.Event('change'));
  assert.equal(ev(`_readPartConds()`), null);
  ev(`MODAL_ROOT.innerHTML=''`);
});
