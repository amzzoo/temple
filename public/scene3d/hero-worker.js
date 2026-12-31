// 静山寺 · 高精度件在背后算（#783）：主线程送来「哪个模组的哪个函数」，算好的数字阵列整个搬回去，不占画面的时间。用法见 hero.js 的 away
const buffers = (v, out = new Set()) => { if (ArrayBuffer.isView(v)) out.add(v.buffer); else if (v && typeof v === 'object') for (const x of Object.values(v)) buffers(x, out); return out; };
self.onmessage = async ({ data: { file, name, args } }) => {
  try { const value = await (await import('./' + file))[name](...args); self.postMessage({ value }, [...buffers(value)]); }
  catch (e) { self.postMessage({ error: String(e?.message ?? e) }); }
};
