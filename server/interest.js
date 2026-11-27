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
// - 区域（#75）：殿、讲堂（WORLD.regions）里面的人只看得到同一个区域里的人；外面的人只看得到外面的人。
//   门口例外：门里门外 doorM 米内的人互相看得到（画面画得淡一点）。区域里有几个人另外算（counts），发给所有人。
// - 用 cell 米的网格索引，从自己的格子一圈一圈往外找，找到够多的人就停，不两两比较所有人。
// - pin(v, id, until)：在 until 之前强制让 v 看得到 id（例如 id 向 v 鞠躬，v 必须看得到是谁）。
//   名单满了就不再 pin，这时被鞠躬的人照样收到鞠躬（只是名单上没有对方，画面不画弧线）。
const EMPTY = new Set();
const bbox = (poly) => [Math.min(...poly.map((p) => p[0])), Math.max(...poly.map((p) => p[0])), Math.min(...poly.map((p) => p[1])), Math.max(...poly.map((p) => p[1]))];
const inPoly = (x, z, poly) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, zi] = poly[i], [xj, zj] = poly[j]; if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c; } return c; };
// 格子的键用数字（比字串 "x,z" 快）：地图在 ±32,000 格以内
const cellKey = (cx, cz) => (cx + 32768) * 65536 + (cz + 32768);

export class Interest {
  constructor({ k, exit, max, cell = 2, core = 12, stayX = 2, stayM = 3, incremental = true, regions = {}, doorM = 3 }) {
    // 区域：[{ id, poly, box, door }]；rg：人 -> 第几个区域（-1 = 外面）；atDoor：人 -> 在第几个区域的门口（-1 = 不在）
    this.regions = Object.entries(regions).map(([id, r]) => ({ id, poly: r.poly, door: r.door, box: bbox(r.poly) }));
    this.doorM = doorM; this.rg = new Map(); this.atDoor = new Map(); this.counts = Object.fromEntries(this.regions.map((r) => [r.id, 0])); this.cn = new Set(); // cn：算进区域人数的人
    this.pinDirty = new Set(); // 上次重算之后有新 pin 的观看者
    // 增量（#72）：index() 记下哪些格子有人动过（stamp：格子 -> 第几次 index）。观看者上次重算之后，
    // 他"算得到的范围"（reach.r：第 exit 名和留着的距离，取大的）里没有格子动过、也没有 pin，结果一定一样，就不重算。
    this.incremental = incremental; this.tick = 0; this.stamp = new Map(); this.reach = new Map();
    this.k = k; this.exit = Math.max(k, exit); this.max = Math.max(this.exit, max ?? this.exit); this.cell = cell;
    this.core = Math.min(core, k); this.stayX = stayX; this.stayM = stayM;
    this.sets = new Map();     // 观看者 -> Set(看得到的人)（不含自己）
    this.watchers = new Map(); // 被看的人 -> Set(看得到他的观看者)：反向索引，转发时用
    this.pins = new Map();     // 观看者 -> Map(id -> 到期时间)
    this.grid = new Map(); this.pos = new Map(); this.bounds = null;
    this.stats = { checked: 0, skipped: 0 }; // 测试、指标用：一共算了几次距离、增量跳过了几个观看者
    this._ids = []; this._d2 = new Float64Array(256); this._idx = new Int32Array(256); // near() 重复使用的暂存
    this._nid = []; this._nd = new Float64Array(128); // near() 的结果
    // #122 第 2 步（server/aoi.js）：不是 null 时，改到位置和名单的操作照顺序记在这里，送给另一个核上的副本照做（replay）。要 incremental（靠它找出谁动过）
    this.ops = null; this.wpos = null; // wpos：副本自己的位置表
  }
  // 每个人下次都全部重算（worker 停了、改在主线程算时）
  invalidate() { this.reach.clear(); }

