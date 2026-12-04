// 静山寺 · 后台设定页（浏览器这边）：照服务器给的设定表生成表单；上面是负载面板（#139），每 5 秒刷新
const $ = (s) => document.querySelector(s);
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
let table = [], values = {}, saved = {}, perf = {}, metrics = {}, edge = null, chants = null;

async function load() {
  const r = await fetch('/api/settings');
  const d = await r.json();
  table = d.table; values = d.values; saved = d.saved || {}; perf = d.perf || {}; metrics = d.metrics || {}; edge = d.edge || null; chants = d.chants || null;
  $('#problems').textContent = Object.keys(d.problems || {}).length ? '存档里有不对的值，这些用了默认值：' + Object.entries(d.problems).map(([k, v]) => `${k}（${v}）`).join('、') : '';
  render(d.source || {});
}

// 性能影响（#171）：1–3 格（绿 / 橙 / 红）加文字；悬停看依据，点一下展开（触屏、读屏也看得到）
const LV = ['差异在噪声内', '低', '中', '高'];
const sign = (n) => (n > 0 ? '+' : '') + n;
function perfLines(p) {
  return p.rows.map((r) => {
    const head = `${r.from} → ${r.to}（${r.at}，${r.ver}，${r.ref}）`;
    if (r.invalid) return `${head}：实验无效。${r.note}`;
    const fx = r.effects.map((x) => `${metrics[x.m]?.name || x.m} ${x.base} → ${x.got}${metrics[x.m]?.unit || ''}（${sign(x.pct)}%，${LV[x.level]}）`).join('；');
    return `${head}：${fx}${r.noise ? '（整组看作噪声）' : ''}${r.note ? '。' + r.note : ''}`;
  });
}
function badge(key) {
  const p = perf[key], s = p?.summary;
  if (!s) return el('span', { className: 'perf none', textContent: '未测' });
  if (s.level === 'invalid') return el('span', { className: 'perf none', textContent: '实验无效', title: perfLines(p).join('\n') });
  const lines = perfLines(p), lvl = s.level, txt = lvl === 0 ? '噪声内' : `${LV[lvl]}（${metrics[s.m]?.name || s.m}）`;
  const bars = el('span', { className: 'bars', ariaHidden: 'true' }, ...[1, 2, 3].map((i) => el('i', { className: i <= lvl ? 'on' : '' })));
  const more = el('div', { className: 'perf-why', hidden: true }, ...lines.map((l) => el('div', { textContent: l })));
  const b = el('button', { type: 'button', className: `perf l${lvl}`, title: lines.join('\n'), ariaExpanded: 'false', ariaLabel: `性能影响：${txt}，点一下看依据` }, bars, ' ', txt);
  b.onclick = () => { more.hidden = !more.hidden; b.ariaExpanded = String(!more.hidden); };
  return el('span', {}, b, more);
}

function render(source) {
  const groups = new Map();
  for (const s of table) { if (!groups.has(s.group)) groups.set(s.group, []); groups.get(s.group).push(s); }
  const root = $('#groups'); root.textContent = '';
  for (const [g, rows] of groups) {
    const tb = el('tbody');
    for (const s of rows) {
      const input = el('input', { type: 'number', value: values[s.key], min: s.min, step: s.type === 'int' ? 1 : 'any' });
      input.dataset.key = s.key;
      if (s.max !== undefined) input.max = s.max;
      const err = el('div', { className: 'err' }); err.dataset.err = s.key;
      const hint = s.key === 'maxPerIp' ? el('div', { className: 'err', id: 'edgeHint' }) : s.key === 'lecture.dais' ? el('div', { className: 'err', id: 'chantHint' }) : null; // Nginx 那一层的每 IP 上限（#200 方案 A）；露天说法场实际有的素材（#76）
      const tr = el('tr', {},
        el('td', {}, s.label, el('span', { className: s.live ? 'tag live' : 'tag', textContent: s.live ? '马上生效' : '要重启' }), badge(s.key), el('div', { className: 'key' }, s.key + (source[s.key] && source[s.key] !== 'default' ? `（来源：${source[s.key] === 'saved' ? '后台' : '环境变量'}）` : '')), s.note ? el('div', { className: 'note' }, s.note) : '', err, hint || ''),
        el('td', { className: 'num' }, input, ' ', s.unit || ''),
        el('td', { className: 'num' }, String(s.def)),
        el('td', { className: 'num note' }, s.max !== undefined ? `${s.min}–${s.max}` : (s.above ? '> ' : '≥ ') + s.min),
        el('td', {}, el('button', { type: 'button', textContent: '恢复默认', onclick: () => { input.value = s.def; mark(); } })));
      input.addEventListener('input', mark);
      tb.append(tr);
    }
    root.append(el('h2', { textContent: g }), el('table', {},
      el('colgroup', {}, ...[1, 2, 3, 4, 5].map((i) => el('col', { className: 'c' + i }))),
      el('thead', {}, el('tr', {}, el('th', { textContent: '设定' }), el('th', { className: 'num', textContent: '现在' }), el('th', { className: 'num', textContent: '默认' }), el('th', { className: 'num', textContent: '范围' }), el('th'))),
      tb));
  }
  mark();
}

