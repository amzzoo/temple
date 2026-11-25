// 静山寺 · 兴趣范围：每个人只收到离自己最近的 k 个人的移动、状态和个人动作。
// 只知道位置和名单，不知道连接（ws）。服务器定时调用 update()，把名单的变化当成 join / leave 发出去。
//
// - 进入：排在前 k 名就加入；离开：掉出前 exit 名才移除（迟滞，避免在边界上反复进出）。
// - 用 cell 米的网格索引，从自己的格子一圈一圈往外找，找到够多的人就停，不两两比较所有人。
// - pin(v, id, until)：在 until 之前强制让 v 看得到 id（例如 id 向 v 鞠躬，v 必须看得到是谁）。
// - k / exit 是排名的迟滞，不是人数上限；名单的硬上限是 max（含 pin）。名单满了就不再 pin，
//   这时被鞠躬的人照样收到鞠躬（只是名单上没有对方，画面不画弧线）。
export class Interest {
  constructor({ k, exit, max, cell = 2 }) {
    this.k = k; this.exit = Math.max(k, exit); this.max = Math.max(this.exit, max ?? this.exit); this.cell = cell;
    this.sets = new Map();     // 观看者 -> Set(看得到的人)（不含自己）
    this.watchers = new Map(); // 被看的人 -> Set(看得到他的观看者)：反向索引，转发时用
    this.pins = new Map();     // 观看者 -> Map(id -> 到期时间)
    this.grid = new Map(); this.pos = new Map(); this.bounds = null;
    this.stats = { checked: 0 }; // 测试用：一共算了几次距离
  }

  // positions: Map(id -> {x, z})，寺里所有的人（含暂离）
  index(positions) {
    this.grid.clear(); this.pos = positions;
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (const [id, p] of positions) {
      const cx = Math.floor(p.x / this.cell), cz = Math.floor(p.z / this.cell), key = cx + ',' + cz;
      let list = this.grid.get(key); if (!list) this.grid.set(key, (list = []));
      list.push(id);
      x0 = Math.min(x0, cx); x1 = Math.max(x1, cx); z0 = Math.min(z0, cz); z1 = Math.max(z1, cz);
    }
    this.bounds = positions.size ? { x0, x1, z0, z1 } : null;
  }

  // 离 v 最近的至少 n 个人（不含 v），由近到远，距离完全准确
  nearest(v, n) {
    const p = this.pos.get(v); if (!p || !this.bounds) return [];
    const { x0, x1, z0, z1 } = this.bounds, C = this.cell;
    const cx = Math.floor(p.x / C), cz = Math.floor(p.z / C);
    const maxR = Math.max(cx - x0, x1 - cx, cz - z0, z1 - cz);
    const found = [];
    for (let r = 0; r <= maxR; r++) {
      for (let dx = -r; dx <= r; dx++) for (let dz = -r; dz <= r; dz++) {
        if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue; // 只看这一圈
        const list = this.grid.get(cx + dx + ',' + (cz + dz)); if (!list) continue;
        for (const id of list) {
          if (id === v) continue;
          const q = this.pos.get(id); this.stats.checked++;
          found.push({ id, d: Math.hypot(q.x - p.x, q.z - p.z) });
        }
      }
      // 第 r 圈以外的人，距离至少 r × cell：够 n 个、而且第 n 个比这个近，就不用再往外找
      if (found.length >= n) {
        found.sort((a, b) => a.d - b.d);
        if (found[n - 1].d <= r * C) return found;
      }
    }
    return found.sort((a, b) => a.d - b.d);
  }

  pin(v, id, until) { let m = this.pins.get(v); if (!m) this.pins.set(v, (m = new Map())); m.set(id, until); }

  // 重算这些观看者的名单。返回 [{ v, enter: [id], exit: [id] }]（只列出有变化的）
  update(viewers, now = 0) {
    const out = [];
    for (const v of viewers) {
      if (!this.pos.has(v)) continue;
      const cur = this.sets.get(v) || new Set(), next = new Set();
      this.nearest(v, this.exit).forEach((c, i) => { if (i < this.k || (i < this.exit && cur.has(c.id))) next.add(c.id); });
      // pin：新的优先；名单到了 max 就丢掉放不下的 pin（硬预算）
      const pins = this.pins.get(v);
      if (pins) {
        for (const [id, until] of [...pins].sort((a, b) => b[1] - a[1])) {
          if (until < now || !this.pos.has(id) || id === v) pins.delete(id);
          else if (next.has(id)) continue;
          else if (next.size < this.max) next.add(id);
          else pins.delete(id);
        }
      }
      const enter = [...next].filter((id) => !cur.has(id)), exit = [...cur].filter((id) => !next.has(id));
      for (const id of enter) this.watch(id, v, true);
      for (const id of exit) this.watch(id, v, false);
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
  audience(id) { return this.watchers.get(id) || new Set(); }
  visible(v) { return this.sets.get(v) || new Set(); }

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
