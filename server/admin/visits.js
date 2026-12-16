// 静山寺 · 后台的来访统计（#645）：每小时 / 每天的曲线，和国家、浏览器、设备。资料来自 /api/visits（server/visit-stats.js）。
// 用 admin.js 的 $、el、svgEl、fmt（先载入）。时间一律照服务器的 UTC+8 显示，不照看的人的电脑
(() => {
  const HOUR = 3600_000, DAY = 24 * HOUR;
  const RANGES = [['近 24 小时', 'hours', 24], ['近 7 天（每小时）', 'hours', 168], ['近 31 天（每小时）', 'hours', 744], ['近 30 天（每天）', 'days', 30], ['近 90 天（每天）', 'days', 90], ['全部（每天）', 'days', Infinity]];
  const BR = { wechat: '微信', qq: 'QQ / QQ 浏览器', uc: 'UC', huawei: '华为浏览器', xiaomi: '小米浏览器', samsung: '三星浏览器', edge: 'Edge', opera: 'Opera', firefox: 'Firefox', chrome: 'Chrome', safari: 'Safari', other: '其他 / 认不出' };
  const DV = { iphone: 'iPhone', ipad: 'iPad', harmony: '鸿蒙', androidPhone: '安卓手机', androidTablet: '安卓平板', windows: 'Windows 电脑', mac: 'Mac（含部分 iPad）', chromeos: 'Chromebook', linux: 'Linux 电脑', other: '其他 / 认不出' };
  let names = null; try { names = new Intl.DisplayNames(['zh-CN'], { type: 'region' }); } catch { /* 旧浏览器：直接显示代号 */ }
  const country = (c) => { if (c === 'ZZ' || c === 'other') return '查不到'; try { return names?.of(c) || c; } catch { return c; } };
  let data = null, range = 0, picked = '7';

  const p2 = (n) => String(n).padStart(2, '0');
  const parts = (t) => { const d = new Date(t + data.tzMs); return { md: `${d.getUTCMonth() + 1}/${d.getUTCDate()}`, h: p2(d.getUTCHours()), m: p2(d.getUTCMinutes()), y: d.getUTCFullYear() }; };
  const dur = (ms) => {
    if (ms === null || ms === undefined) return '—';
    const s = Math.round(ms / 1000); if (s < 60) return `${s} 秒`;
    const m = Math.floor(s / 60); if (m < 60) return `${m} 分${s % 60 ? ` ${s % 60} 秒` : ''}`;
    return `${fmt(Math.floor(m / 60), 0)} 小时${m % 60 ? ` ${m % 60} 分` : ''}`;
  };
  // 这一格记得不满（刚开始记、服务停过、还没过完）就照实说
  const cell = (r, step) => {
    const a = parts(r.t), name = step === HOUR ? `${a.md} ${a.h}:00–${parts(r.t + HOUR).h}:00` : a.md;
    if (data.now < r.t + step) return `${name}（还没过完）`;
    return r.cov < step * 0.98 ? `${name}（只记了 ${dur(r.cov)}）` : name;
  };
  const nice = (max, whole) => { const e = 10 ** Math.floor(Math.log10(max / 4)), s = [1, 2, 5, 10].map((k) => k * e).find((x) => x * 4 >= max) || e * 10; return whole ? Math.max(1, Math.ceil(s)) : s; };

  // 一张曲线图；series = [[名字, 取值（null 是没有）, 显示], ...]；unit 是纵轴的单位
  function draw(title, rows, step, series, unit, whole) {
    const W = 900, H = 220, L = 52, R = 12, T = 10, B = 26, n = rows.length;
    const svg = svgEl('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': title });
    const t0 = rows[0].t, t1 = Math.max(rows[n - 1].t, t0 + step);
    const top = Math.max(0, ...rows.flatMap((r) => series.map(([, f]) => f(r) ?? 0))), tick = nice(top || (whole ? 4 : 1), whole), max = tick * 4;
    const X = (t) => L + ((t - t0) / (t1 - t0)) * (W - L - R), Y = (v) => H - B - (v / max) * (H - T - B);
    for (let i = 0; i <= 4; i++) {
      svg.append(svgEl('line', { x1: L, x2: W - R, y1: Y(i * tick), y2: Y(i * tick), class: 'gridline' }));
      const tx = svgEl('text', { x: L - 6, y: Y(i * tick) + 4, 'text-anchor': 'end' }); tx.textContent = fmt(i * tick, 2); svg.append(tx);
    }
    const every = Math.max(1, Math.ceil(n / 8));
    rows.forEach((r, i) => {
      if (i % every || X(r.t) > W - 40) return;
      const a = parts(r.t), tx = svgEl('text', { x: X(r.t), y: H - 8, 'text-anchor': i ? 'middle' : 'start' });
      tx.textContent = step === DAY ? a.md : n <= 24 ? `${a.h}:00` : `${a.md} ${a.h}:00`; svg.append(tx);
    });
    series.forEach(([, f], si) => { // 没有资料的地方断开，不连过去
      let run = [];
      const flush = () => {
        if (run.length > 1) svg.append(svgEl('polyline', { points: run.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' '), class: 's' + si }));
        else if (run.length) svg.append(svgEl('circle', { cx: run[0][0], cy: run[0][1], r: 3, class: 's' + si }));
        run = [];
      };
      rows.forEach((r, i) => { const v = f(r); if (i && r.t - rows[i - 1].t > step) flush(); if (v === null) flush(); else run.push([X(r.t), Y(v)]); });
      flush();
    });
    const cursor = svgEl('line', { y1: T, y2: H - B, class: 'cursor', visibility: 'hidden' }); svg.append(cursor);
    const read = el('div', { className: 'read' });
    const show = (i) => { const r = rows[i]; read.textContent = `${cell(r, step)}：${series.map(([name, f, say], k) => `${series.length > 1 ? (k ? '橙 ' : '蓝 ') : ''}${name} ${f(r) === null ? '—' : say(r)}`).join('，')}`; };
    const at = (e) => {
      const b = svg.getBoundingClientRect(), t = t0 + ((((e.clientX - b.left) / b.width) * W - L) / (W - L - R)) * (t1 - t0);
      let i = 0; rows.forEach((r, k) => { if (Math.abs(r.t - t) < Math.abs(rows[i].t - t)) i = k; });
      cursor.setAttribute('x1', X(rows[i].t)); cursor.setAttribute('x2', X(rows[i].t)); cursor.setAttribute('visibility', 'visible'); show(i);
    };
    svg.addEventListener('pointermove', at); svg.addEventListener('pointerdown', at);
    svg.addEventListener('pointerleave', () => { cursor.setAttribute('visibility', 'hidden'); show(n - 1); });
    show(n - 1);
    return el('figure', {}, el('figcaption', { textContent: `${title}（${unit}）` }), read, svg);
  }

  function charts() {
    const [, key, count] = RANGES[range], step = key === 'hours' ? HOUR : DAY;
    const rows = count === Infinity ? data[key] : data[key].filter((r) => r.t > data.now - count * step);
    const unitOf = (top) => (top >= 2 * HOUR ? [HOUR, '小时'] : top >= 2 * 60_000 ? [60_000, '分钟'] : [1000, '秒']);
    const unit = (f) => unitOf(Math.max(0, ...rows.map((r) => f(r) ?? 0)));
    const time = (title, name, f) => { const [u, un] = unit(f); return draw(title, rows, step, [[name, (r) => (f(r) === null ? null : f(r) / u), (r) => dur(f(r))]], un, false); };
    const per = step === HOUR ? '每小时' : '每天';
    $('#vCharts').replaceChildren(
      draw(`${per}人数`, rows, step, [['来过', (r) => r.n, (r) => `${fmt(r.n, 0)} 人`], ['同时在线最多', (r) => r.peak, (r) => `${fmt(r.peak, 0)} 人`]], '人', true),
      time(`${per}累计在线时间，所有访客加起来`, '共', (r) => r.ms),
      time(`${per}离开的访客里，待得最久的一次`, '最长', (r) => r.max), // 最长和最短差很多，放同一张图最短会贴在底下看不出来
      time(`${per}离开的访客里，待得最短的一次`, '最短', (r) => r.min));
    for (const b of $('#vPick').children) b.setAttribute('aria-pressed', String(b.dataset.i === String(range)));
  }

  function shares() {
    const days = picked.startsWith('d') ? data.days.filter((r) => 'd' + r.t === picked) : data.days.slice(picked === 'all' ? 0 : -Number(picked));
    const total = days.reduce((s, r) => s + r.n, 0);
    const list = (title, key, name) => {
      const sum = {}; for (const r of days) for (const [k, n] of Object.entries(r[key])) sum[k] = (sum[k] || 0) + n;
      const all = Object.entries(sum).sort((a, b) => b[1] - a[1]), top = all[0]?.[1] || 1;
      return el('figure', {}, el('figcaption', { textContent: title }), ...(all.length ? all.map(([k, n]) =>
        el('div', { className: 'share' }, el('span', { textContent: name(k) }), el('i', { style: `width:${((100 * n) / top).toFixed(1)}%` }), el('span', { textContent: `${fmt(n, 0)}（${fmt((100 * n) / total)}%）` }))) : [el('p', { className: 'note', textContent: '这一段还没有人来过' })]));
    };
    $('#vShares').replaceChildren(list('国家 / 地区', 'cc', country), list('浏览器', 'br', (k) => BR[k] || k), list('设备', 'dv', (k) => DV[k] || k));
    $('#vShareNote').textContent = `${days.length > 1 ? `按天加起来共 ${fmt(total, 0)} 人次：同一位来两天算两次。` : ''}国家照 IP 对照表查（${data.geoDate ? data.geoDate + ' 的资料' : '对照表读不出来'}），不是百分之百准，用 VPN 的算 VPN 所在的国家；IP 不保存。`;
  }

  function render() {
    const s = parts(data.since), today = data.days.at(-1), tile = (k, v, x) => el('div', { className: 'tile' }, el('span', { textContent: k }), el('b', { textContent: v }), el('span', { textContent: x }));
    $('#vNote').textContent = `从 ${s.y}/${s.md} ${s.h}:${s.m} 开始记，以前的没有。时间都是北京 / 新加坡时间（UTC+8），一天从 0 点算起。只算普通访客，不算测试、维护的连线和寺里的僧人。没有账号：同一个人换设备、开新分页会算成另一位。在图上移动或点一下看每一点的数字。`;
    $('#vTiles').replaceChildren(
      tile('现在在线', `${fmt(data.online, 0)} 人`, data.longest === null ? '现在没有访客' : `待得最久的已经 ${dur(data.longest)}`),
      tile('今天来过', `${fmt(today.n, 0)} 人`, `同时在线最多 ${fmt(today.peak, 0)} 人`),
      tile('今天累计在线', dur(today.ms), '所有访客加起来'),
      tile('今天最长 / 最短', today.v ? `${dur(today.max)} / ${dur(today.min)}` : '—', `今天离开的 ${fmt(today.v, 0)} 次来访；还在寺里的不算`));
    const sel = $('#vDay');
    sel.replaceChildren(...[['7', '近 7 天'], ['30', '近 30 天'], ['all', '全部'], ...[...data.days].reverse().slice(0, 90).map((r) => ['d' + r.t, cell(r, DAY)])].map(([value, textContent]) => el('option', { value, textContent })));
    sel.value = picked; if (sel.selectedIndex < 0) sel.value = picked = '7';
    charts(); shares();
  }
  async function refresh() {
    try {
      const d = await (await fetch('/api/visits')).json();
      if (d.off) { $('#vNote').textContent = '这个服务没有来访统计'; return; }
      data = d; render();
    } catch (e) { $('#vNote').textContent = '来访统计载入失败：' + e.message; }
  }
  $('#vPick').append(...RANGES.map(([name], i) => { const b = el('button', { type: 'button', textContent: name, onclick: () => { range = i; if (data) charts(); } }); b.dataset.i = i; return b; }));
  $('#vDay').addEventListener('change', (e) => { picked = e.target.value; if (data) shares(); });
  refresh(); setInterval(refresh, 60_000);
})();
