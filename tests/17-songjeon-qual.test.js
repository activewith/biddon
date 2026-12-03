// 2026-12-03: LH 하남교산 송전선로 임시이설공사(2604339) — 입찰참가자격(가공송전 복도체 이상) / 공동계약(구성원 전원 각각 자격) 추출
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { loadApp } = require('./helpers/load-app');

const { window: w } = loadApp();
const ex = (s) => { w.__s = s; return w.eval('extractBidFields(__s)'); };
const T = fs.readFileSync(path.join(__dirname, 'fixtures/lh-hanam-songjeon-2026-12.txt'), 'utf8');

test('송전자격: 가공 송전선로 건설공사(복도체 이상) → C급(복도체) 이상', () => {
  assert.strictEqual(ex(T).송전자격, 'C급(복도체) 이상');
});
test('송전자격: 6도체/4도체/단도체 매핑', () => {
  assert.strictEqual(ex('가공송전선로 건설공사(6도체 이상) 적격업체').송전자격, 'A급(6도체) 이상');
  assert.strictEqual(ex('가공 송전선로 건설공사(4도체 이상) 적격업체').송전자격, 'B급(4도체) 이상');
  assert.strictEqual(ex('가공송전선로 건설공사(단도체) 적격업체').송전자격, 'D급(단도체)');
  assert.strictEqual(ex('지중송전선로 공사').송전자격, undefined);
});
test('전원자격: 구성원 전원 가·나목 각각 보유', () => {
  assert.strictEqual(ex(T).전원자격, '구성원 전원 각각 보유 (가·나목)');
});
test('등급 비교: A가 가장 높음', () => {
  assert.strictEqual(w.eval("songjeonOK('A','C')"), true);
  assert.strictEqual(w.eval("songjeonOK('D','C')"), false);
  assert.strictEqual(w.eval("songjeonOK('','C')"), false);
  assert.strictEqual(w.eval("parseSongjeonReq('C급(복도체) 이상')"), 'C');
});
