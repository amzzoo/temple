// 《妙法蓮華經》（鳩摩羅什譯，大正藏 T09 No. 262）全文 → 讲堂字幕用的文字（#76）
// 用法：node scripts/lotus-text.mjs <CBETA 的 T09n0262.xml> <输出目录> [xml-p5 的提交编号]
//   原文来自 CBETA（https://github.com/cbeta-org/xml-p5 的 T/T09/T09n0262.xml）。
//   CBETA 的条件："Available for non-commercial use when distributed with this header intact."
//   所以输出目录里一并写出原文的 teiHeader（cbeta-header.xml），不改一个字。
// 规则：
//   只取 28 品（cb:div type="pin"）；卷首的御製序、弘傳序和附文不是羅什譯文，不取
//   校勘取 <lem>，不取 <rdg>；不取 <note>（含陀羅尼的小字音注）、卷名（cb:juan）、譯者行（byline）
//   多语对照（cb:tt）只取 zh-Hant；缺字（<g>）照原文的字，私用区的字换成 normal_unicode，没有就用组字式
//   句子照原文的标点切：。！？；之后切；太长的再在，、：之后切，字幕一次一行
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const MAX = 28; // 一条字幕最多几个字（不含标点）

export function parse(xml) {
  const head = xml.slice(0, xml.indexOf('<text'));
  const header = xml.match(/<teiHeader[\s\S]*?<\/teiHeader>/)?.[0];
  if (!header) throw new Error('找不到 teiHeader');
  const chars = new Map();
  for (const m of head.matchAll(/<char xml:id="([^"]+)">([\s\S]*?)<\/char>/g)) {
    const nu = m[2].match(/<mapping type="normal_unicode">U\+([0-9A-F]+)<\/mapping>/);
    const comp = m[2].match(/<localName>composition<\/localName>\s*<value>([^<]*)<\/value>/);
    chars.set(m[1], nu ? String.fromCodePoint(parseInt(nu[1], 16)) : comp ? comp[1] : null);
  }
  const ent = (t) => t.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');
  const pua = (c) => { const n = c.codePointAt(0); return (n >= 0xe000 && n <= 0xf8ff) || n >= 0xf0000; };
  const SKIP = new Set(['note', 'rdg', 'cb:juan', 'byline', 'cb:mulu', 'cb:docNumber', 'back', 'trailer', 'cb:jhead']);
  const body = xml.slice(xml.indexOf('<text'), xml.lastIndexOf('</text>') + 7);
  const chapters = [];
  let stack = [], skip = 0, ch = null, inHead = false, g = null;
  const tok = /<(\/?)([\w:]+)((?:\s+[\w:.-]+="[^"]*")*)\s*(\/?)>|([^<]+)/g;
  for (let m; (m = tok.exec(body));) {
    const [, close, name, attrs, self, text] = m;
    if (text !== undefined) {
      if (skip || !ch) continue;
      let t = ent(text).replace(/[ \t\r\n]+/g, ''); // 只拿掉换行和半形空白：陀羅尼的字之间是全形空白（　），要留着
      if (g) { t = [...t].map((c) => (pua(c) ? chars.get(g) ?? c : c)).join(''); }
      if (inHead) ch.title += t; else ch.text += t;
      continue;
    }
    const attr = (k) => attrs.match(new RegExp(`${k}="([^"]*)"`))?.[1];
    if (self) continue;
    if (!close) {
      let s = SKIP.has(name) || (name === 'cb:div' && ['w', 'xu'].includes(attr('type')));
      if (name === 'cb:t' && attr('xml:lang') !== 'zh-Hant') s = true;
      if (name === 'cb:div' && attr('type') === 'pin') { ch = { title: '', text: '' }; chapters.push(ch); }
      if (name === 'head' && ch && !skip && !ch.title) inHead = true;
      if (name === 'g') g = attr('ref')?.slice(1);
      stack.push({ name, s, gap: name === 'note' && attr('place') === 'inline' }); // 陀羅尼的字之间常常只隔着小字的编号（一、二……），拿掉编号要留一个全形空白
      if (s) skip++;
    } else {
      const top = stack.pop();
      if (!top || top.name !== name) throw new Error(`标签对不上：${top?.name} / ${name}`);
      if (top.s) skip--;
      if (top.gap && !skip && ch && !inHead && !/[　，、：；。！？「」『』]$/.test(ch.text)) ch.text += '　';
      if (name === 'head') inHead = false;
      if (name === 'g') g = null;
      if (name === 'cb:div' && ch && stack.every((e) => e.name !== 'cb:div')) ch = null;
    }
  }
  if (stack.length) throw new Error('标签没有关完');
  // 新的一卷开头的品，标题前面带经名，拿掉
  return { header, chapters: chapters.map((c, i) => ({ n: i + 1, title: c.title.replace(/^妙法蓮華經/, ''), sentences: split(c.text.replace(/　+(?=[，、：；。！？」』]|$)/g, '')) })) };
}

// 句子：。！？；之后切（后面紧跟的」』一起带走）；太长的在，、：和全形空白（陀羅尼）之后再切
export function split(text) {
  const out = [];
  const close = /[」』]/;
  const cut = (s, marks) => {
    const parts = []; let cur = '';
    const a = [...s];
    for (let i = 0; i < a.length; i++) {
      cur += a[i];
      if (marks.test(a[i])) { while (i + 1 < a.length && close.test(a[i + 1])) cur += a[++i]; parts.push(cur); cur = ''; }
    }
    if (cur) parts.push(cur);
    return parts;
  };
  const len = (s) => [...s.replace(/[，、：；。！？「」『』　]/g, '')].length;
  for (const s of cut(text, /[。！？；]/)) {
    if (len(s) <= MAX) { out.push(s); continue; }
    let cur = '';
    for (const p of cut(s, /[，、：　]/)) { // 　：陀羅尼的字之间
      if (cur && len(cur + p) > MAX) { out.push(cur); cur = ''; }
      cur += p;
    }
    if (cur) out.push(cur);
  }
  return out;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const [src, dir, commit] = process.argv.slice(2);
  if (!src || !dir) { console.error('用法：node scripts/lotus-text.mjs <T09n0262.xml> <输出目录>'); process.exit(2); }
  const xml = fs.readFileSync(src, 'utf8');
  const { header, chapters } = parse(xml);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'cbeta-header.xml'), header + '\n');
  const out = {
    title: '妙法蓮華經', translator: '後秦龜茲國三藏法師鳩摩羅什譯', canon: 'T09 No. 262',
    source: 'CBETA 電子佛典（財團法人佛教電子佛典基金會）https://www.cbeta.org/ ，依 CBETA 的條件非營利使用，原文表頭見 cbeta-header.xml',
    from: { repo: 'https://github.com/cbeta-org/xml-p5', file: 'T/T09/T09n0262.xml', commit: commit || null, sha256: crypto.createHash('sha256').update(xml).digest('hex') },
    chapters,
  };
  fs.writeFileSync(path.join(dir, 'lotus-text.json'), JSON.stringify(out, null, 1) + '\n');
  const n = chapters.reduce((a, c) => a + c.sentences.length, 0), z = chapters.reduce((a, c) => a + c.sentences.join('').length, 0);
  console.log(`${chapters.length} 品、${n} 句、${z} 字（含标点）`);
}