  // positions: Map(id -> {x, z})，寺里所有的人（含暂离）
  // counted(id)：这个人算不算进区域人数（只算在线的，和全寺人数 count 同一个标准，#101）；没给就全部算
  index(positions, counted = null) {
    this.tick++;
    // 有人动过（任何一点点都算：不动的人位置完全不变，小的变动累积起来也会换人，#92 Codex）、新来、离开：
    // 他原来和现在的格子都记下这次。上一次的位置自己另存一份（调用的人可能改同一个 Map）
    // 为了少产生垃圾（#72：1,000 人时 GC 占 19%），上一次的位置、格子的名单都原地重复使用，不每次新建
    if (this.incremental) {
      const prev = this.prev || (this.prev = new Map()), t = this.tick; // prev：id -> [x, z, 这次看到的 tick]
      const mark = (x, z) => this.stamp.set(cellKey(Math.floor(x / this.cell), Math.floor(z / this.cell)), t);
      for (const [id, p] of positions) {
        const o = prev.get(id);
        if (!o) { prev.set(id, [p.x, p.z, t]); mark(p.x, p.z); if (this.ops) this.ops.push(['m', id, p.x, p.z]); continue; }
        if (o[0] !== p.x || o[1] !== p.z) { mark(o[0], o[1]); mark(p.x, p.z); o[0] = p.x; o[1] = p.z; if (this.ops) this.ops.push(['m', id, p.x, p.z]); }
        o[2] = t;
      }
      for (const [id, o] of prev) if (o[2] !== t) { mark(o[0], o[1]); prev.delete(id); if (this.ops) this.ops.push(['x', id]); } // 离开了
    }
    for (const list of this.grid.values()) list.length = 0;
    this.pos = positions;
    if (this.regions.length) {
      this.rg.clear(); this.atDoor.clear(); this.cn.clear();
      const counts = Object.fromEntries(this.regions.map((r) => [r.id, 0])), D2 = this.doorM ** 2;
      for (const [id, p] of positions) {
        let r = -1, d = -1;
        for (let i = 0; i < this.regions.length; i++) {
          const R = this.regions[i], [x0, x1, z0, z1] = R.box;
          if (r < 0 && p.x >= x0 && p.x <= x1 && p.z >= z0 && p.z <= z1 && inPoly(p.x, p.z, R.poly)) { r = i; if (!counted || counted(id)) { counts[R.id]++; this.cn.add(id); } }
          if (d < 0 && R.door && (p.x - R.door.x) ** 2 + (p.z - R.door.z) ** 2 <= D2) d = i;
        }
        this.rg.set(id, r); if (d >= 0) this.atDoor.set(id, d);
      }
      this.counts = counts;
    }
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (const [id, p] of positions) {
      const cx = Math.floor(p.x / this.cell), cz = Math.floor(p.z / this.cell), key = cellKey(cx, cz);
      let list = this.grid.get(key); if (!list) this.grid.set(key, (list = []));
      list.push(id);
      if (cx < x0) x0 = cx; if (cx > x1) x1 = cx; if (cz < z0) z0 = cz; if (cz > z1) z1 = cz;
    }
    this.bounds = positions.size ? { x0, x1, z0, z1 } : null;
  }

  // 只把一个人放进（或移到）现在的索引，不重建（#72 第十二次：每个 hello 都 index() 全部人，千人同时重连变成 O(N²)）。
  // 别人的位置照旧是上一次 index() 的（最多晚一批重算的间隔），下一次 index() 照常全部重建、标记格子。
  place(id, p, counted = true) {
    if (this.ops) this.ops.push(['p', id, p.x, p.z]);
    this.reach.delete(id); // 他的名单一定要重算：同一个 token 换了连线、旧的还开着时，名单和 reach 还在，但位置可能变了（#121 Codex）
    const old = this.pos.get(id);
    if (old) { const l = this.grid.get(cellKey(Math.floor(old.x / this.cell), Math.floor(old.z / this.cell))); const i = l ? l.indexOf(id) : -1; if (i >= 0) l.splice(i, 1); }
    this.pos.set(id, p);
    const cx = Math.floor(p.x / this.cell), cz = Math.floor(p.z / this.cell), key = cellKey(cx, cz);
    let list = this.grid.get(key); if (!list) this.grid.set(key, (list = []));
    list.push(id);
    const b = this.bounds;
    this.bounds = b ? { x0: Math.min(b.x0, cx), x1: Math.max(b.x1, cx), z0: Math.min(b.z0, cz), z1: Math.max(b.z1, cz) } : { x0: cx, x1: cx, z0: cz, z1: cz };
    if (!this.regions.length) return;
    const was = this.rg.get(id) ?? -1;
    if (was >= 0 && this.cn.has(id)) this.counts = { ...this.counts, [this.regions[was].id]: this.counts[this.regions[was].id] - 1 };
    this.cn.delete(id); this.atDoor.delete(id);
    let r = -1, d = -1; const D2 = this.doorM ** 2;
    for (let i = 0; i < this.regions.length; i++) {
      const R = this.regions[i], [x0, x1, z0, z1] = R.box;
      if (r < 0 && p.x >= x0 && p.x <= x1 && p.z >= z0 && p.z <= z1 && inPoly(p.x, p.z, R.poly)) r = i;
      if (d < 0 && R.door && (p.x - R.door.x) ** 2 + (p.z - R.door.z) ** 2 <= D2) d = i;
    }
    this.rg.set(id, r); if (d >= 0) this.atDoor.set(id, d);
    if (r >= 0 && counted) { this.cn.add(id); this.counts = { ...this.counts, [this.regions[r].id]: (this.counts[this.regions[r].id] || 0) + 1 }; }
  }