function mark() {
  for (const i of document.querySelectorAll('input[data-key]')) {
    const s = table.find((t) => t.key === i.dataset.key);
    i.closest('tr').classList.toggle('changed', Number(i.value) !== s.def);
    if (s.key === 'maxPerIp') { const h = $('#edgeHint'); if (h) h.textContent = edgeNote(Number(i.value), edge); }
    if (s.key === 'lecture.dais') { const h = $('#chantHint'); if (h) h.textContent = chantNote(Number(i.value), chants); }
  }
}
// 露天说法场（#76）：照服务器载入的节目单如实写每种佛号、咒语有没有素材；选的那种没有就写"未就绪"（门牌筹备中、不播）
const CHANT_KEYS = ['', 'amitabha', 'shurangama'];
function chantNote(v, c) {
  if (!c) return '实际素材不明（服务器没有回报节目单）。';
  const list = CHANT_KEYS.filter(Boolean).map((k) => { const x = c[k]; return x && x.count ? `${x.name}：${x.count} 段、共 ${Math.round(x.seconds / 60)} 分钟（${x.titles.join('、')}）` : `${x ? x.name : k}：没有素材，未就绪`; });
  const pick = c[CHANT_KEYS[v]];
  return `实际可用素材：${list.join('；')}。` + (v === 0 ? '现在选的是关闭。' : pick && !pick.count ? `现在选的${pick.name}没有素材：门牌显示筹备中、不播。` : '');
}
// 后台的 maxPerIp 和 Nginx 那一层（安装参数 --ws-per-ip、--ws-rate）对照：超过就如实说多的人会先被 Nginx 挡掉（浏览器只看到连不上，不是「同一个网络的人太多」）
function edgeNote(v, e) {
  if (!e || !e.wsPerIp) return 'Nginx 那一层的每 IP 上限不明（/etc/jingshan.env 没有 WS_PER_IP；旧的安装是 20）。超过它的连线会先被 Nginx 挡掉。';
  const rate = e.wsRate ? `；Nginx 每个 IP 每秒最多新开 ${e.wsRate} 条（可以先攒 ${e.wsBurst ?? '—'} 条）` : '';
  return v > e.wsPerIp ? `超过 Nginx 的每 IP 上限 ${e.wsPerIp}：第 ${e.wsPerIp + 1} 个以后会先被 Nginx 挡掉（浏览器只看到连不上）。要放宽就重跑安装脚本加 --ws-per-ip${rate}。` : `Nginx 的每 IP 上限是 ${e.wsPerIp}${rate}。`;
}

// 测试 / 维护标识（#579）：签一张维护的票，给出链接（对外的网址 + #badge=票）。票不留在页面以外的地方
$('#badgeMaint').addEventListener('click', async () => {
  const msg = $('#badgeMsg'), out = $('#badgeLink'); msg.textContent = '签发中…'; out.hidden = true; out.value = '';
  try {
    const r = await fetch('/api/badge', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ kind: 'maint' }) });
    const d = await r.json();
    if (!r.ok) { msg.textContent = d.error || '签发失败'; return; }
    out.value = d.link || '#badge=' + d.ticket; out.hidden = false; out.select();
    msg.textContent = `${new Date(d.redeemBy).toLocaleTimeString()} 前用${d.link ? '' : '（这台没设 ALLOWED_ORIGINS：自己接在网站网址后面）'}`;
  } catch (e) { msg.textContent = '签发失败：' + e.message; }
});

