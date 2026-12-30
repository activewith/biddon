// 2026-12-30: 공고문 파일 읽기(HWP·HWPX·PDF) — 시험용 HWP/HWPX를 코드로 만들어 판독기와 원문 보완 항목을 검사
const test = require('node:test');
const assert = require('node:assert/strict');
const zlib = require('node:zlib');
const { loadApp, plain } = require('./helpers/load-app');
const { window: w } = loadApp();
const ev = (s) => w.eval(s);
const u8 = (b) => new w.Uint8Array(b);
const file = (name, b) => ({ name, size: b.length, arrayBuffer: async () => u8(b).buffer });

// ── 시험 파일 만들기 ──
const rec = (tag, lv, d) => { const h = Buffer.alloc(4); h.writeUInt32LE((tag | (lv << 10) | (d.length << 20)) >>> 0); return Buffer.concat([h, d]); };
const txt = (lv, s) => rec(67, lv, Buffer.from(s + '\r', 'utf16le'));
const cell = (lv, r, c) => { const d = Buffer.alloc(46); d.writeUInt16LE(c, 8); d.writeUInt16LE(r, 10); return rec(72, lv, d); };
const table = (rows) => [rec(71, 1, Buffer.from(" lbt")), rec(77, 2, Buffer.alloc(20)), ...rows.flatMap((row, r) => row.flatMap((s, c) => [cell(2, r, c), txt(3, s)]))];
function cfb(streams) { // 512바이트 섹터, 모두 일반 FAT(미니 스트림 없음)
  const dirs = [['Root Entry', 5, 1], ['FileHeader', 2, 2], ['BodyText', 1, -1, 3], ['Section0', 2, -1]];
  const datas = [streams.FileHeader, streams.Section0]; const fat = [0xFFFFFFFD, 0xFFFFFFFE]; const body = []; const at = [];
  datas.forEach((d) => { const n = Math.max(1, Math.ceil(d.length / 512)); at.push([fat.length, d.length]); for (let i = 0; i < n; i++) fat.push(i === n - 1 ? 0xFFFFFFFE : fat.length + 1); body.push(Buffer.concat([d, Buffer.alloc(n * 512 - d.length)])); });
  const dir = Buffer.alloc(512, 0);
  dirs.forEach(([nm, ty, right, child], i) => { const o = i * 128; dir.write(nm, o, 'utf16le'); dir.writeUInt16LE(nm.length * 2 + 2, o + 64); dir[o + 66] = ty; dir.writeInt32LE(-1, o + 68); dir.writeInt32LE(i === 1 ? 2 : -1, o + 72); dir.writeInt32LE(i === 0 ? 1 : (child || -1), o + 76); dir.writeInt32LE(i === 0 ? -2 : 0, o + 116); });
  dir.writeUInt32LE(at[0][0], 128 + 116); dir.writeUInt32LE(at[0][1], 128 + 120); dir.writeUInt32LE(at[1][0], 384 + 116); dir.writeUInt32LE(at[1][1], 384 + 120);
  const h = Buffer.alloc(512, 0xFF); Buffer.from('D0CF11E0A1B11AE1', 'hex').copy(h); h.fill(0, 8, 76); h.writeUInt16LE(9, 30); h.writeUInt16LE(6, 32); h.writeUInt32LE(1, 44); h.writeUInt32LE(1, 48); h.writeUInt32LE(0, 56); h.writeInt32LE(-2, 60); h.writeInt32LE(-2, 68); h.writeUInt32LE(0, 76);
  const f = Buffer.alloc(512, 0xFF); fat.forEach((x, i) => f.writeUInt32LE(x >>> 0, i * 4));
  return Buffer.concat([h, f, dir, ...body]);
}
function hwp(recs, flags = 1) {
  const fh = Buffer.alloc(256); fh.write('HWP Document File'); fh.writeUInt32LE(flags, 36);
  const s = Buffer.concat(recs); return cfb({ FileHeader: fh, Section0: flags & 1 ? Buffer.concat([zlib.deflateRawSync(s), Buffer.from([1, 2, 3, 4])]) : s });
}
function zip(files) {
  const L = [], C = []; let o = 0;
  Object.entries(files).forEach(([n, s]) => { const nb = Buffer.from(n), d = zlib.deflateRawSync(Buffer.from(s)); const h = Buffer.alloc(30); h.writeUInt32LE(0x04034b50); h.writeUInt16LE(8, 8); h.writeUInt32LE(d.length, 18); h.writeUInt16LE(nb.length, 26);
    const c = Buffer.alloc(46); c.writeUInt32LE(0x02014b50); c.writeUInt16LE(8, 10); c.writeUInt32LE(d.length, 20); c.writeUInt16LE(nb.length, 28); c.writeUInt32LE(o, 42); L.push(h, nb, d); C.push(c, nb); o += 30 + nb.length + d.length; });
  const cd = Buffer.concat(C), e = Buffer.alloc(22); e.writeUInt32LE(0x06054b50); e.writeUInt16LE(Object.keys(files).length, 10); e.writeUInt32LE(cd.length, 12); e.writeUInt32LE(o, 16);
  return Buffer.concat([...L, cd, e]);
}
const LONG = '이 공사는 지방자치단체 입찰시 낙찰자 결정기준이 적용되는 전기공사로서 공고문 내용을 숙지하여야 합니다.';
const NOTICE = [txt(1, '공사 입찰 공고'), ...table([['공 사 명', '공사기간', '입찰서 제출기간'], ['시험초 전기설비 개선공사', '착공일로부터 90일', '2026.12.30. 11:00 ~ 2027.1.4. 11:00']]),
  txt(1, ' 나. 추정가격 : '), ...table([['1,000,000,000원']]), ...table([['기 초 금 액', '부가가치세'], ['1,100,000,000원', '100,000,000원']]), txt(1, LONG), txt(1, ' 공동수급협정서 제출'), txt(1, '  - 제출기한 : 2027.1.3. 18:00까지')];

