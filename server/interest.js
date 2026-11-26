// 静山寺 · 兴趣范围：每个人只收到附近约 k 个人的移动、状态和个人动作。
// 只知道位置和名单，不知道连接（ws）。服务器定时调用 update()，把名单的变化当成 join / leave 发出去。
//
// 名单怎么选（#72：千人时"最近 k 人"会一直换人，见 docs/loadtest.md 第六次）：
// - 最近 core 人一定在名单里（身边的人一定看得到）。
// - 其他人：排进前 k 名就加入；已经在名单里的，只要还在前 exit 名、**或者**离你不超过
//   max(stayX × 第 k 名的距离, 第 k 名的距离 + stayM 米)，就留着（粘性迟滞）。
//   人挤在一起、大家都在走时，"第 60 名"和"第 70 名"只差几十公分，只按名次迟滞几乎没用；按距离留着，换人的次数少一半以上。
// - 空位由近到远补到 k。名单的硬上限是 max（含 pin）。
// - 放进名单的顺序：最近 core 人 → 还没到期的 pin → 前 exit 名里原来就在的 → 距离内原来就在的 → 补到 k。
//   pin 排在粘性保留之前，已经接受的 pin 在到期前不会被挤掉（#89 Codex）。
// - 用 cell 米的网格索引，从自己的格子一圈一圈往外找，找到够多的人就停，不两两比较所有人。
// - pin(v, id, until)：在 until 之前强制让 v 看得到 id（例如 id 向 v 鞠躬，v 必须看得到是谁）。
//   名单满了就不再 pin，这时被鞠躬的人照样收到鞠躬（只是名单上没有对方，画面不画弧线）。
const EMPTY = new Set();
// 格子的键用数字（比字串 "x,z" 快）：地图在 ±32,000 格以内
const cellKey = (cx, cz) => (cx + 32768) * 65536 + (cz + 32768);

export class Interest {
  constructor({ k, exit, max, cell = 2, core = 12, stayX = 2, stayM = 3 }) {
    this.k = k; this.exit = Math.max(k, exit); this.max = Math.max(this.exit, max ?? this.exit); this.cell = cell;
    this.core = Math.min(core, k); this.stayX = stayX; this.stayM = stayM;
    this.sets = new Map();     // 观看者 -> Set(看得到的人)（不含自己）
    this.watchers = new Map(); // 被看的人 -> Set(看得到他的观看者)：反向索引，转发时用
    this.pins = new Map();     // 观看者 -> Map(id -> 到期时间)
    this.grid = new Map(); this.pos = new Map(); this.bounds = null;
    this.stats = { checked: 0 }; // 测试用：一共算了几次距离
    this._ids = []; this._d2 = new Float64Array(256); this._idx = new Int32Array(256); // nearest() 重复使用的暂存
  }

  // positions: Map(id -> {x, z})，寺里所有的人（含暂离）
  index(positions) {
    this.grid.clear(); this.pos = positions;
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (const [id, p] of positions) {
      const cx = Math.floor(p.x / this.cell), cz = Math.floor(p.z / this.cell), key = cellKey(cx, cz);
      let list = this.grid.get(key); if (!list) this.grid.set(key, (list = []));
      list.push(id);
      if (cx < x0) x0 = cx; if (cx > x1) x1 = cx; if (cz < z0) z0 = cz; if (cz > z1) z1 = cz;
    }
    this.bounds = positions.size ? { x0, x1, z0, z1 } : null;
  }

  // 离 v 最近的 n 个人（不含 v），由近到远，距离完全准确；不够 n 个就全部。回传 [{id, d}]
  nearest(v, n) {
    const p = this.pos.get(v); if (!p || !this.bounds || n <= 0) return [];
    const { x0, x1, z0, z1 } = this.bounds, C = this.cell;
    const cx = Math.floor(p.x / C), cz = Math.floor(p.z / C);
    const maxR = Math.max(cx - x0, x1 - cx, cz - z0, z1 - cz);
    const ids = this._ids; let d2 = this._d2, m = 0;
    for (let r = 0; r <= maxR; r++) {
      for (let dx = -r; dx <= r; dx++) {
        const edge = dx === -r || dx === r; // 这一圈：左右两边整列，上下只取两端
        for (let dz = -r; dz <= r; dz += edge ? 1 : 2 * r || 1) {
          const list = this.grid.get(cellKey(cx + dx, cz + dz)); if (!list) continue;
          for (const id of list) {
            if (id === v) continue;
            const q = this.pos.get(id), ex = q.x - p.x, ez = q.z - p.z;
            if (m >= d2.length) { const b = new Float64Array(d2.length * 2); b.set(d2); this._d2 = d2 = b; this._idx = new Int32Array(b.length); }
            ids[m] = id; d2[m] = ex * ex + ez * ez; m++;
          }
        }
      }
      // 第 r 圈以外的人，距离至少 r × cell：已经有 n 个比这个近，就不用再往外找
      if (m >= n) { const lim = (r * C) ** 2; let inside = 0; for (let i = 0; i < m; i++) if (d2[i] <= lim) inside++; if (inside >= n) break; }
    }
    this.stats.checked += m;
    return this.smallest(m, n);
  }

