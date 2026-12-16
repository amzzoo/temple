import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SETTINGS, validate, effective, actionsFrom, browserCfg, settingOf } from '../shared/settings.js';
import { ACTIONS, SEATS } from '../shared/rules.js';

test('设定表：每行都有名字、类型、默认值、范围、说明、分组；名字不重复；默认值在范围内', () => {
  const keys = new Set();
  for (const s of SETTINGS) {
    assert.ok(s.key && !keys.has(s.key), `重复或没有名字：${s.key}`); keys.add(s.key);
    assert.ok(['int', 'num'].includes(s.type), `${s.key} 类型`);
    assert.equal(typeof s.def, 'number', `${s.key} 默认值`);
    assert.ok(s.above ? s.def > s.min : s.def >= s.min, `${s.key} 默认值 ${s.def} 不够大（最小 ${s.min}）`);
    const clockAndModes = { 'lecture.hourUtc':23, 'lecture.minuteUtc':59, 'lecture.mode':1, 'lecture.enabled':1, 'lecture.dais':2, 'near.dist1Pct':100, 'near.dist2Pct':100, 'near.dist3Pct':100, 'move.mode':2, 'join.auto':1, avatars:2 }; // 时钟、开关、百分比、现有的人物款数（#168）本来就有范围，不是人为上限
    if (s.key in clockAndModes) { assert.equal(s.max, clockAndModes[s.key]); assert.ok(s.def <= s.max); }
    else assert.equal('max' in s, false, `${s.key} 不设人为上限（维护者决定，#43）`);
    if (s.type === 'int') assert.ok(Number.isInteger(s.def) && Number.isInteger(s.min), `${s.key} 要是整数`);
    assert.ok(s.label && s.group, `${s.key} 要有说明和分组`);
  }
  assert.equal(settingOf('seats').def, SEATS);
  // 每个有冷却的动作都能在后台改冷却
  for (const [a, r] of Object.entries(ACTIONS)) if (r.cooldown) assert.ok(keys.has(`${a}.cooldown`), `${a}.cooldown`);
});

test('检查：类型、整数、范围、没有这个设定、几个设定之间的关系都会挡下来；和默认值一样的也照存（#49）', () => {
  assert.deepEqual(validate({ seats: 'abc' }).errors, { seats: '要是数字' });
  assert.deepEqual(validate({ seats: 12.5 }).errors, { seats: '要是整数' });
  assert.match(validate({ seats: 0 }).errors.seats, /≥ 1/);
  assert.equal(validate({ seats: 999 }).ok, true, '没有上限（维护者决定，#43）');
  assert.equal(validate({ 'gassho.cooldown': 0 }).ok, true, '冷却可以是 0');
  assert.match(validate({ 'bow.reach': 0 }).errors['bow.reach'], /> 0/);
  assert.equal(validate({ 'bow.reach': 0.01 }).ok, true);
  assert.deepEqual(validate({ nope: 1 }).errors, { nope: '没有这个设定' });
  assert.equal(validate(null).ok, false);
  assert.equal(validate([1]).ok, false);
  assert.ok(validate({ 'near.k': 90 }).errors['near.exit'], 'exit 要 ≥ k');
  assert.ok(validate({ 'near.max': 10 }).errors['near.max'], 'max 要 ≥ exit');
  const ok = validate({ seats: '30', 'bow.reach': 5.5, 'gassho.cooldown': ACTIONS.gassho.cooldown });
  assert.equal(ok.ok, true);
  assert.deepEqual(ok.values, { seats: 30, 'bow.reach': 5.5, 'gassho.cooldown': ACTIONS.gassho.cooldown }, '字符串数字会转成数字；明确存的默认值也留着');
  assert.equal(validate({ 'bow.reach': 4.5 }).ok, true, 'num 可以有小数');
  // 关系照"重启后会是多少"检查：没送的用 base（环境变量）
  assert.ok(validate({ 'near.max': 5 }, { 'near.k': 3, 'near.exit': 6 }).errors['near.max'], 'max 5 < 环境变量的 exit 6');
  assert.equal(validate({ 'near.max': 7 }, { 'near.k': 3, 'near.exit': 6 }).ok, true);
});

test('读回存档：不对的值不用（用默认值）并说明；关系不对时兴趣范围整组用默认', () => {
  const e = effective({ seats: 20, maxPerIp: -1, nope: 3 });
  assert.equal(e.values.seats, 20);
  assert.equal(e.values.maxPerIp, settingOf('maxPerIp').def);
  assert.ok(e.problems.maxPerIp && e.problems.nope);
  const bad = effective({ 'near.k': 90, 'near.exit': 80 });
  assert.equal(bad.values['near.k'], settingOf('near.k').def);
  assert.equal(bad.values['near.exit'], settingOf('near.exit').def);
  assert.equal('near.k' in bad.saved, false, '关系不对的这一组不算"会用的存档值"（#50）');
  assert.deepEqual(effective(null).problems, {});
});

test('动作表：换上改过的数字，不改原来的规则表；只把画面要用的发给浏览器', () => {
  const v = effective({ 'bow.cooldown': 9000, 'bow.reach': 6, 'lamp.slots': 5, 'bell.roomCooldown': 1000 }).values;
  const a = actionsFrom(v);
  assert.equal(a.bow.cooldown, 9000); assert.equal(a.bow.reach, 6); assert.equal(a.lamp.slots, 5); assert.equal(a.bell.roomCooldown, 1000);
  assert.equal(a.bow.pairCooldown, ACTIONS.bow.pairCooldown, '没有设定的字段照旧');
  assert.equal(ACTIONS.bow.cooldown, 4000, '原来的规则表不变');
  const b = browserCfg(v);
  assert.equal(b['bow.cooldown'], 9000); assert.equal(b['bow.reach'], 6); assert.equal(b.seats, SEATS);
  assert.equal(b['night.minutes'], 5); // 夜晚几分钟过完（temple-front#146）：画面要用，马上生效
  assert.equal('lamp.slots' in b, false); assert.equal('maxPerIp' in b, false);
});

test('夜晚几分钟过完：0（不缩短）和小数都可以，负数挡下来；马上生效、不用重启（temple-front#146）', () => {
  const s = settingOf('night.minutes');
  assert.ok(s.live && s.browser);
  for (const v of [0, 2.5, 60]) assert.equal(validate({ 'night.minutes': v }).values['night.minutes'], v);
  assert.ok(validate({ 'night.minutes': -1 }).errors['night.minutes']);
});

test('雾多浓、晚上灯光多亮：0 和小数都可以，负数挡下来；画面要用，马上生效、不用重启（temple-front#146）', () => {
  for (const [key, def] of [['scene.mist', 1.1], ['scene.lamps', 1]]) {
    const s = settingOf(key);
    assert.ok(s.live && s.browser && s.def === def, key);
    for (const v of [0, 0.5, 3]) assert.equal(validate({ [key]: v }).values[key], v);
    assert.ok(validate({ [key]: -1 }).errors[key]);
  }
});
