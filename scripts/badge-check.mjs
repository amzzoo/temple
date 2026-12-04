// 测试 / 维护标识的线上验收（#579，窗口1 Fable 7411084694）：签一张票，开三条连线入寺，看服务器送出的 tg 对不对。
//   node scripts/badge-check.mjs --ssh ubuntu@<网站机> --key <钥匙路径> [--kind test|maint] [--url wss://jingshan.org/ws]
//   也可以用环境变量 JINGSHAN_SSH、JINGSHAN_KEY（钥匙路径不进 GitHub）；票只在记忆体里，不印出来
// A 带票入寺、B 普通入寺、C 拿同一张票再入寺。通过 = A 自己的快照里自己有 tg；B 的快照里 A 有 tg；A 收到 B、C 的 join 都没有 tg（票只能用一次）。
// 三条连线最后都关掉（座位过了断线宽限期放掉）。前端半做完以后、正式运营换新服务器以后都要再跑一次。
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import WebSocket from 'ws';
import { parseArgs as badgeArgs, remoteCommand } from './badge.mjs';
import { PROTOCOL } from '../shared/rules.js';
import { decode } from '../shared/wire.js';
import { BADGE_KINDS } from '../server/badges.js';

export function parseArgs(argv, env = {}) {
  let url = env.JINGSHAN_WS || 'wss://jingshan.org/ws';
  const rest = [];
  for (let i = 0; i < argv.length; i++) { if (argv[i] === '--url') url = argv[++i] ?? ''; else rest.push(argv[i]); }
  if (!/^wss?:\/\/[A-Za-z0-9.:-]+\/ws$/.test(url)) throw new Error('--url 要像 wss://jingshan.org/ws');
  return { ...badgeArgs(rest, env), url };
}

// 每条连线收到的消息 → 判定。got = { A: { me, msgs }, B: {...}, C: {...} }，msgs 是解码后的消息物件
export function judge(got, kind) {
  const want = BADGE_KINDS[kind], tgOf = (msgs, id) => {
    for (const m of msgs) {
      const people = m.t === 'snapshot' ? m.people : m.t === 'ev' && m.a === 'join' ? [m.p] : [];
      for (const p of people || []) if (p?.id === id) return p.tg ?? 0;
    }
    return undefined;
  };
  const A = got.A, B = got.B, C = got.C, checks = {
    aSelf: tgOf(A.msgs, A.me) === want,             // A 自己的快照里自己有标识
    bSeesA: tgOf(B.msgs, A.me) === want,            // 别人看得到 A 的标识
    bPlain: tgOf(A.msgs, B.me) === 0,               // 普通访客没有标识
    cReused: tgOf(A.msgs, C.me) === 0,              // 同一张票第二次用 = 普通访客
  };
  return { ok: Object.values(checks).every(Boolean), checks, ids: { A: A.me, B: B.me, C: C.me } };
}

function open(url, origin, badge) {
  const ws = new WebSocket(url, { headers: { Origin: origin } }), c = { ws, me: null, msgs: [], closed: null };
  const token = Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2);
  ws.on('open', () => ws.send(JSON.stringify({ t: 'hello', v: PROTOCOL, token, ...(badge ? { badge } : {}) })));
  ws.on('message', (data, bin) => { for (const m of decode(data, bin)) { if (m.t === 'snapshot') c.me = m.you; c.msgs.push(m); } });
  ws.on('close', (code) => { c.closed = code; });
  ws.on('error', () => {});
  return c;
}
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  let o;
  try { o = parseArgs(process.argv.slice(2), process.env); } catch (e) { console.error(e.message); process.exit(2); }
  let ticket;
  try {
    const out = execFileSync('ssh', [...(o.key ? ['-i', o.key] : []), '-o', 'BatchMode=yes', '-o', 'ConnectTimeout=10', '--', o.ssh, remoteCommand(o.kind)], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] });
    ticket = JSON.parse(out).ticket;
  } catch (e) { console.error('签发失败：' + (e.stdout || e.message)); process.exit(1); }
  if (!ticket) { console.error('签发失败：没有拿到票'); process.exit(1); }
  const origin = o.url.replace(/^ws/, 'http').replace(/\/ws$/, '');
  const A = open(o.url, origin, ticket); await wait(2500);
  const B = open(o.url, origin, null); await wait(2500);
  const C = open(o.url, origin, ticket); await wait(3000);
  for (const c of [A, B, C]) c.ws.close(); // 没有离寺消息：关掉连线，座位过了断线宽限期自己放掉
  const r = judge({ A, B, C }, o.kind);
  console.log(JSON.stringify({ kind: o.kind, ...r }));
  setTimeout(() => process.exit(r.ok ? 0 : 1), 300);
}
