// 静山寺 · 后台设定页（浏览器这边）：照服务器给的设定表生成表单
const $ = (s) => document.querySelector(s);
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
let table = [], values = {}, saved = {};

async function load() {
  const r = await fetch('/api/settings');
  const d = await r.json();
  table = d.table; values = d.values; saved = d.saved || {};
  $('#problems').textContent = Object.keys(d.problems || {}).length ? '存档里有不对的值，这些用了默认值：' + Object.entries(d.problems).map(([k, v]) => `${k}（${v}）`).join('、') : '';
  render(d.source || {});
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
      const tr = el('tr', {},
        el('td', {}, s.label, el('div', { className: 'key' }, s.key + (source[s.key] && source[s.key] !== 'default' ? `（来源：${source[s.key] === 'saved' ? '后台' : '环境变量'}）` : '')), s.note ? el('div', { className: 'note' }, s.note) : '', err),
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
  }
}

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
    msg.className = 'ok'; msg.textContent = '已保存，服务重启中…几秒后重新载入';
    setTimeout(() => location.reload(), 4000);
  } catch (e) { msg.className = 'bad'; msg.textContent = '连不上：' + e.message; }
});

load().catch((e) => { $('#groups').textContent = '载入失败：' + e.message; });
