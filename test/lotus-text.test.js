// 《妙法蓮華經》字幕用文字（#76）：结构、来源表头、字幕长度，和切句规则
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { split, parse } from '../scripts/lotus-text.mjs';

const dir = new URL('../public/lecture-media/lotus/', import.meta.url);
const j = JSON.parse(fs.readFileSync(new URL('lotus-text.json', dir), 'utf8'));
const NUM = ['一', '二', '三', '四', '五', '六', '七', '八', '九', '十', '十一', '十二', '十三', '十四', '十五', '十六', '十七', '十八', '十九', '二十',
  '二十一', '二十二', '二十三', '二十四', '二十五', '二十六', '二十七', '二十八'];
const PUNCT = /[　，、：；。！？「」『』—]/g;

test('经文：28 品照顺序、标题对、字数是羅什譯本全文（约 69,000 字）', () => {
  assert.equal(j.chapters.length, 28);
  j.chapters.forEach((c, i) => { assert.equal(c.n, i + 1); assert.ok(c.title.endsWith(`品第${NUM[i]}`), c.title); assert.ok(!c.title.startsWith('妙法蓮華經')); });
  assert.equal(j.chapters[0].title, '序品第一');
  assert.equal(j.chapters[15].title, '如來壽量品第十六');
  assert.equal(j.chapters[24].title, '觀世音菩薩普門品第二十五');
  const han = [...j.chapters.flatMap((c) => c.sentences).join('').replace(PUNCT, '')].length;
  assert.ok(han > 68_000 && han < 70_500, `${han} 字`);
  assert.ok(j.chapters[0].sentences[0].startsWith('如是我聞'));
  assert.ok(j.chapters[15].sentences.some((s) => s.includes('自我得佛來')));
});

test('文字干净：没有私用区的字、没有拉丁字母和数字（校注、编号都拿掉了）、没有空的句子', () => {
  for (const c of j.chapters) for (const s of c.sentences) {
    assert.ok(s.length > 0);
    for (const ch of s) {
      const n = ch.codePointAt(0);
      assert.ok(!((n >= 0xe000 && n <= 0xf8ff) || n >= 0xf0000), `私用区：${s}`);
      assert.ok(!/[A-Za-z0-9<>&]/.test(ch), `${c.title}：${s}`);
    }
  }
});

test('字幕一次一行：最长 60 字以内，九成九在 40 字以内', () => {
  const lens = j.chapters.flatMap((c) => c.sentences).map((s) => [...s].length).sort((a, b) => a - b);
  assert.ok(lens.at(-1) <= 60, `最长 ${lens.at(-1)}`);
  assert.ok(lens[Math.floor(lens.length * 0.99)] <= 40);
});

test('来源：CBETA 的表头原样一起发布（"distributed with this header intact"），记下来源版本', () => {
  const h = fs.readFileSync(new URL('cbeta-header.xml', dir), 'utf8');
  assert.ok(h.startsWith('<teiHeader>') && h.trimEnd().endsWith('</teiHeader>'));
  assert.match(h, /Available for non-commercial use when distributed with this header intact\./);
  assert.match(h, /No\. 262 妙法蓮華經/);
  assert.match(j.source, /CBETA/);
  assert.match(j.from.sha256, /^[0-9a-f]{64}$/);
  assert.match(j.from.commit, /^[0-9a-f]{40}$/);
});

test('切句：。！？；之后切、」跟着前一句；太长的在，、：和全形空白之后切', () => {
  assert.deepEqual(split('如是我聞：一時，佛住王舍城。'), ['如是我聞：一時，佛住王舍城。']);
  assert.deepEqual(split('佛告藥王：「善哉！」於汝意云何？'), ['佛告藥王：「善哉！」', '於汝意云何？']);
  const long = '一二三四五六七八九十，'.repeat(5) + '終。';
  const parts = split(long);
  assert.ok(parts.length > 1 && parts.every((p) => [...p.replace(PUNCT, '')].length <= 28), parts.join('|'));
  assert.equal(parts.join(''), long, '切开不丢字');
  const dharani = Array.from({ length: 20 }, () => '安爾').join('　') + '。';
  assert.ok(split(dharani).length > 1, '陀羅尼在全形空白切');
});

test('解析：取 <lem> 不取 <rdg>、不取 <note>；私用区的缺字照表头换成通用字；小字编号的位置留全形空白', () => {
  const xml = `<TEI><teiHeader><encodingDesc><charDecl><char xml:id="CB00144"><charProp><localName>composition</localName><value>[少/免]</value></charProp><mapping type="normal_unicode">U+3779</mapping></char></charDecl></encodingDesc></teiHeader>
<text><body><cb:div type="xu"><p>序文不取。</p></cb:div><cb:div type="pin"><cb:mulu type="品">1 序品</cb:mulu><head>妙法蓮華經序品第一</head>
<p>如是<app><lem>我</lem><rdg>吾</rdg></app>聞<note place="inline">注</note>阿<g ref="#CB00144">\u{F0090}</g>樓。</p></cb:div></body></text></TEI>`;
  const { header, chapters } = parse(xml);
  assert.match(header, /^<teiHeader>/);
  assert.equal(chapters.length, 1);
  assert.equal(chapters[0].title, '序品第一');
  assert.deepEqual(chapters[0].sentences, ['如是我聞　阿㝹樓。']);
});

test('读音表：每行 词、拼音（带声调数字）、说明；拼音个数等于字数；词不重复', () => {
  const rows = fs.readFileSync(new URL('../scripts/lotus-readings.tsv', import.meta.url), 'utf8').split('\n').filter((l) => l.trim() && !l.startsWith('#'));
  assert.ok(rows.length >= 10);
  const seen = new Set();
  for (const r of rows) {
    const [word, py, note] = r.split('\t');
    assert.ok(word && py && note, r);
    const syl = py.split(' ');
    assert.ok(syl.every((s) => /^[a-zü]+[1-5]$/.test(s)), r);
    assert.equal(syl.length, [...word].length, r);
    assert.ok(!seen.has(word), `重复：${word}`); seen.add(word);
  }
});