  // 离 v 最近的 n 个人（不含 v），由近到远，距离完全准确；不够 n 个就全部。回传 [{id, d}]（测试用；update 用 near()）
  nearest(v, n) {
    const m = this.near(v, n), out = new Array(m);
    for (let i = 0; i < m; i++) out[i] = { id: this._nid[i], d: this._nd[i] };
    return out;
  }

  // 同上，但不新建物件：结果放在 this._nid（id）和 this._nd（距离），回传有几个
  near(v, n) {
    const p = this.pos.get(v); if (!p || !this.bounds || n <= 0) return 0;
    const C = this.cell, cx = Math.floor(p.x / C), cz = Math.floor(p.z / C);
    let { x0, x1, z0, z1 } = this.bounds;
    // 在区域里的人，看得到的只有这个区域里（和门口）的人：只扫那个范围，不扫全寺（讲堂里人少时，原来会一圈一圈扫到地图的边，#101 Codex）
    const w = this.scanBox(v), sb = w && { x0: Math.floor(w[0] / C), x1: Math.floor(w[1] / C), z0: Math.floor(w[2] / C), z1: Math.floor(w[3] / C) };
    if (sb) { x0 = Math.max(x0, sb.x0); x1 = Math.min(x1, sb.x1); z0 = Math.max(z0, sb.z0); z1 = Math.min(z1, sb.z1); }
    const maxR = Math.max(cx - x0, x1 - cx, cz - z0, z1 - cz, 0);
    const ids = this._ids; let d2 = this._d2, m = 0;
    for (let r = 0; r <= maxR; r++) {
      for (let dx = -r; dx <= r; dx++) {
        const edge = dx === -r || dx === r; // 这一圈：左右两边整列，上下只取两端
        for (let dz = -r; dz <= r; dz += edge ? 1 : 2 * r || 1) {
          if (sb && (cx + dx < sb.x0 || cx + dx > sb.x1 || cz + dz < sb.z0 || cz + dz > sb.z1)) continue;
          const list = this.grid.get(cellKey(cx + dx, cz + dz)); if (!list) continue;
          for (const id of list) {
            if (id === v || !this.canSee(v, id)) continue;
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
    idx.subarray(0, take).sort((a, b) => d2[a] - d2[b]);
    if (this._nd.length < take) { this._nd = new Float64Array(Math.max(take, this._nd.length * 2)); }
    for (let i = 0; i < take; i++) { const j = idx[i]; this._nid[i] = this._ids[j]; this._nd[i] = Math.sqrt(d2[j]); }
    return take;
  }

  // p 附近 r 米内的格子，在第 since 次 index 之后有没有人动过（范围太大就当作有）
  changedNear(p, r, since) {
    if (!Number.isFinite(r)) return true;
    const C = this.cell, x0 = Math.floor((p.x - r) / C), x1 = Math.floor((p.x + r) / C), z0 = Math.floor((p.z - r) / C), z1 = Math.floor((p.z + r) / C);
    if ((x1 - x0 + 1) * (z1 - z0 + 1) > 900) return true;
    for (let cx = x0; cx <= x1; cx++) for (let cz = z0; cz <= z1; cz++) { const s = this.stamp.get(cellKey(cx, cz)); if (s !== undefined && s > since) return true; }
    return false;
  }

  // v 看不看得到 id（区域，#75）：同一个区域（或都在外面）；或两人在同一个门口，一个在那个区域里、一个在外面
  canSee(v, id) {
    if (!this.regions.length) return true;
    const a = this.rg.get(v) ?? -1, b = this.rg.get(id) ?? -1;
    if (a === b) return true;
    const d = this.atDoor.get(v);
    return d !== undefined && d === this.atDoor.get(id) && (a === d || b === d) && (a === -1 || b === -1);
  }
  // v 看得到的人可能在的范围（世界座标 [x0, x1, z0, z1]）：在区域里就是区域的外框，在门口再加上门口那一圈；在外面是 null（全寺）
  scanBox(v) {
    if (!this.regions.length) return null;
    const r = this.rg.get(v) ?? -1; if (r < 0) return null;
    const R = this.regions[r]; let [x0, x1, z0, z1] = R.box;
    if (this.atDoor.get(v) === r && R.door) { const d = R.door, m = this.doorM; x0 = Math.min(x0, d.x - m); x1 = Math.max(x1, d.x + m); z0 = Math.min(z0, d.z - m); z1 = Math.max(z1, d.z + m); }
    return [x0, x1, z0, z1];
  }
  // 人不够时的 reach：区域里的人是到那个范围最远的角（再多一格），外面的人是无限大
  reachAll(v, p) {
    const w = this.scanBox(v); if (!w) return Infinity;
    const dx = Math.max(p.x - w[0], w[1] - p.x), dz = Math.max(p.z - w[2], w[3] - p.z);
    return Math.hypot(dx, dz) + this.cell;
  }
  regionOf(id) { const r = this.rg.get(id) ?? -1; return r < 0 ? null : this.regions[r].id; }

  // pin 在上次重算之后没变：没有新的 pin（force）、也没有到期的。pin 只在这两个时候改变名单，
  // 所以有 pin 的人照样可以跳过（原来有 pin 就一定重算：1,000 人同时鞠躬后，pinMs 内几乎每个人每批都重算，#72 第九次每分钟的长暂停）
  pinsStable(v, now) {
    if (this.pinDirty.has(v)) return false;
    const m = this.pins.get(v); if (!m || !m.size) return true;
    for (const until of m.values()) if (until < now) return false;
    return true;
  }

  // 世界座标的范围 [x0, x1, z0, z1] 里的格子，在第 since 次 index 之后有没有人动过
  changedIn(w, since) {
    const C = this.cell, x0 = Math.floor(w[0] / C), x1 = Math.floor(w[1] / C), z0 = Math.floor(w[2] / C), z1 = Math.floor(w[3] / C);
    if ((x1 - x0 + 1) * (z1 - z0 + 1) > 2500) return true;
    for (let cx = x0; cx <= x1; cx++) for (let cz = z0; cz <= z1; cz++) { const s = this.stamp.get(cellKey(cx, cz)); if (s !== undefined && s > since) return true; }
    return false;
  }

  // 有新的 pin：下次重算这个人时不能跳过（pinsStable）
  // dirty：下次重算这个人时不能跳过。对方原来就在名单上时不用（只是续 pin）：名单现在就是全部重算的结果，到期时照样会重算（#72 第十一次）
  pin(v, id, until, dirty = true) { let m = this.pins.get(v); if (!m) this.pins.set(v, (m = new Map())); m.set(id, until); if (dirty) this.pinDirty.add(v); }

  // 重算这些观看者的名单。返回 [{ v, enter: [id], exit: [id] }]（只列出有变化的）
  update(viewers, now = 0) {
    const out = [];
    for (const v of viewers) {
      const p = this.pos.get(v); if (!p) continue;
      const last = this.reach.get(v);
      if (this.incremental && last && this.sets.has(v) && this.pinsStable(v, now) && !(last.box ? this.changedIn(last.box, last.tick) || this.changedNear(p, 0, last.tick) : this.changedNear(p, last.r, last.tick))) { this.stats.skipped++; continue; }
      this.pinDirty.delete(v);
      const cur = this.sets.get(v) || EMPTY, next = new Set();
      const m = this.near(v, this.exit), nid = this._nid, nd = this._nd;
      const kk = Math.min(this.k, m);
      const dk = kk ? nd[kk - 1] : 0, keep = Math.max(this.stayX * dk, dk + this.stayM), keep2 = keep * keep;
      // 这次的结果只跟这个范围里的人有关：人不够 exit 个时，哪里来了人都可能补进来，所以是无限大
      // 人不够 exit 个：外面的人，哪里来了人都可能补进来（无限大）；区域里的人，只跟那个区域（和门口）有关
      const all = m < this.exit, r = all ? this.reachAll(v, p) : Math.max(keep, nd[m - 1]);
      const box = all ? this.scanBox(v) : null; // 区域里的人、人又不够：只要那个范围（区域 + 门口）里的格子没动过，结果就一样
      if (last) { last.tick = this.tick; last.r = r; last.box = box; } else this.reach.set(v, { tick: this.tick, r, box });
      for (let i = 0; i < Math.min(this.core, m); i++) next.add(nid[i]); // 身边的人一定在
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
      for (let i = 0; i < m && next.size < this.max; i++) if (cur.has(nid[i])) next.add(nid[i]); // 还在前 exit 名
      for (const id of cur) { // 离得不够远：留着
        if (next.size >= this.max) break;
        if (next.has(id)) continue;
        const q = this.pos.get(id); if (!q || !this.canSee(v, id)) continue;
        const ex = q.x - p.x, ez = q.z - p.z; if (ex * ex + ez * ez <= keep2) next.add(id);
      }
      for (let i = 0; i < m && next.size < this.k; i++) next.add(nid[i]); // 空位由近到远补到 k
      let enter = null, exit = null; // 有变化才建阵列
      for (const id of next) if (!cur.has(id)) { (enter ||= []).push(id); this.watch(id, v, true); }
      for (const id of cur) if (!next.has(id)) { (exit ||= []).push(id); this.watch(id, v, false); }
      this.sets.set(v, next);
      if (this.ops) { const pm = this.pins.get(v); this.ops.push(['r', v, [...next], pm ? [...pm] : []]); } // 在这里算的（hello）：副本照这个结果
      if (enter || exit) out.push({ v, enter: enter || [], exit: exit || [] });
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
    if (s.has(id)) { this.pin(v, id, until, false); if (this.ops) this.ops.push(['f', v, id, until, 0]); return false; } // 原来就看得到：只续 pin，不用为它重算
    if (s.size >= this.max) return false;
    this.pin(v, id, until);
    s.add(id); this.watch(id, v, true);
    if (this.ops) this.ops.push(['f', v, id, until, 1]);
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
    this.sets.delete(id); this.pins.delete(id); this.reach.delete(id); this.pinDirty.delete(id); // 离开了：不留着（#102 Codex）
    for (const m of this.pins.values()) m.delete(id);
    if (this.ops) this.ops.push(['g', id]);
    return had;
  }
  // 不再观看（连接断开），但人还在寺里（暂离）：别人照样看得到他
  stopViewing(v) {
    for (const s of this.sets.get(v) || []) this.watch(s, v, false);
    this.sets.delete(v); this.pins.delete(v); this.reach.delete(v); this.pinDirty.delete(v);
    if (this.ops) this.ops.push(['s', v]);
  }

  // ---------- #122 第 2 步（server/aoi.js）：副本照主线程记下的操作做，再用自己的位置表重建索引；两边的名单一直一样 ----------
  // m 移动或新来 / x 离开索引 / p hello 放进索引 / g 离开寺 / s 不再观看 / f 鞠躬（照主线程的结果：1 = 加进名单，0 = 只续 pin）/ r 主线程算好的名单和 pin
  replay(ops) {
    const w = this.wpos || (this.wpos = new Map());
    for (const op of ops) {
      switch (op[0]) {
        case 'm': w.set(op[1], { x: op[2], z: op[3] }); break;
        case 'x': w.delete(op[1]); break;
        case 'p': { const p = { x: op[2], z: op[3] }; w.set(op[1], p); this.place(op[1], p); break; }
        case 'g': this.forget(op[1]); break;
        case 's': this.stopViewing(op[1]); break;
        case 'f': { // 名单里没有他就加回来（主线程续 pin 时还看得到他，副本却刚照自己的结果把他移掉；主线程那边不照结果移除，#129 Codex P2）
          const [, v, id, until] = op;
          let s = this.sets.get(v); if (!s) this.sets.set(v, (s = new Set()));
          const add = !s.has(id); if (add) { s.add(id); this.watch(id, v, true); }
          this.pin(v, id, until, add); break;
        }
        case 'r': {
          const [, v, ids, pins] = op;
          for (const id of this.sets.get(v) || []) this.watch(id, v, false);
          const s = new Set(ids); this.sets.set(v, s); for (const id of s) this.watch(id, v, true);
          if (pins.length) this.pins.set(v, new Map(pins)); else this.pins.delete(v);
          this.reach.delete(v); this.pinDirty.delete(v); break;
        }
        default: throw new Error(`不认得的操作 ${op[0]}`);
      }
    }
    this.index(w);
  }
  // 主线程套用副本算好的变化。skip(id)：副本算完之后这个人离开了寺，不加；keep(id)：副本算完之后他向 v 鞠躬（pin），不移除。回传真的变了的 { enter, exit }
  applyDiff(v, enter, exit, skip, keep = () => false) {
    let s = this.sets.get(v); if (!s) this.sets.set(v, (s = new Set()));
    const en = [], ex = [];
    for (const id of exit) if (!keep(id) && s.delete(id)) { this.watch(id, v, false); ex.push(id); }
    let full = false;
    for (const id of enter) if (!s.has(id) && !skip(id)) {
      if (s.size >= this.max) { full = true; continue; } // 结果在路上时鞠躬（pin）已经把名单加到 max：不超过 max（#129 窗口 1）
      s.add(id); this.watch(id, v, true); en.push(id);
    }
    if (full && this.ops) { const pm = this.pins.get(v); this.ops.push(['r', v, [...s], pm ? [...pm] : []]); } // 少加的人副本也不留：照主线程的名单，两边一样
    return { enter: en, exit: ex };
  }
}