$('#save').addEventListener('click', async () => {
  const out = {};
  for (const i of document.querySelectorAll('input[data-key]')) {
    const s = table.find((t) => t.key === i.dataset.key);
    // 页面上看到的就是重启后生效的（#49）：改过的、或者本来就存在后台的，都送出去（和默认值一样也照存，不会被环境变量盖掉）
    if (i.value === '' || Number(i.value) !== values[s.key] || s.key in saved) out[s.key] = i.value;
  }
  for (const e of document.querySelectorAll('[data-err]')) e.textContent = '';
  const msg = $('#msg'); msg.className = ''; msg.textContent = '保存中…';
  try {
    const r = await fetch('/api/settings', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ values: out }) });
    const d = await r.json();
    if (!r.ok) {
      for (const [k, v] of Object.entries(d.errors || {})) { const e = document.querySelector(`[data-err="${CSS.escape(k)}"]`); if (e) e.textContent = v; }
      msg.className = 'bad'; msg.textContent = '有不对的值，没有保存：' + Object.entries(d.errors || {}).map(([k, v]) => `${k} ${v}`).join('；');
      return;
    }
    if (d.restarting) { msg.className = 'ok'; msg.textContent = '已保存，服务重启中…几秒后重新载入'; setTimeout(() => location.reload(), 4000); return; }
    msg.className = 'ok';
    msg.textContent = d.changes?.length ? `已生效（不用重启）：${d.changes.map((c) => `${c.key} ${c.from} → ${c.to}`).join('、')}` : '已保存，没有改变';
    await load(); refreshLoad();
  } catch (e) { msg.className = 'bad'; msg.textContent = '连不上：' + e.message; }
});

load().catch((e) => { $('#groups').textContent = '载入失败：' + e.message; });

