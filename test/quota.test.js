// scripts/quota/lib.mjs：量额度花在哪（#546）。同一个请求分几行写只算一次，子代理单独标，
// 起始日期之前的不算；归类用的是 Mod、hook 实际交的句子，那边改了字这里会红。
import { test } from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { classify, readRequests, weighted, ctxOf, family, points, lsq, loadRate, DEFAULT_RATE } from '../scripts/quota/lib.mjs';

const line = o => JSON.stringify(o);
const user = (ts, content, extra = {}) => line({ type: 'user', sessionId: 's1', timestamp: ts, message: { role: 'user', content }, ...extra });
const asst = (ts, id, usage, extra = {}) => line({ type: 'assistant', sessionId: 's1', timestamp: ts, effort: 'high', message: { id, model: 'claude-opus-5-5', usage }, ...extra });

function fixture() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'quota-test-'));
  const full = { input_tokens: 10, cache_read_input_tokens: 1000, cache_creation_input_tokens: 300, cache_creation: { ephemeral_1h_input_tokens: 200, ephemeral_5m_input_tokens: 100 } };
  fs.mkdirSync(path.join(root, 'projA', 's1', 'subagents'), { recursive: true });
  fs.writeFileSync(path.join(root, 'projA', 's1.jsonl'), [
    line({ type: 'agent-name', sessionId: 's1', agentName: '窗口甲' }),
    user('2026-12-01T00:00:00Z', '很早以前的一轮'),
    asst('2026-12-01T00:00:01Z', 'm0', { input_tokens: 1, output_tokens: 1 }),
    user('2026-12-05T00:00:00Z', 'The wake-sched plugin sent a message:\n待办档 C:/x/todo.txt 有能做的事'),
    asst('2026-12-05T00:00:01Z', 'm1', { ...full, output_tokens: 5 }),
    asst('2026-12-05T00:00:02Z', 'm1', { ...full, output_tokens: 50 }),
    user('2026-12-05T00:00:03Z', [{ type: 'tool_result', tool_use_id: 't1', content: 'ok' }]),
    asst('2026-12-05T00:00:04Z', 'm2', { input_tokens: 2, cache_creation_input_tokens: 300, output_tokens: 7 }),
    user('2026-12-05T00:10:00Z', 'This session is being continued from a previous conversation that ran out of context.'),
    asst('2026-12-05T00:10:01Z', 'm3', { input_tokens: 3, output_tokens: 9 }),
    line({ type: 'assistant', sessionId: 's1', timestamp: '2026-12-05T00:10:02Z', message: { id: 'm4', model: '<synthetic>', usage: { input_tokens: 0, output_tokens: 0 } } }),
    '这一行不是 JSON',
  ].join('\n'));
  fs.writeFileSync(path.join(root, 'projA', 's1', 'subagents', 'agent-a1.jsonl'), [
    user('2026-12-05T00:00:05Z', '查一下文档'),
    asst('2026-12-05T00:00:06Z', 'm9', { input_tokens: 4, output_tokens: 8 }, { isSidechain: true }),
  ].join('\n'));
  return root;
}

test('读会话记录：每个请求只算一次，起始日期之前的、合成的不算', () => {
  const root = fixture();
  try {
    const { requests, files } = readRequests(root, Date.parse('2026-12-02T00:00Z'));
    assert.strictEqual(files, 2);
    assert.deepStrictEqual(requests.map(r => r.id), ['m1', 'm2', 'm9', 'm3']);
    const [m1, m2, m9, m3] = requests;
    assert.strictEqual(m1.out, 50, '同一个 id 分几行写，留输出最大的那一行');
    assert.deepStrictEqual([m1.inp, m1.cw1h, m1.cw5m, m1.cr], [10, 200, 100, 1000]);
    assert.deepStrictEqual([m2.cw1h, m2.cw5m], [0, 300], '没有分 1 小时、5 分钟的旧记录，全算 5 分钟');
    assert.strictEqual(m1.name, '窗口甲');
    assert.strictEqual(m1.proj, 'projA');
    assert.strictEqual(m1.cls, 'Mod 交待办');
    assert.strictEqual(m2.cls, 'Mod 交待办', '工具结果不算新的一轮');
    assert.strictEqual(m2.tts, m1.tts);
    assert.strictEqual(m3.cls, '压缩续接');
    assert.deepStrictEqual([m1.sub, m9.sub], [false, true], '子代理单独标');
    assert.strictEqual(weighted(m1), 10 + 100 * 1.25 + 200 * 2 + 1000 * 0.1 + 50 * 5);
    assert.strictEqual(ctxOf(m1), 1310);
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});

test('这一轮是什么引起的：照提示开头归类', () => {
  const mod = 'The wake-sched plugin sent a message:\n';
  assert.strictEqual(classify(mod + '额度恢复了。上一轮结束时额度已经用完，可能被打断：先看交接档'), 'Mod resume（额度恢复）');
  assert.strictEqual(classify(mod + '刚清空上下文。先读交接档'), 'Mod boot（清空后交待办）');
  assert.strictEqual(classify(mod + '待办档 C:/x/todo.txt 有能做的事'), 'Mod 交待办');
  assert.strictEqual(classify(mod + '别的话'), 'Mod 其他');
  assert.strictEqual(classify('【Mod 换版重开，#547】Mod 调度换成 547-bgwait'), 'Mod 换版重开');
  assert.strictEqual(classify('<task-notification>\n<task-id>x</task-id>'), '后台命令做完的通知');
  assert.strictEqual(classify('<command-name>/clear</command-name>'), '/clear');
  assert.strictEqual(classify('This session is being continued from a previous conversation'), '压缩续接');
  assert.strictEqual(classify('你看看这几天运行mod等新系统的效果'), '人打的字 / 其他');
  assert.strictEqual(classify('  '), '空');
});

test('模型归类、倍数、估的点', () => {
  assert.deepStrictEqual(['claude-fable-5-2', 'claude-opus-5-5', 'claude-haiku-5-5', 'claude-sonnet-5-5'].map(family), ['fable', 'opus', 'haiku', 'sonnet']);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'quota-rate-'));
  try {
    const def = loadRate(dir);
    assert.deepStrictEqual([def.opus, def.fable, def.haiku], [DEFAULT_RATE.opus, DEFAULT_RATE.fable, DEFAULT_RATE.opus / 5]);
    fs.writeFileSync(path.join(dir, 'fit.json'), JSON.stringify({ opus: 0.3, fable: 1.2, r2: 0.9, segments: 8, at: '2026-12-20' }));
    assert.deepStrictEqual([loadRate(dir).opus, loadRate(dir).fable], [0.3, 1.2]);
    fs.writeFileSync(path.join(dir, 'fit.json'), JSON.stringify({ opus: -0.1, fable: 1.2 }));
    assert.strictEqual(loadRate(dir).opus, DEFAULT_RATE.opus, '量坏了的不用');
    const r = { model: 'claude-fable-5-2', inp: 1e6, cw1h: 0, cw5m: 0, cr: 0, out: 0 };
    assert.strictEqual(points(r, def), DEFAULT_RATE.fable);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('最小二乘解得回原来的倍数', () => {
  const X = [[1, 0], [0, 1], [1, 1], [2, 1], [5, 3]];
  const [a, b] = lsq(X, X.map(([o, f]) => 0.2 * o + 1.0 * f));
  assert.ok(Math.abs(a - 0.2) < 1e-9 && Math.abs(b - 1.0) < 1e-9, `${a} ${b}`);
});
