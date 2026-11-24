import { test } from 'node:test';
import assert from 'node:assert/strict';
import './_browser-paths.js';
import { ACTIONS } from '../shared/rules.js';

const { parseCommand, aliases, COMMANDS, DEFAULT_KEYS, keyMap, actionForKey } = await import('../public/commands.js');
const { I18N, LANGS } = await import('../public/i18n.js');

test('动作表：每个动作都有 ui（图标、默认快捷键 1–9、英文斜杠命令），快捷键不重复', () => {
  for (const [a, r] of Object.entries(ACTIONS)) {
    assert.ok(r.ui && r.ui.icon && r.ui.slash.length, `${a} 缺少 ui`);
  }
  const keys = Object.values(DEFAULT_KEYS);
  assert.equal(new Set(keys).size, keys.length);
  for (const k of keys) assert.match(k, /^[0-9]$/);
  assert.ok(COMMANDS.sit, '静坐也有快捷键和命令');
});

test('斜杠命令：每种语言自己的别名和英文命令都能用；别名在同一种语言里不重复', () => {
  for (const lang of LANGS) {
    const seen = new Map();
    for (const a of [...Object.keys(COMMANDS), 'help', 'key']) {
      const list = aliases(lang, a);
      assert.ok(list.length, `${lang} 的 ${a} 没有别名`);
      for (const w of list) {
        assert.ok(!seen.has(w), `${lang}：/${w} 同时是 ${seen.get(w)} 和 ${a}`);
        seen.set(w, a);
      }
    }
    for (const a of Object.keys(COMMANDS)) {
      for (const w of aliases(lang, a)) assert.deepEqual(parseCommand('/' + w, lang), { a }, `${lang} /${w}`);
      assert.deepEqual(parseCommand('/' + COMMANDS[a].slash[0], lang), { a }); // 英文在任何语言都能用
    }
  }
  assert.deepEqual(parseCommand('/鞠躬', 'zh'), { a: 'bow' });
  assert.deepEqual(parseCommand('／ 鞠躬 ', 'zh'), { a: 'bow' }); // 全角斜杠、多余空格
  assert.deepEqual(parseCommand('/お辞儀', 'ja'), { a: 'bow' });
  assert.deepEqual(parseCommand('/ไหว้', 'th'), { a: 'bow' });
  assert.deepEqual(parseCommand('/Cúi  Chào', 'vi'), { a: 'bow' });
  assert.deepEqual(parseCommand('/BOW', 'ko'), { a: 'bow' });
  assert.deepEqual(parseCommand('/帮助', 'zh'), { a: 'help' });
});

test('这里不能聊天：不是 / 开头的一律拒绝；不认识的命令也拒绝', () => {
  for (const s of ['你好', 'hello /bow', '', '  ', 'bow', 'http://x.example/']) assert.deepEqual(parseCommand(s, 'zh'), { error: 'chat' }, s);
  assert.equal(parseCommand('/你好啊', 'zh').error, 'unknown');
  assert.equal(parseCommand('/' + 'x'.repeat(100), 'en').c.length, 20); // 回显也有长度上限
  assert.equal(parseCommand('/', 'en').error, 'unknown');
});

test('快捷键：/key 改键，存在本机；同一个键只给一个动作；非法的键被拒绝', () => {
  assert.deepEqual(parseCommand('/key bow g', 'en'), { a: 'key', target: 'bow', key: 'g' });
  assert.deepEqual(parseCommand('/快捷键 鞠躬 G', 'zh'), { a: 'key', target: 'bow', key: 'g' });
  assert.deepEqual(parseCommand('/phím tắt cúi chào 0', 'vi'), { a: 'key', target: 'bow', key: '0' });
  assert.equal(parseCommand('/key bow //', 'en').error, 'badkey');
  assert.equal(parseCommand('/key bow', 'en').error, 'badkey');
  assert.equal(parseCommand('/key fly 3', 'en').error, 'unknown');
  const map = keyMap({ bow: '1', toString: '2', incense: '!!' });
  assert.equal(actionForKey(map, '1'), 'bow');
  assert.equal(map.incense, ''); // 1 被鞠躬拿走了，上香暂时没有快捷键
  assert.equal(actionForKey(map, '2'), 'bell'); // 原型链上的名字被忽略
  assert.equal(actionForKey(keyMap({}), '6'), 'bow');
  assert.equal(actionForKey(keyMap({}), 'x'), null);
});

test('新词条齐全：每种语言都有每个命令的别名', () => {
  for (const lang of LANGS) for (const a of [...Object.keys(COMMANDS), 'help', 'key']) assert.ok(I18N[lang]['sl_' + a], `${lang}.sl_${a}`);
});