test('inflateRaw: zlib 결과와 같음(고정·동적·무압축, 뒤에 여분 바이트)', () => {
  const src = Buffer.from(Array.from({ length: 5000 }, (_, i) => '전기공사 ' + (i * 7919 % 1000)).join('\n'));
  for (const o of [{ level: 9 }, { level: 0 }, { strategy: zlib.constants.Z_FIXED }]) {
    w.__b = u8(Buffer.concat([zlib.deflateRawSync(src, o), Buffer.from([0, 1, 2])]));
    assert.ok(Buffer.from(ev('inflateRaw(__b)')).equals(src));
  }
  w.__b = u8(zlib.deflateRawSync(src).subarray(0, 100)); assert.throws(() => ev('inflateRaw(__b)'), /끊겼/);
});
test('HWP: 표는 행마다 한 줄(탭), 금액 상자는 앞줄에 이어짐, 압축·무압축', async () => {
  for (const fl of [1, 0]) {
    w.__f = file('a.hwp', hwp(NOTICE, fl)); const t = await ev('readNoticeFile(__f)');
    assert.match(t, /공 사 명\t공사기간\t입찰서 제출기간\n시험초 전기설비 개선공사\t착공일로부터 90일/);
    assert.match(t, /추정가격 : 1,000,000,000원/);
  }
});
test('HWP → 분석: 공사명·금액·협정마감일', async () => {
  w.__f = [file('공고문.hwp', hwp(NOTICE))]; w.__t = await ev('readNoticeFiles(__f,function(){})');
  const r = plain(ev('extractBidFields(__t)'));
  assert.equal(r.공사명, '시험초 전기설비 개선공사'); assert.equal(r.추정가격, 1e9); assert.equal(r.기초금액, 1.1e9); assert.equal(r.협정마감일_YMD, '2027-01-03'); assert.ok(!r.공고번호);
});
test('암호 HWP·다른 형식·글자 없는 문서는 이유를 알리고 중단', async () => {
  const err = async (n, b) => { w.__f = file(n, b); try { await ev('readNoticeFile(__f)'); } catch (e) { return e; } return {}; };
  assert.equal((await err('a.hwp', hwp(NOTICE, 3))).code, 'locked');
  assert.match((await err('a.docx', Buffer.from('hello world'))).message, /HWP·HWPX·PDF/);
  assert.equal((await err('a.hwp', hwp([txt(1, '그림')]))).code, 'scan');
});
test('HWPX: 표·탭·줄바꿈·특수문자', async () => {
  const p = (x) => `<hp:p><hp:run><hp:t>${x}</hp:t></hp:run></hp:p>`; const tc = (r, c, x) => `<hp:tc><hp:subList>${p(x)}</hp:subList><hp:cellAddr colAddr="${c}" rowAddr="${r}"/></hp:tc>`;
  const x = `<?xml version="1.0"?><hs:sec xmlns:hs="s" xmlns:hp="p">${p('가&amp;나<hp:tab/>다<hp:lineBreak/>라')}<hp:p><hp:run><hp:t>표</hp:t><hp:tbl><hp:tr>${tc(0, 0, '기초금액')}${tc(0, 1, '추정가격')}</hp:tr><hp:tr>${tc(1, 0, '1,100원')}${tc(1, 1, '1,000원')}</hp:tr></hp:tbl></hp:run></hp:p>${p(LONG)}</hs:sec>`;
  w.__f = file('a.hwpx', zip({ mimetype: 'application/hwp+zip', 'Contents/section0.xml': x })); const t = await ev('readNoticeFile(__f)');
  assert.match(t, /가&나\t다\n라/); assert.match(t, /기초금액\t추정가격\n1,100원\t1,000원/);
});
test('PDF 줄 합치기: 오른쪽 끝에서 넘어간 문장은 잇고, 새 항목·표는 그대로, 겹친 글자 제거', () => {
  const it = (s, x, y, wd) => ({ str: s, transform: [10, 0, 0, 10, x, y], width: wd });
  w.__i = [it('가. 지역은 대전광역시, 세종특별자', 50, 700, 450), it('치시로 한다.', 60, 685, 80), it('나. 다음', 50, 670, 450), it('다. 항목', 50, 655, 50), it('합계', 50, 640, 20), it('100', 200, 640, 20), it('제목', 50, 620, 20), it('제목', 50.5, 620, 20)];
  assert.equal(ev('pdfLinesText(pdfPageLines(__i))'), '가. 지역은 대전광역시, 세종특별자치시로 한다.\n나. 다음\n다. 항목\n합계\t100\n제목');
});
function head(t, f) { w.__t = t; w.__n = f || ''; ev('state.bid=defaultBidObj()'); const h = ev('noticeFileHead(__t,__n)'); w.__t = h + t; return { h, r: plain(ev('extractBidFields(__t)')) }; }
test('원문 보완: A값은 합계 검산이 맞는 줄만, 투찰률·여러 지역', () => {
  const T = '지방자치단체 입찰시 낙찰자 결정기준\n국민연금 보험료\t국민건강 보험료\t퇴직공제\t안전\t합계\n30,125,795\t22,800,470\t14,587,227\t-\t67,513,492\n낙찰하한율 88.745%이상\n지역의무공동도급 대상으로 대전광역시, 충청남도에 본점을 둔 업체';
  const { r } = head(T); assert.equal(r.A값, 67513492); assert.equal(r.투찰률, 88.745); assert.deepEqual(r.지역선택, ['대전', '충남']);
  assert.ok(!/A값/.test(head(T.replace('67,513,492', '67,513,493')).h));
});
test('원문 보완: LH(표의 공고번호·마감일 전일·A금액·낙찰제외기준금액), 도로공사(투찰마감일)', () => {
  let r = head('한국토지주택공사\n공고번호\t공사명\t입찰서 제출\t개찰일시\t추정가격\n개시일시\t마감일시\n2604738\t화성어천 아파트 전기공사\t2027.01.11. 10:00\t2027.01.13. 14:00\t2027.01.13. 15:00\t9,386,876,000원\n공동수급협정서를 제출(입찰서 제출마감일 전일 18:00까지)\nA금액(가격점수제외금액) : 687,810,960원\n낙찰제외기준금액 : 8,640,193,313원').r;
  assert.equal(r.공고번호, '2604738'); assert.equal(r.공사명, '화성어천 아파트 전기공사'); assert.equal(r.협정마감일_YMD, '2027-01-12'); assert.equal(r.A값, 687810960); assert.equal(r.lh순공사원가, 8640193313);
  r = head('입찰공고 제202612443호\n한국도로공사\n공   사   명\t공사 구분\t공사 유형\n시흥지사 전기시설물 연간 유지보수공사\t기타 공사\t유지 보수\n입찰참가신청서 및 입찰서 제출기간 : 2026. 12. 22. 16:00 ~ 2027. 1. 7. 10:00\n공사현장 관할지역은 서울특별시, 인천광역시, 경기도이며').r;
  assert.equal(r.공고번호, '202612443'); assert.equal(r.공사명, '시흥지사 전기시설물 연간 유지보수공사'); assert.equal(r.협정마감일_YMD, '2027-01-07'); assert.deepEqual(r.지역선택, ['서울', '인천', '경기']);
});
test('원문 보완: 공사명이 없으면 파일 이름, 기관 문서번호는 공고번호로 쓰지 않음', () => {
  const { r } = head('구리남양주교육지원청 공고 제2026-443호\n지방자치단체 입찰시 낙찰자 결정기준', '공고문(일반)_금곡중 리모델링 전기공사.pdf');
  assert.equal(r.공사명, '금곡중 리모델링 전기공사'); assert.ok(!r.공고번호);
});
test('화면: 파일을 넣으면 입력칸에 채우고 [분석]은 사용자가 누름, 오류 표시', async () => {
  ev('openNoticeInputModal()'); const $ = (i) => w.document.getElementById(i);
  const put = async (f) => { Object.defineProperty($('m-notice-file'), 'files', { value: f, configurable: true }); $('m-notice-file').onchange(); await new Promise((r) => setTimeout(r, 50)); };
  await put([file('x.txt', Buffer.from('abc'))]); assert.match($('m-notice-status').textContent, /HWP·HWPX·PDF/); assert.equal($('m-paste-text').value, '');
  await put([file('적격심사기준.hwp', hwp([txt(1, '심사기준 ' + LONG)])), file('입찰공고문.hwp', hwp(NOTICE))]);
  const v = $('m-paste-text').value; assert.ok(v.indexOf('시험초') < v.indexOf('심사기준 이 공사')); assert.equal($('m-analyze-paste').disabled, false);
  $('m-analyze-paste').click(); assert.ok($('m-apply-pdf')); $('m-cancel').click();
});