// ---------- 负载面板（#139） ----------
const NS = 'http://www.w3.org/2000/svg';
const svgEl = (tag, attrs = {}) => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v); return e; };
const fmt = (v, d = 1) => (v === null || v === undefined || Number.isNaN(v) ? '—' : (+v).toLocaleString(undefined, { maximumFractionDigits: d }));
const timeOf = (t) => new Date(t).toLocaleTimeString();
function tiles(n, o) {
  const T = [
    ['在线 / 连线', `${fmt(n.present, 0)} / ${fmt(n.connections, 0)}`, `座位 ${fmt(n.seats, 0)}，排队 ${fmt(n.queue, 0)}，观礼 ${fmt(n.watchers, 0)}`],
    // #579 d：在线的人照标识分类，四个加起来是上面的「在线」；访客看到的人数只数普通访客
    ['普通访客（公开人数）', fmt(n.visitors, 0), `测试 ${fmt(n.test, 0)}，维护 ${fmt(n.maint, 0)}，NPC ${fmt(n.npc, 0)}（预留）；加起来 = 在线 ${fmt(n.present, 0)}`],
    ['山门实际放人', n.gate?.actual == null ? `— / 上限 ${fmt(n.gate?.rate, 0)} 人/秒` : `${fmt(n.gate.actual)} / 上限 ${fmt(n.gate.rate, 0)} 人/秒`,
      (n.gate?.auto != null && n.gate.auto < n.gate.rate ? `自动调慢：现在每秒最多 ${fmt(n.gate.auto, 0)} 人（事件循环忙、山门外有人排队；累计调慢 ${fmt(n.gate.autoDowns, 0)} 次）。` : '') +
      (n.gate?.actual == null ? '山门外没人排队（不到 1 秒），量不到' : n.gate.slow === 'auto' ? '' : n.gate.slow === 'busy' ? `比上限慢：主线程忙（山门的计时器平均 ${fmt(n.gate.tickMs, 0)} ms 一次，应该 100）（#270）` : n.gate.slow ? '比上限慢，原因不明（#270）' : '照上限放')],
    ['事件循环 p99 / max', `${fmt(n.loopP99)} / ${fmt(n.loopMax)} ms`, `最近 ${n.windowSec} 秒`],
    ['CPU 单核 / 整机', `${fmt(n.cpu)}% / ${fmt(n.sysCpu)}%`, '单核：这个服务占一个核的比例'],
    ['CPU 被拿走（steal）', `${fmt(n.steal)}%`, n.steal > 10 ? '偏高：多半是云主机的 CPU 突发额度用完了，能用的 CPU 变少（#275）' : '云主机拿走的时间；突发额度用完会一直很高（#275）'],
    ['内存', `${fmt(n.rssMB)} MB`, `堆 ${fmt(n.heapMB)} MB`],
    ['每人下行', `${fmt(n.kbPerPerson, 2)} KB/s`, '入寺和观礼的人平均；不含 WebSocket / TLS'],
    ['每秒发出', `${fmt(n.msgsOut, 0)} 条 · ${fmt(n.kbOut)} KB`, ''],
    ['名单重算（主线程）', `${fmt(n.nearAvg)} / ${fmt(n.nearMax)} ms`, '平均 / 最长'],
    ['名单重算（worker）', n.aoi === 'worker' ? `${fmt(n.nearWorkerP99)} / ${fmt(n.nearWorkerMax)} ms` : '在主线程算', 'p99 / 最长'],
    ['太慢被断开', `${fmt(n.slow, 0)}（累计 ${fmt(n.slowTotal, 0)}）`, '这个窗口'],
    // 运营统计（#282）：这次开机写了几行、失败 / 丢了几行、最后写进去的时间
    ['运营统计', !o ? '—' : o.on ? `${fmt(o.records, 0)} 行` : '关着', !o || !o.on ? 'opstats.ms = 0' : `${o.failures || o.dropped ? `失败 ${fmt(o.failures, 0)}、丢了 ${fmt(o.dropped, 0)}${o.full ? '（超过总上限）' : ''}；` : ''}最后写入 ${o.lastWriteAt ? timeOf(o.lastWriteAt) : '还没有'}`],
  ];
  $('#tiles').replaceChildren(...T.map(([k, v, s]) => el('div', { className: 'tile' }, el('span', { textContent: k }), el('b', { textContent: v }), el('span', { textContent: s }))));
}
// 一张小折线图：series = [[名字, 取值函数], ...]；marks = 改设定的时刻
function chart(title, unit, hist, series, marks) {
  const W = 300, H = 90, P = 4, svg = svgEl('svg', { viewBox: `0 0 ${W} ${H}`, preserveAspectRatio: 'none', role: 'img', 'aria-label': title });
  const t1 = hist.at(-1)?.t ?? Date.now(), t0 = Math.min(hist[0]?.t ?? t1, t1 - 600_000);
  let max = 0; for (const [, f] of series) for (const h of hist) max = Math.max(max, f(h) || 0);
  max = max > 0 ? max * 1.1 : 1;
  const X = (t) => P + ((t - t0) / Math.max(1, t1 - t0)) * (W - 2 * P), Y = (v) => H - P - ((v || 0) / max) * (H - 2 * P);
  for (const m of marks) if (m.t >= t0 && m.t <= t1) { const x = X(m.t); const l = svgEl('line', { x1: x, x2: x, y1: 0, y2: H, class: 'mark', 'vector-effect': 'non-scaling-stroke' }); l.append(svgEl('title')); l.firstChild.textContent = `${timeOf(m.t)} ${m.changes.map((c) => `${c.key} ${c.from} → ${c.to}`).join('、')}`; svg.append(l); }
  series.forEach(([, f], i) => { if (hist.length < 2) return; svg.append(svgEl('polyline', { points: hist.map((h) => `${X(h.t).toFixed(1)},${Y(f(h)).toFixed(1)}`).join(' '), fill: 'none', class: 's' + i, 'stroke-width': 1.5, 'vector-effect': 'non-scaling-stroke' })); });
  const last = hist.at(-1), legend = series.map(([name, f], i) => `${i ? '橙' : '蓝'}：${name} ${last ? fmt(f(last)) : '—'}${unit}`).join('　');
  return el('figure', {}, el('figcaption', { textContent: `${title}（最高 ${fmt(max / 1.1)}${unit}）　${legend}` }), svg);
}
async function refreshLoad() {
  try {
    const d = await (await fetch('/api/load')).json();
    if (!d.now) { $('#tiles').textContent = '没有负载资料'; return; }
    tiles(d.now, d.opstats);
    const h = d.history, marks = d.log || [];
    $('#charts').replaceChildren(
      chart('CPU', '%', h, [['单核', (x) => x.cpu], ['整机', (x) => x.sysCpu]], marks),
      chart('CPU 被拿走（steal）', '%', h, [['steal', (x) => x.steal]], marks),
      chart('事件循环', ' ms', h, [['p99', (x) => x.loopP99], ['max', (x) => x.loopMax]], marks),
      chart('每人下行', ' KB/s', h, [['每人', (x) => x.kbPerPerson]], marks),
      chart('在线人数', ' 人', h, [['在线', (x) => x.present], ['普通访客', (x) => x.visitors]], marks));
    $('#log').replaceChildren(...[...marks].reverse().slice(0, 50).map((m) => el('li', {}, `${new Date(m.t).toLocaleString()}　`, ...m.changes.flatMap((c, i) => [i ? '、' : '', el('span', { className: 'key', textContent: c.key }), ` ${c.from} → ${c.to}`]), el('span', { className: m.restart ? 'tag' : 'tag live', textContent: m.restart ? '重启' : '马上生效' }))));
    if (!marks.length) $('#log').replaceChildren(el('li', { textContent: '还没有改过' }));
  } catch (e) { $('#tiles').textContent = '负载载入失败：' + e.message; }
}
refreshLoad(); setInterval(refreshLoad, 5000);

