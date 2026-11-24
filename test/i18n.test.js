import { test } from 'node:test';
import assert from 'node:assert/strict';
import { I18N } from '../public/i18n.js';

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

test('文案里没有可执行的 HTML（只允许 <br>）', () => {
  for (const [lang, dict] of Object.entries(I18N)) {
    for (const [k, v] of Object.entries(dict)) {
      if (typeof v !== 'string') continue;
      assert.equal(v.replace(/<br>/g, '').includes('<'), false, `${lang}.${k}`);
    }
  }
});