  // 暂存里 m 个候选中最近的 n 个，由近到远（先 quickselect 挑出 n 个，再只排这 n 个）
  smallest(m, n) {
    const d2 = this._d2, idx = this._idx;
    for (let i = 0; i < m; i++) idx[i] = i;
    const take = Math.min(n, m);
    if (m > take) { // quickselect：让 idx[0..take) 是最近的 take 个
      let lo = 0, hi = m - 1;
      while (lo < hi) {
        const pv = d2[idx[(lo + hi) >> 1]]; let i = lo, j = hi;
        while (i <= j) { while (d2[idx[i]] < pv) i++; while (d2[idx[j]] > pv) j--; if (i <= j) { const t = idx[i]; idx[i] = idx[j]; idx[j] = t; i++; j--; } }
        if (take - 1 <= j) hi = j; else if (take - 1 >= i) lo = i; else break;
      }
    }
    const out = new Array(take);
    for (let i = 0; i < take; i++) out[i] = idx[i];
    out.sort((a, b) => d2[a] - d2[b]);
    for (let i = 0; i < take; i++) { const j = out[i]; out[i] = { id: this._ids[j], d: Math.sqrt(d2[j]) }; }
    return out;
  }

  pin(v, id, until) { let m = this.pins.get(v); if (!m) this.pins.set(v, (m = new Map())); m.set(id, until); }

  // 重算这些观看者的名单。返回 [{ v, enter: [id], exit: [id] }]（只列出有变化的）
  update(viewers, now = 0) {
    const out = [];
    for (const v of viewers) {
      const p = this.pos.get(v); if (!p) continue;
      const cur = this.sets.get(v) || EMPTY, next = new Set();
      const near = this.nearest(v, this.exit);
      const kk = Math.min(this.k, near.length);
      const dk = kk ? near[kk - 1].d : 0, keep = Math.max(this.stayX * dk, dk + this.stayM), keep2 = keep * keep;
      for (let i = 0; i < Math.min(this.core, near.length); i++) next.add(near[i].id); // 身边的人一定在
      // pin：先放（排在粘性保留之前），已经接受的 pin 在到期前不会被挤掉（#89 Codex P2）。新的优先；名单到了 max 才丢掉放不下的
      const pins = this.pins.get(v);
      if (pins) {
        for (const [id, until] of [...pins].sort((a, b) => b[1] - a[1])) {
          if (until < now || !this.pos.has(id) || id === v) pins.delete(id);
          else if (next.has(id)) continue;
          else if (next.size < this.max) next.add(id);
          else pins.delete(id);
        }
      }
      for (let i = 0; i < near.length && next.size < this.max; i++) if (cur.has(near[i].id)) next.add(near[i].id); // 还在前 exit 名
      for (const id of cur) { // 离得不够远：留着
        if (next.size >= this.max) break;
        if (next.has(id)) continue;
        const q = this.pos.get(id); if (!q) continue;
        const ex = q.x - p.x, ez = q.z - p.z; if (ex * ex + ez * ez <= keep2) next.add(id);
      }
      for (let i = 0; i < near.length && next.size < this.k; i++) next.add(near[i].id); // 空位由近到远补到 k
      const enter = [], exit = [];
      for (const id of next) if (!cur.has(id)) { enter.push(id); this.watch(id, v, true); }
      for (const id of cur) if (!next.has(id)) { exit.push(id); this.watch(id, v, false); }
      this.sets.set(v, next);
      if (enter.length || exit.length) out.push({ v, enter, exit });
    }
    return out;
  }

  watch(id, v, on) {
    let s = this.watchers.get(id);
    if (on) { if (!s) this.watchers.set(id, (s = new Set())); s.add(v); }
    else if (s) { s.delete(v); if (!s.size) this.watchers.delete(id); }
  }

  // 现在就让 v 看得到 id（不等下一次 update）；返回 true = 原来看不到、现在加进来了。
  // 名单已经到了 max：不加、不 pin，返回 false（调用的人照样把事件送到 v）
  force(v, id, until) {
    if (v === id) return false;
    let s = this.sets.get(v); if (!s) this.sets.set(v, (s = new Set()));
    if (s.has(id)) { this.pin(v, id, until); return false; }
    if (s.size >= this.max) return false;
    this.pin(v, id, until);
    s.add(id); this.watch(id, v, true);
    return true;
  }

  sees(v, id) { return v === id || !!this.sets.get(v)?.has(id); }
  audience(id) { return this.watchers.get(id) || EMPTY; }
  visible(v) { return this.sets.get(v) || EMPTY; }

  // 有人离开寺（或断开不再观看）：从所有名单里拿掉。返回原来看得到他的观看者
  forget(id) {
    const had = [...this.audience(id)];
    for (const v of had) this.sets.get(v)?.delete(id);
    this.watchers.delete(id);
    for (const s of this.sets.get(id) || []) this.watch(s, id, false);
    this.sets.delete(id); this.pins.delete(id);
    for (const m of this.pins.values()) m.delete(id);
    return had;
  }
  // 不再观看（连接断开），但人还在寺里（暂离）：别人照样看得到他
  stopViewing(v) {
    for (const s of this.sets.get(v) || []) this.watch(s, v, false);
    this.sets.delete(v); this.pins.delete(v);
  }
}