// ---------- 运营统计的每日汇总（#282 第四步） ----------
// 按了才拿（/api/opstats，服务器在另一个线程算）；每天一块：概要一行 + 人数分段的表。CPU 的横条照这几段里最高的那段画，旁边一定有数字
function opsDay(d) {
  const top = Math.max(1, ...d.bands.map((b) => b.cpuMeanPct || 0));
  const head = `${d.day} · ${d.source === 'live' ? '真的访客（live）' : '压测（loadtest）'}`;
  const sub = `${fmt(d.records, 0)} 行，覆盖一天的 ${fmt(d.coveragePct)}%${d.restarts ? `，重启 ${fmt(d.restarts, 0)} 次` : ''}；在线平均 ${fmt(d.onlineMean)}、最多 ${fmt(d.onlineMax, 0)}；CPU 平均 ${fmt(d.cpuMeanPct)}%、最高 ${fmt(d.cpuMaxPct)}%；steal 最高 ${fmt(d.stealMaxPct)}%；版本 ${d.shas.join(' ') || '不明'}`;
  const th = (t, num) => el('th', { className: num ? 'num' : '', textContent: t });
  const td = (t, num) => el('td', { className: num ? 'num' : '', textContent: t });
  const rows = d.bands.map((b) => el('tr', {},
    td(`${b.band} 人`), td(fmt(b.minutes), true),
    el('td', {}, el('span', { className: 'cpubar', style: `width:${Math.round((60 * (b.cpuMeanPct || 0)) / top)}px` }), `${fmt(b.cpuMeanPct)}%`),
    td(`${fmt(b.loopP99MaxMs)} ms`, true), td(b.downKBps == null ? '—' : `${fmt(b.downKBps, 2)} KB/s`, true), td(b.upMsgPerSec == null ? '—' : fmt(b.upMsgPerSec, 2), true),
    td(b.movingPct == null ? '—' : `${fmt(b.movingPct)}% / ${fmt(b.sittingPct)}%`, true), td(b.shas.join(' ') || '不明')));
  const table = el('table', {}, el('thead', {}, el('tr', {}, th('在线'), th('分钟', 1), th('CPU 平均（一个核）'), th('事件循环 p99 最高', 1), th('每人下行', 1), th('每人上行（条/秒）', 1), th('走动 / 静坐', 1), th('版本'))), el('tbody', {}, ...rows));
  return el('div', { className: 'day' }, el('h3', { textContent: head }), el('p', { className: 'note', textContent: sub }), el('div', { className: 'scroll' }, table));
}
$('#opsLoad').addEventListener('click', async () => {
  const msg = $('#opsMsg'), btn = $('#opsLoad');
  btn.disabled = true; msg.textContent = '汇总中…';
  try {
    const r = await (await fetch('/api/opstats?days=7')).json();
    if (!r.ok) { msg.textContent = '汇总失败：' + (r.error || '不明'); return; }
    if (r.off) { msg.textContent = '这个服务没有运营统计'; $('#ops').replaceChildren(); return; }
    msg.textContent = `${r.files.length} 个档案、${fmt(r.records, 0)} 行${r.bad ? `、${fmt(r.bad, 0)} 行坏的（跳过）` : ''}${r.missing?.length ? `、${r.missing.length} 个档案读的时候被删掉了（保留规则）` : ''}；${new Date(r.at).toLocaleTimeString()} 算的（一分钟内再按用同一份）`;
    $('#ops').replaceChildren(...(r.days.length ? [...r.days].reverse().map(opsDay) : [el('p', { className: 'note', textContent: '还没有记录' })]));
  } catch (e) { msg.textContent = '连不上：' + e.message; } finally { btn.disabled = false; }
});
