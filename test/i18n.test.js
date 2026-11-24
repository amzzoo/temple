import { test } from 'node:test';
import assert from 'node:assert/strict';
import { I18N, personName } from '../public/i18n.js';
import { NAME_ADJ, NAME_NOUN } from '../shared/rules.js';

const ph = (s) => (typeof s === 'string' ? (s.match(/\{[a-z]+\}/g) || []).sort().join(',') : 'array:' + s.length);

test('每种语言的词条与简体中文一致，占位符一致', () => {
  const base = I18N.zh;
  for (const [lang, dict] of Object.entries(I18N)) {
    for (const k of Object.keys(base)) {
      assert.ok(k in dict, `${lang} 缺少 ${k}`);
      if (k === 'sc') continue; // 时辰格式：中日用地支，其他语言只用时段
      assert.equal(ph(dict[k]), ph(base[k]), `${lang}.${k} 的占位符不一致`);
    }
    for (const k of Object.keys(dict)) assert.ok(k in base, `${lang} 多了 ${k}`);
    assert.equal(dict.parts.length, 9, `${lang}.parts 要有 9 个时段`);
    assert.match(dict.sc, /\{d\}/, `${lang}.sc 要包含 {d}`);
  }
});

test('名字表：每种语言的形容词、名词数量和规则一致；组合出来的名字都不重复', () => {
  for (const [lang, dict] of Object.entries(I18N)) {
    assert.equal(dict.name_adj.length, NAME_ADJ, `${lang}.name_adj`);
    assert.equal(dict.name_noun.length, NAME_NOUN, `${lang}.name_noun`);
    assert.match(dict.name_fmt, /\{a\}/); assert.match(dict.name_fmt, /\{b\}/);
    const all = new Set();
    for (let n = 0; n < NAME_ADJ * NAME_NOUN; n++) all.add(personName(lang, n));
    assert.equal(all.size, NAME_ADJ * NAME_NOUN, `${lang} 有重复的名字`);
    for (const w of [...dict.name_adj, ...dict.name_noun]) assert.ok(w.trim() && w === w.trim(), `${lang}: "${w}"`);
  }
});

test('文案里没有可执行的 HTML（只允许 <br>）', () => {
  for (const [lang, dict] of Object.entries(I18N)) {
    for (const [k, v] of Object.entries(dict)) {
      if (typeof v !== 'string') continue;
      assert.equal(v.replace(/<br>/g, '').includes('<'), false, `${lang}.${k}`);
    }
  }
});
