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
const NONE = Object.freeze([]); // 共用的空阵列（冻住：谁不小心 push 就会出错）
const bbox = (poly) => [Math.min(...poly.map((p) => p[0])), Math.max(...poly.map((p) => p[0])), Math.min(...poly.map((p) => p[1])), Math.max(...poly.map((p) => p[1]))];
// 不用解构（[a, b] = …）：index() 每个人、每个区域都可能走到这里（#72，和 shared/room.js 同一个原因）
const inPoly = (x, z, poly) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const pi = poly[i], pj = poly[j], xi = pi[0], zi = pi[1], xj = pj[0], zj = pj[1]; if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c; } return c; };
// 格子的键用数字（比字串 "x,z" 快）：地图在 ±32,000 格以内
const cellKey = (cx, cz) => (cx + 32768) * 65536 + (cz + 32768);
// 一格：里面的人（id）和他们的座标、区域（-1 = 外面），四个阵列对齐；只有前 n 个有效（后面是上一次留下的，不读）
// 每次 index() 只把 n 归零、照位置覆写，不用 length = 0：V8 会把阵列的内部表丢掉，push 时又一点一点重新长（#72 第二十次：index 是主线程分配第三多的地方）
const newCell = () => ({ ids: [], x: [], z: [], r: [], n: 0 });

export class Interest {
  // reverse：要不要维护反向索引（被看的人 -> 看得到他的观看者）。只有转发事件要用；worker 的副本只算名单，关掉（#72 第二十七次：3,000 人时副本每秒约 8 万次加减、约一成的核）
  constructor({ k, exit, max, cell = 2, core = 12, stayX = 2, stayM = 3, incremental = true, regions = {}, doorM = 3, far = 0, farMs = 3000, dist = [], distRest = 0, distMs = 10_000, distMax = 0, reverse = true }) {
    this.reverse = reverse;
    // 区域：[{ id, poly, box, door }]；rg：人 -> 第几个区域（-1 = 外面）；atDoor：人 -> 在第几个区域的门口（-1 = 不在）
    this.regions = Object.entries(regions).map(([id, r]) => ({ id, poly: r.poly, door: r.door, box: bbox(r.poly) }));
    this.doorM = doorM; this.rg = new Map(); this.atDoor = new Map(); this.counts = Object.fromEntries(this.regions.map((r) => [r.id, 0])); this.cn = new Set(); // cn：算进区域人数的人
    this.pinDirty = new Set(); // 上次重算之后有新 pin 的观看者
    // 增量（#72）：index() 记下哪些格子有人动过（stamp：格子 -> 第几次 index）。观看者上次重算之后，
    // 他"算得到的范围"（reach.r：第 exit 名和留着的距离，取大的）里没有格子动过、也没有 pin，结果一定一样，就不重算。
    this.incremental = incremental; this.tick = 0; this.stamp = new Map(); this.reach = new Map();
    // 整群不动就三层都不算（#320 实验 A）：每一群（殿外、每个区域、每个门口）最后一次有人动 / 进出是第几次 index（gv）；
    // 观看者三层各自最后一次"确定再算也一模一样"是第几次（gt：v -> [近处, 远处, 更远]，0 = 不确定）。他看得到的群都没在那之后变过，
    // 原来的程序再算（或跳过）的结果一定和现在一样，就不算。只是多一层跳过，结果和原来完全一样（test/interest-equiv.test.js 逐批比对原来的实现）
    this.gv = new Array(2 * this.regions.length + 1).fill(0); this.gt = new Map(); this._mv = [];
    this.cell = cell; this.stayX = stayX; this.stayM = stayM; this.core0 = core;
    this.sets = new Map();     // 观看者 -> Set(看得到的人)（不含自己）
    this.watchers = new Map(); // 被看的人 -> Set(看得到他的观看者)：反向索引，转发时用
    this.pins = new Map();     // 观看者 -> Map(id -> 到期时间)
    this.grid = new Map(); this.pos = new Map(); this.bounds = null;
    this.stats = { checked: 0, skipped: 0, idle: 0 }; // idle：其中整群不动、三层都不算的（#320） // 测试、指标用：一共算了几次距离、增量跳过了几个观看者
    this._ids = []; this._d2 = new Float64Array(256); this._idx = new Int32Array(256); this._pend = new Int32Array(256); // near() 重复使用的暂存
    this._nid = []; this._nd = new Float64Array(128); // near() 的结果
    // #122 第 2 步（server/aoi.js）：不是 null 时，改到位置和名单的操作照顺序记在这里，送给另一个核上的副本照做（replay）。要 incremental（靠它找出谁动过）
    this.ops = null; this.wpos = null; // wpos：副本自己的位置表
    // 名单外的两层（#137）：1 远处 = 排到第 far 名（每 farMs 重算）；2 更远 = far 以外按距离稳定抽样（每 distMs 重算，最多 distMax 人）
    // dist：[[米, 比例 0–1], …] 由近到远，再远用 distRest。layers[0] 就是近处的名单 sets
    this._params({ k, exit, max, core, far, farMs, dist, distRest, distMs, distMax });
    this.layers = [this.sets, new Map(), new Map()]; this.lwatch = [this.watchers]; this.due = [null, new Map(), new Map()];
  }
  _params({ k, exit, max, core = this.core0, far = 0, farMs = 3000, dist = [], distRest = 0, distMs = 10_000, distMax = 0 }) {
    this._ho = null; // 比例改了：抽样的顺序要重排
    this.k = k; this.exit = Math.max(k, exit); this.max = Math.max(this.exit, max ?? this.exit);
    this.core = Math.min(core, k);
    this.far = far > 0 ? Math.max(far, this.max) : 0; this.farOut = this.far ? this.far + Math.floor(this.far / 4) : 0; this.farMs = farMs;
    // 比例是 0 的段也留着当边界（#141 Codex P2）：dist1Pct = 0、dist2Pct = 100 是 50 米内一个都不抽，不是套用下一段的 100%
    this.dist = dist.filter(([m]) => m > 0).sort((a, b) => a[0] - b[0]); this.distRest = distRest; this.distMs = distMs; this.distMax = distMax;
    this.distOn = this.far > 0 && distMax > 0 && (this.dist.some(([, q]) => q > 0) || distRest > 0);
  }
  // 后台改了兴趣范围（#139）：马上换参数，不重启。关掉的层直接清空；每个人下一次都全部重算，远处两层也马上重算。
  // 这里不发消息：调用的人先记下每人原来看得到谁（everyone），重算完再比对，发 join / leave / tier
  configure(opts) {
    this._params(opts);
    for (const l of [1, 2]) if (!this.far || (l === 2 && !this.distOn)) this.layers[l].clear();
    this.due[1].clear(); this.due[2].clear();
    this.invalidate();
  }
  // 每个人下次都全部重算（worker 停了、改在主线程算时）
  invalidate() { this.reach.clear(); this.gt.clear(); }
  // 群的编号（#320）：殿外 -1 -> 0，区域 r -> r + 1，第 d 个区域的门口 -> 区域数 + 1 + d
  _gMark(r, d, t) { const gv = this.gv, a = r + 1; if (gv[a] < t) gv[a] = t; if (d !== undefined && d >= 0) { const b = this.regions.length + 1 + d; if (gv[b] < t) gv[b] = t; } }
  // v 看得到的人只在他自己那一群（同一个区域，或都在外面）和他所在门口的那一群里（canSee）：这两群最后一次有变动是第几次 index
  _gTick(v) {
    const R = this.regions.length; if (!R) return this.gv[0];
    let t = this.gv[(this.rg.get(v) ?? -1) + 1]; const d = this.atDoor.get(v);
    if (d !== undefined) { const u = this.gv[R + 1 + d]; if (u > t) t = u; }
    return t;
  }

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
      // 动过、新来、离开的人（#320）：原来那一群（上一次 index 或 place 算的区域、门口）现在就记下这次；现在那一群等下面区域算好再记
      const mv = this._mv; mv.length = 0;
      for (const [id, p] of positions) {
        const o = prev.get(id);
        if (!o) { prev.set(id, [p.x, p.z, t]); mark(p.x, p.z); if (this.ops) this.ops.push(['m', id, p.x, p.z]); this._gMark(this.rg.get(id) ?? -1, this.atDoor.get(id), t); mv.push(id); continue; }
        if (o[0] !== p.x || o[1] !== p.z) { mark(o[0], o[1]); mark(p.x, p.z); o[0] = p.x; o[1] = p.z; if (this.ops) this.ops.push(['m', id, p.x, p.z]); this._gMark(this.rg.get(id) ?? -1, this.atDoor.get(id), t); mv.push(id); }
        o[2] = t;
      }
      for (const [id, o] of prev) if (o[2] !== t) { mark(o[0], o[1]); prev.delete(id); if (this.ops) this.ops.push(['x', id]); this._gMark(this.rg.get(id) ?? -1, this.atDoor.get(id), t); } // 离开了
    }
    for (const c of this.grid.values()) c.n = 0;
    this.pos = positions;
    if (this.regions.length) {
      this.rg.clear(); this.atDoor.clear(); this.cn.clear();
      const counts = Object.fromEntries(this.regions.map((r) => [r.id, 0])), D2 = this.doorM ** 2;
      for (const [id, p] of positions) {
        let r = -1, d = -1;
        for (let i = 0; i < this.regions.length; i++) {
          const R = this.regions[i], b = R.box;
          if (r < 0 && p.x >= b[0] && p.x <= b[1] && p.z >= b[2] && p.z <= b[3] && inPoly(p.x, p.z, R.poly)) { r = i; if (!counted || counted(id)) { counts[R.id]++; this.cn.add(id); } }
          if (d < 0 && R.door && (p.x - R.door.x) ** 2 + (p.z - R.door.z) ** 2 <= D2) d = i;
        }
        this.rg.set(id, r); if (d >= 0) this.atDoor.set(id, d);
      }
      this.counts = counts;
    }
    if (this.incremental) { const mv = this._mv, t = this.tick; for (let i = 0; i < mv.length; i++) this._gMark(this.rg.get(mv[i]) ?? -1, this.atDoor.get(mv[i]), t); mv.length = 0; }
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (const [id, p] of positions) {
      const cx = Math.floor(p.x / this.cell), cz = Math.floor(p.z / this.cell), key = cellKey(cx, cz);
      let c = this.grid.get(key); if (!c) this.grid.set(key, (c = newCell()));
      const k = c.n++; c.ids[k] = id; c.x[k] = p.x; c.z[k] = p.z; c.r[k] = this.rg.get(id) ?? -1;
      if (cx < x0) x0 = cx; if (cx > x1) x1 = cx; if (cz < z0) z0 = cz; if (cz > z1) z1 = cz;
    }
    this.bounds = positions.size ? { x0, x1, z0, z1 } : null;
  }

  // 只把一个人放进（或移到）现在的索引，不重建（#72 第十二次：每个 hello 都 index() 全部人，千人同时重连变成 O(N²)）。
  // 别人的位置照旧是上一次 index() 的（最多晚一批重算的间隔），下一次 index() 照常全部重建、标记格子。
  place(id, p, counted = true) {
    if (this.ops) this.ops.push(['p', id, p.x, p.z]);
    this.reach.delete(id); this.gt.delete(id); // 他的名单一定要重算：同一个 token 换了连线、旧的还开着时，名单和 reach 还在，但位置可能变了（#121 Codex）
    const old = this.pos.get(id);
    if (old) { // 从原来的格子拿掉：后面的往前移一格，顺序和原来的 splice 一样（距离一样的人，照格子里的顺序决定谁先进名单）
      const c = this.grid.get(cellKey(Math.floor(old.x / this.cell), Math.floor(old.z / this.cell)));
      const i = c ? c.ids.indexOf(id) : -1;
      if (i >= 0 && i < c.n) { c.n--; for (let k = i; k < c.n; k++) { c.ids[k] = c.ids[k + 1]; c.x[k] = c.x[k + 1]; c.z[k] = c.z[k + 1]; c.r[k] = c.r[k + 1]; } }
    }
    this.pos.set(id, p);
    const cx = Math.floor(p.x / this.cell), cz = Math.floor(p.z / this.cell), key = cellKey(cx, cz);
    let cell = this.grid.get(key); if (!cell) this.grid.set(key, (cell = newCell()));
    const at = cell.n++; cell.ids[at] = id; cell.x[at] = p.x; cell.z[at] = p.z; cell.r[at] = -1; // 区域等一下算好再填
    const b = this.bounds;
    this.bounds = b ? { x0: Math.min(b.x0, cx), x1: Math.max(b.x1, cx), z0: Math.min(b.z0, cz), z1: Math.max(b.z1, cz) } : { x0: cx, x1: cx, z0: cz, z1: cz };
    // 下一次 index 之前就重算的人（原来的程序照这时的索引算）也要看得到这个变动：他原来和现在那一群都当作在下一次 index 动过（#320）
    const t1 = this.tick + 1; this._gMark(this.rg.get(id) ?? -1, this.atDoor.get(id), t1);
    if (!this.regions.length) return;
    const was = this.rg.get(id) ?? -1;
    if (was >= 0 && this.cn.has(id)) this.counts = { ...this.counts, [this.regions[was].id]: this.counts[this.regions[was].id] - 1 };
    this.cn.delete(id); this.atDoor.delete(id);
    let r = -1, d = -1; const D2 = this.doorM ** 2;
    for (let i = 0; i < this.regions.length; i++) {
      const R = this.regions[i], b = R.box;
      if (r < 0 && p.x >= b[0] && p.x <= b[1] && p.z >= b[2] && p.z <= b[3] && inPoly(p.x, p.z, R.poly)) r = i;
      if (d < 0 && R.door && (p.x - R.door.x) ** 2 + (p.z - R.door.z) ** 2 <= D2) d = i;
    }
    this.rg.set(id, r); if (d >= 0) this.atDoor.set(id, d); cell.r[at] = r; this._gMark(r, d, t1);
    if (r >= 0 && counted) { this.cn.add(id); this.counts = { ...this.counts, [this.regions[r].id]: (this.counts[this.regions[r].id] || 0) + 1 }; }
  }

  // 有人离开这张图（#414 传送；先 stopViewing、forget）：马上从格子索引、区域人数拿掉，不等下一次 index。
  // 不然下一次 index 之前这张图有人 hello（只放他一个进索引、照旧的格子算名单），会把已经去了别的图的人算进名单。
  // 副本照 'x'（离开索引）做；上一次的位置（prev）留着，下一次 index 照常发现他不在了、标记格子
  unplace(id) {
    const old = this.pos.get(id); if (!old) return;
    if (this.ops) this.ops.push(['x', id]);
    const c = this.grid.get(cellKey(Math.floor(old.x / this.cell), Math.floor(old.z / this.cell)));
    const i = c ? c.ids.indexOf(id) : -1;
    if (i >= 0 && i < c.n) { c.n--; for (let k = i; k < c.n; k++) { c.ids[k] = c.ids[k + 1]; c.x[k] = c.x[k + 1]; c.z[k] = c.z[k + 1]; c.r[k] = c.r[k + 1]; } }
    this.pos.delete(id); this._ho = null; // 抽样的顺序要重排（快取照人数认，拿掉一个、又放进一个时人数一样）
    const r = this.rg.get(id) ?? -1;
    this._gMark(r, this.atDoor.get(id), this.tick + 1); // 他那一群（和门口）当作在下一次 index 动过（和 place 一样）
    if (r >= 0 && this.cn.has(id)) this.counts = { ...this.counts, [this.regions[r].id]: this.counts[this.regions[r].id] - 1 };
    this.cn.delete(id); this.rg.delete(id); this.atDoor.delete(id);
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
    const ids = this._ids, hasR = this.regions.length > 0, a = hasR ? (this.rg.get(v) ?? -1) : -1; let d2 = this._d2, m = 0, inside = 0, seen = 0, pend = this._pend, np = 0;
    // 每一圈只走有人的范围（索引的外框，在区域里再和区域的范围取交集）以内的格子：外面的格子一定没有看得到的人，
    // 跳过不改结果、也不改走到格子的先后（#320 成因 2：殿外的人原来每一圈都整圈查，扫到外框外面）。圈数照旧，每圈的"够了没"照旧算
    const dx0 = x0 - cx, dx1 = x1 - cx, dz0 = z0 - cz, dz1 = z1 - cz;
    for (let r = 0; r <= maxR; r++) {
      const ax = Math.max(-r, dx0), bx = Math.min(r, dx1), az = Math.max(-r, dz0), bz = Math.min(r, dz1);
      for (let dx = ax; dx <= bx; dx++) {
        const edge = dx === -r || dx === r; // 这一圈：左右两边整列，上下只取两端
        for (let dz = edge ? az : -r; dz <= (edge ? bz : r); dz += edge ? 1 : 2 * r || 1) {
          if (dz < az || dz > bz) continue;
          const c = this.grid.get(cellKey(cx + dx, cz + dz)); if (!c) continue;
          const cid = c.ids, X = c.x, Z = c.z, CR = c.r, cn = c.n;
          for (let i = 0; i < cn; i++) {
            // 格子里直接放座标和区域（#72 第十六次：少查两次 Map）；同一个区域（或都在外面）一定看得到，不同的才照门口的规则查
            const id = cid[i]; if (id === v || (hasR && CR[i] !== a && !this.canSee(v, id))) continue;
            const ex = X[i] - p.x, ez = Z[i] - p.z;
            if (m >= d2.length) { const b = new Float64Array(d2.length * 2); b.set(d2); this._d2 = d2 = b; this._idx = new Int32Array(b.length); }
            if (m >= pend.length) { const b = new Int32Array(pend.length * 2); b.set(pend); this._pend = pend = b; }
            ids[m] = id; d2[m] = ex * ex + ez * ez; m++;
          }
        }
      }
      // 第 r 圈以外的人，距离至少 r × cell：已经有 n 个比这个近，就不用再往外找
      // 已经在圈内的人不会再出去（圈只会变大）：只看新来的和上次还在圈外的（#72 第十六次：原来每圈全部重数，人挤时是 O(人数 × 圈数)）
      { const lim = (r * C) ** 2; let k = 0;
        for (let i = 0; i < np; i++) { const j = pend[i]; if (d2[j] <= lim) inside++; else pend[k++] = j; }
        for (let j = seen; j < m; j++) { if (d2[j] <= lim) inside++; else pend[k++] = j; }
        np = k; seen = m;
        if (m >= n && inside >= n) break; }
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
    // 只排这 take 个（几十到一百多个）：插入排序，稳定（和原来的 TypedArray sort 一样，距离一样的照原来的顺序）。
    // 不用 idx.subarray(0, take).sort(比较函数)：V8 每次把它复制成暂存的阵列来排，是名单重算分配最多的一行（#72 第二十次之后量的）
    for (let i = 1; i < take; i++) {
      const x = idx[i], dx = d2[x]; let j = i - 1;
      while (j >= 0 && d2[idx[j]] > dx) { idx[j + 1] = idx[j]; j--; }
      idx[j + 1] = x;
    }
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
  // 到期的 pin 拿掉（#154 ChatGPT）：worker 模式下主线程不跑 update，pin 只在这里清。now 是那一批送出时的时间：
  // 结果在路上时续的 pin 到期时间比它晚，不会被清掉。副本自己在 update 里照同样的 until < now 清，不用另外同步
  prunePins(v, now) { const m = this.pins.get(v); if (!m) return; for (const [id, until] of m) if (until < now) { m.delete(id); this.gt.delete(v); } if (!m.size) this.pins.delete(v); }
  // pin 一改（新的、续的）：名单里 pin 的先后照到期时间排，再算的顺序可能不一样，整群跳过（#320）交还给原来的判断
  pin(v, id, until, dirty = true) { this.gt.delete(v); let m = this.pins.get(v); if (!m) this.pins.set(v, (m = new Map())); m.set(id, until); if (dirty) this.pinDirty.add(v); }

  // ---------- 名单外的两层（#137） ----------
  // 抽样照 id 的哈希（0–1），同一个人抽到了就一直是他，不会忽隐忽现
  // 每次直接算，不留缓存（#152：缓存会跟着"来过的总人数"一直长；直接算和查表差不多快，量过：约 29 / 25 ns 一次）
  hashOf(id) {
    let x = 2166136261; for (let i = 0; i < id.length; i++) { x ^= id.charCodeAt(i); x = Math.imul(x, 16777619); } // FNV-1a，再用 murmur3 的 fmix32 打散（很像的短 id 也分得均匀）
    x ^= x >>> 16; x = Math.imul(x, 0x85ebca6b); x ^= x >>> 13; x = Math.imul(x, 0xc2b2ae35); x ^= x >>> 16;
    return (x >>> 0) / 4294967296;
  }
  // 抽得到的人（哈希小于最大的比例）照（哈希，id）由小到大排好；每次 index 以后、或 place 放进新的人以后才重排
  _hashOrder() {
    const o = this._ho;
    if (o && o.tick === this.tick && o.pos === this.pos && o.size === this.pos.size) return o;
    let top = this.distRest; for (const [, q] of this.dist) if (q > top) top = q;
    const list = [];
    for (const id of this.pos.keys()) { const h = this.hashOf(id); if (h < top) list.push([h, id]); }
    list.sort((a, b) => a[0] - b[0] || (a[1] < b[1] ? -1 : a[1] > b[1] ? 1 : 0));
    const hs = new Float64Array(list.length), ids = new Array(list.length);
    for (let i = 0; i < list.length; i++) { hs[i] = list[i][0]; ids[i] = list[i][1]; }
    return (this._ho = { tick: this.tick, pos: this.pos, size: this.pos.size, ids, hs });
  }
  distPct(d) { for (const [m, q] of this.dist) if (d <= m) return q; return this.distRest; }
  // 反查表只留近处（层 0：每个动作、走动都要找看得到他的人）。远处两层不留（#275）：那两层的人进进出出最多（本机 600 人 stress 量过，
  // 反查表的加减七成是远处两层），用到的只有每 farMs / distMs 发一次位置（照观看者扫，outer）、静坐 / 暂离和离开（都很少，扫一遍）
  _lw(l, id, v, on) { if (!this.reverse || l) return; const W = this.lwatch[l]; let s = W.get(id); if (on) { if (!s) W.set(id, (s = new Set())); s.add(v); } else if (s) { s.delete(v); if (!s.size) W.delete(id); } }
  _layer(l, v) { let s = this.layers[l].get(v); if (!s) this.layers[l].set(v, (s = new Set())); return s; }
  // v 看得到 id 的哪一层：0 近处、1 远处、2 更远、-1 看不到
  layerOf(v, id) { for (let l = 0; l < 3; l++) if (this.layers[l].get(v)?.has(id)) return l; return -1; }
  audienceOf(l, id) {
    this._needReverse();
    if (!l) return this.watchers.get(id) || EMPTY;
    const s = new Set(); for (const [v, S] of this.layers[l]) if (S.has(id)) s.add(v); // 远处两层没有反查表：扫过每个观看者（只给很少发生的事用）
    return s;
  }
  // 远处第 l 层：观看者 -> 他看得到的人（Map(v -> Set)）。照观看者发位置用，不要改它
  outer(l) { return this.layers[l]; }
  _needReverse() { if (!this.reverse) throw new Error('这个 Interest 没有反向索引（reverse: false，worker 的副本）'); }
  // v 看得到的所有人（三层合起来）：Map(id -> 层)
  everyone(v) { const m = new Map(); for (let l = 2; l >= 0; l--) for (const id of this.layers[l].get(v) || []) m.set(id, l); return m; }

  // 近处算好以后，处理远处两层。before：第一次碰到的人原来在哪一层（-1 看不到），最后照它算出 join / leave / 换层
  _outer(v, p, next, nIn, nOut, now) {
    const L1 = this._layer(1, v), L2 = this.distOn ? this._layer(2, v) : null, S = [null, L1, L2];
    const nInS = new Set(nIn), nOutS = new Set(nOut), before = new Map();
    const layerNow = (id) => (nOutS.has(id) ? 0 : !nInS.has(id) && next.has(id) ? 0 : L1.has(id) ? 1 : L2?.has(id) ? 2 : -1);
    const mark = (id) => { if (!before.has(id)) before.set(id, layerNow(id)); };
    const off = (id) => { for (const l of [1, 2]) if (S[l]?.delete(id)) this._lw(l, id, v, false); };
    const put = (l, id) => { mark(id); off(id); if (l > 0) { S[l].add(id); this._lw(l, id, v, true); } }; // l = -1：拿掉
    const dOf = (id) => { const q = this.pos.get(id); return q ? Math.hypot(q.x - p.x, q.z - p.z) : Infinity; };
    const fitsL2 = (id) => L2 && L2.size < this.distMax && this.hashOf(id) < this.distPct(dOf(id));
    for (const id of nIn) { mark(id); off(id); }                                                    // 进了近处
    for (const id of nOut) if (this.pos.has(id) && this.canSee(v, id)) put(1, id); else mark(id);   // 离开近处：先放到远处（不发 leave）
    if (!((this.due[1].get(v) ?? -Infinity) > now)) { // 远处：前 far 名，已经在远处的还在前 farOut 名就留着
      this.due[1].set(v, now + this.farMs);
      const m = this.near(v, this.farOut), nid = this._nid, want = new Set();
      for (let i = 0; i < m; i++) if (L1.has(nid[i]) && !next.has(nid[i])) want.add(nid[i]);
      for (let i = 0; i < Math.min(m, this.far); i++) if (!next.has(nid[i])) want.add(nid[i]);
      for (const id of [...L1]) if (!want.has(id)) { if (fitsL2(id)) put(2, id); else put(-1, id); } // 掉出远处：抽得到就到更远那层
      for (const id of want) if (!L1.has(id)) put(1, id);
    }
    if (L2 && !((this.due[2].get(v) ?? -Infinity) > now)) { // 更远：far 以外的人按距离稳定抽样，太多就留哈希最小的
      this.due[2].set(v, now + this.distMs);
      // 照哈希由小到大找，找到 distMax 个就停：结果和"全部抽完、太多就留哈希最小的"一样（#72 第十六次：原来每人每次扫全寺，3,000 人时是名单重算的大头）
      const cand = [], { ids, hs } = this._hashOrder();
      for (let i = 0; i < ids.length && cand.length < this.distMax; i++) {
        const id = ids[i]; if (id === v || next.has(id) || L1.has(id) || !this.canSee(v, id)) continue;
        const q = this.pos.get(id); if (hs[i] < this.distPct(Math.hypot(q.x - p.x, q.z - p.z))) cand.push(id);
      }
      const want = new Set(cand);
      for (const id of [...L2]) if (!want.has(id)) put(-1, id);
      for (const id of want) if (!L2.has(id)) put(2, id);
    }
    const enter = [], exit = [], tier = [], d = { l1In: [], l1Out: [], l2In: [], l2Out: [] };
    for (const [id, b] of before) {
      const a = next.has(id) ? 0 : L1.has(id) ? 1 : L2?.has(id) ? 2 : -1;
      if (b < 0 && a >= 0) enter.push(id); else if (b >= 0 && a < 0) exit.push(id); else if (a !== b) tier.push([id, a]);
      if (a === 1 && b !== 1) d.l1In.push(id); if (b === 1 && a !== 1) d.l1Out.push(id);
      if (a === 2 && b !== 2) d.l2In.push(id); if (b === 2 && a !== 2) d.l2Out.push(id);
    }
    return { enter, exit, tier, ...d };
  }

  // 近处名单怎么选（update 用）：cur 是原来的名单，near() 的结果已经在 _nid / _nd 里（前 m 名）。
  // 顺便回答（#320）：拿这次的结果 next 当 cur、同样的输入再选一次，顺序会不会一模一样（this._stable）。
  // 再选一次是：身边的人、pin（和这次一样）→ next 里在前 exit 名的照名次 → next 里其他留着的照 next 的顺序。和 next 的顺序一样，
  // 只要这次"补到 k"的人没有排在"还在前 exit 名"的人前面、而且两者不同时有"离得不够远留着"的人（量过：另外真的再选一次，大家都在走时 update 多约一成）
  _pick(v, p, cur, m, keep2, now) {
    const nid = this._nid, next = new Set();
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
    let last = -1, kept = 0, fill = -1; // 还在前 exit 名的最后一个名次、离得不够远留着的人数、补进来的第一个名次
    for (let i = 0; i < m && next.size < this.max; i++) if (cur.has(nid[i])) { const n0 = next.size; next.add(nid[i]); if (next.size > n0) last = i; } // 还在前 exit 名
    for (const id of cur) { // 离得不够远：留着
      if (next.size >= this.max) break;
      if (next.has(id)) continue;
      const q = this.pos.get(id); if (!q || !this.canSee(v, id)) continue;
      const ex = q.x - p.x, ez = q.z - p.z; if (ex * ex + ez * ez <= keep2) { next.add(id); kept++; }
    }
    for (let i = 0; i < m && next.size < this.k; i++) { const n0 = next.size; next.add(nid[i]); if (fill < 0 && next.size > n0) fill = i; } // 空位由近到远补到 k
    this._stable = fill < 0 || (kept === 0 && fill > last);
    return next;
  }

  // 重算这些观看者的名单。返回 [{ v, enter: [id], exit: [id] }]（只列出有变化的）
  // 开了名单外两层（far > 0）时：enter / exit 是三层合起来看得到 / 看不到的人，另外有 tier（[id, 新的层]）和每一层的增减（nIn…l2Out，worker 用）

  // 重算这些观看者的名单。返回 [{ v, enter: [id], exit: [id] }]（只列出有变化的）
  // 开了名单外两层（far > 0）时：enter / exit 是三层合起来看得到 / 看不到的人，另外有 tier（[id, 新的层]）和每一层的增减（nIn…l2Out，worker 用）
  //
  // 整群不动就不算（#320 实验 A）。gt 的 [近处, 远处, 更远] 是第几次 index 时"拿现在的输入再算一次，三层一模一样（含顺序）"：
  // - 近处：真的算过、而且拿结果再选一次顺序也一样（_pick 的 _stable），才记这次；不然记 0。
  // - 远处、更远：真的重算过就记这次（重算完名单就等于要的人，同样的输入再算不会变）；这一次有任何变化又没重算就记 0。
  // v 看得到的人只在他那一群和门口那一群里（canSee），两群从那之后都没人动、进出，pin 也没变（pinsStable、pin() 会清 gt），
  // 原来的程序这时不论跳过还是重算，三层都和现在一样；要模仿的只有它会改的：reach 的 tick（照算过记；没变的范围里没有新记号，之后的判断一样）和远处两层的到期时间。
  // ops（主线程把操作送给 worker 时）不用：原来的程序每次重算都记 r，跳过就少记了
  update(viewers, now = 0) {
    const out = [], G = this.incremental && !this.ops ? this.gt : null;
    for (const v of viewers) {
      const p = this.pos.get(v); if (!p) continue;
      const last = this.reach.get(v);
      const e = G && last ? G.get(v) : undefined;
      if (e && this.sets.has(v) && this.pinsStable(v, now) && this._pinsHere(v)) {
        const g = this._gTick(v);
        if (g <= e[0] && (!(this.far > 0) || (g <= e[1] && (!this.distOn || g <= e[2])))) {
          last.tick = this.tick; this.stats.skipped++; this.stats.idle++;
          if (this.far > 0) {
            if (!((this.due[1].get(v) ?? -Infinity) > now)) this.due[1].set(v, now + this.farMs);
            if (this.distOn && !((this.due[2].get(v) ?? -Infinity) > now)) this.due[2].set(v, now + this.distMs);
          }
          continue;
        }
      }
      const d1 = this.due[1].get(v), d2 = this.due[2].get(v); let e0 = -1, changed = false; // e0：-1 = 近处没有真的算
      const skip = this.incremental && last && this.sets.has(v) && this.pinsStable(v, now) && !(last.box ? this.changedIn(last.box, last.tick) || this.changedNear(p, 0, last.tick) : this.changedNear(p, last.r, last.tick));
      const outerDue = this.far > 0 && (!((this.due[1].get(v) ?? -Infinity) > now) || (this.distOn && !((this.due[2].get(v) ?? -Infinity) > now)));
      if (skip) {
        this.stats.skipped++;
        if (outerDue) { const o0 = this.tm && performance.now(); const r = this._outer(v, p, this.sets.get(v), [], [], now); if (this.tm) this.tm.outer += performance.now() - o0; this._logR(v); if (r.enter.length || r.exit.length || r.tier.length || r.l1In.length || r.l1Out.length || r.l2In.length || r.l2Out.length) { out.push({ v, nIn: [], nOut: [], ...r }); changed = true; } }
      } else {
        this.pinDirty.delete(v);
        const cur = this.sets.get(v) || EMPTY;
        const n0 = this.tm && performance.now(), m = this.near(v, this.exit), nd = this._nd;
        if (this.tm) this.tm.near += performance.now() - n0;
        const kk = Math.min(this.k, m);
        const dk = kk ? nd[kk - 1] : 0, keep = Math.max(this.stayX * dk, dk + this.stayM), keep2 = keep * keep;
        // 这次的结果只跟这个范围里的人有关：人不够 exit 个时，哪里来了人都可能补进来，所以是无限大
        // 人不够 exit 个：外面的人，哪里来了人都可能补进来（无限大）；区域里的人，只跟那个区域（和门口）有关
        const all = m < this.exit, r = all ? this.reachAll(v, p) : Math.max(keep, nd[m - 1]);
        const box = all ? this.scanBox(v) : null; // 区域里的人、人又不够：只要那个范围（区域 + 门口）里的格子没动过，结果就一样
        if (last) { last.tick = this.tick; last.r = r; last.box = box; } else this.reach.set(v, { tick: this.tick, r, box });
        const next = this._pick(v, p, cur, m, keep2, now);
        if (G) e0 = this._stable ? this.tick : 0; // 拿结果再选一次一模一样：同样的输入以后再算也一样
        let enter = null, exit = null; // 有变化才建阵列
        for (const id of next) if (!cur.has(id)) { (enter ||= []).push(id); this.watch(id, v, true); }
        for (const id of cur) if (!next.has(id)) { (exit ||= []).push(id); this.watch(id, v, false); }
        this.sets.set(v, next);
        if (this.far > 0) {
          const o0 = this.tm && performance.now(), r = this._outer(v, p, next, enter || [], exit || [], now);
          if (this.tm) this.tm.outer += performance.now() - o0;
          this._logR(v);
          if (r.enter.length || r.exit.length || r.tier.length || enter || exit || r.l1In.length || r.l1Out.length || r.l2In.length || r.l2Out.length) { out.push({ v, nIn: enter || [], nOut: exit || [], ...r }); changed = true; }
        } else {
          this._logR(v);
          if (enter || exit) { out.push({ v, enter: enter || [], exit: exit || [] }); changed = true; }
        }
      }
      if (G) {
        let s = G.get(v); if (!s) G.set(v, (s = [0, 0, 0]));
        // 近处这次照原来的程序跳过（范围里没人动）：名单和上次真的算的一样。上次的记号有效（真的算过、顺序稳定）就往前推到这一批。
        // 不推的话，大家坐定之后近处一直走这条路，记号停在很早以前，后来走进殿的人让整群跳过永远不成立，远处两层照样到期重算
        // （#320 第四十二次整机、本机 1,000 人 idle：w.update 13.7 → 3.4 毫秒/秒）
        if (e0 >= 0) s[0] = e0; else if (skip && s[0] > 0) s[0] = this.tick;
        if (this.far > 0) { const t = this.tick; s[1] = this.due[1].get(v) !== d1 ? t : changed ? 0 : s[1]; s[2] = this.due[2].get(v) !== d2 ? t : changed ? 0 : s[2]; }
      }
    }
    return out;
  }
  // v 的 pin 对的人都还在（不在了原来的程序重算时会拿掉 pin）
  _pinsHere(v) { const m = this.pins.get(v); if (m) for (const id of m.keys()) if (id === v || !this.pos.has(id)) return false; return true; }

  // 在这里算的（hello）：副本照这个结果（名单、pin、名单外两层和它们下次重算的时间）
  // worker 重开（#139 后台改了兴趣范围）：新的副本是空的，把主线程现在的位置和每个人的三层名单整份送过去
  // 整群跳过的记号（#320）全部清掉：之后每个人照原来的路重算（主线程这时有 ops，本来就不跳过；新的副本是空的，replay 的 r 也会清）
  resyncOps() {
    this.gt.clear();
    if (!this.ops) return;
    for (const [id, o] of this.prev || []) this.ops.push(['m', id, o[0], o[1]]);
    for (const v of this.sets.keys()) this._logR(v);
  }
  _logR(v) {
    if (!this.ops) return;
    const pm = this.pins.get(v), L = (l) => [...(this.layers[l].get(v) || [])];
    this.ops.push(['r', v, [...(this.sets.get(v) || [])], pm ? [...pm] : [], L(1), L(2), this.due[1].get(v) ?? null, this.due[2].get(v) ?? null]);
  }

  watch(id, v, on) {
    if (!this.reverse) return;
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
    let wasOuter = false; for (const l of [1, 2]) if (this.layers[l].get(v)?.delete(id)) { this._lw(l, id, v, false); wasOuter = true; } // 原来在远处（#137）：搬到近处，画面本来就看得到他
    return !wasOuter;
  }

  sees(v, id) { return v === id || !!this.sets.get(v)?.has(id); }
  audience(id) { this._needReverse(); return this.watchers.get(id) || EMPTY; }
  visible(v) { return this.sets.get(v) || EMPTY; }

  // 有人离开寺（或断开不再观看）：从所有名单里拿掉。返回原来看得到他的观看者
  forget(id) {
    if (!this.reverse) return this._forgetScan(id);
    const had = new Set(this.audience(id));
    for (const v of had) this.sets.get(v)?.delete(id);
    this.watchers.delete(id);
    for (const s of this.sets.get(id) || []) this.watch(s, id, false);
    for (const l of [1, 2]) { // 名单外两层也马上拿掉（#137：不能留下假人）
      for (const [v, S] of this.layers[l]) if (S.delete(id)) had.add(v); // 没有反查表：扫过每个观看者（离开每秒几个）
      this.layers[l].delete(id); this.due[l].delete(id);
    }
    this.sets.delete(id); this.pins.delete(id); this.reach.delete(id); this.pinDirty.delete(id); // 离开了：不留着（#102 Codex）
    this._gForget(id, had);
    if (this.ops) this.ops.push(['g', id]);
    return [...had];
  }
  // 好几个人一起离开（#321，#72 P2：宽限期同一个 tick 到期）：结果和照顺序一个一个 forget 完全一样（含每个人回传的观看者顺序），
  // 但名单外两层只扫一遍观看者，不是每个人扫一遍。回传 Map(id -> 原来看得到他的观看者)
  forgetMany(ids) {
    if (!this.reverse || ids.length < 2) return new Map(ids.map((id) => [id, this.forget(id)]));
    const idx = new Map(ids.map((id, i) => [id, i])), had = new Map();
    for (const id of ids) { // 近处有反查表：照顺序做，和 forget 一样
      const h = new Set(this.audience(id));
      for (const v of h) this.sets.get(v)?.delete(id);
      this.watchers.delete(id);
      for (const s of this.sets.get(id) || []) this.watch(s, id, false);
      had.set(id, h);
    }
    for (const l of [1, 2]) {
      for (const [v, S] of this.layers[l]) {
        const iv = idx.has(v) ? idx.get(v) : Infinity; // 一个一个做时，排在前面离开的观看者那时已经不在了
        if (S.size <= idx.size) { for (const id of S) if (idx.has(id) && idx.get(id) < iv) { S.delete(id); had.get(id).add(v); } }
        else for (const id of ids) if (idx.get(id) < iv && S.delete(id)) had.get(id).add(v);
      }
      for (const id of ids) { this.layers[l].delete(id); this.due[l].delete(id); }
    }
    const out = new Map();
    for (const id of ids) {
      this.sets.delete(id); this.pins.delete(id); this.reach.delete(id); this.pinDirty.delete(id);
      this._gForget(id, had.get(id));
      if (this.ops) this.ops.push(['g', id]);
      out.set(id, [...had.get(id)]);
    }
    return out;
  }
  // 好几个人改了状态（静坐、暂离）：远处第 l 层谁看得到他们，扫一遍观看者（#321）。回传 Map(id -> Set(观看者))，顺序和 audienceOf 一样
  audienceOfMany(l, ids) {
    this._needReverse();
    const out = new Map(); for (const id of ids) out.set(id, new Set());
    for (const [v, S] of this.layers[l]) {
      if (S.size <= ids.size) { for (const id of S) if (ids.has(id)) out.get(id).add(v); }
      else for (const id of ids) if (S.has(id)) out.get(id).add(v);
    }
    return out;
  }
  // 离开寺（#320）：名单被改过的人、pin 着他的人都交还给原来的判断；他那一群（和门口）当作在下一次 index 动过（下一次 index 之前重算的人，原来的程序照旧看得到他的位置）
  _gForget(id, had) {
    const G = this.gt; G.delete(id); for (const v of had) G.delete(v);
    for (const [v, m] of this.pins) if (m.delete(id)) G.delete(v);
    this._gMark(this.rg.get(id) ?? -1, this.atDoor.get(id), this.tick + 1);
  }
  // 没有反向索引（worker 的副本）：扫过每个观看者的三层拿掉他。离开很少（每秒几个），3,000 人时一次约几十万分之一秒到几毫秒
  _forgetScan(id) {
    const had = new Set();
    for (let l = 0; l < 3; l++) for (const [v, s] of this.layers[l]) if (s.delete(id)) had.add(v);
    for (const l of [1, 2]) { this.layers[l].delete(id); this.due[l].delete(id); }
    this.sets.delete(id); this.pins.delete(id); this.reach.delete(id); this.pinDirty.delete(id);
    this._gForget(id, had);
    if (this.ops) this.ops.push(['g', id]);
    return [...had];
  }
  // 不再观看（连接断开），但人还在寺里（暂离）：别人照样看得到他
  stopViewing(v) {
    for (const s of this.sets.get(v) || []) this.watch(s, v, false);
    this.sets.delete(v); this.pins.delete(v); this.reach.delete(v); this.pinDirty.delete(v); this.gt.delete(v);
    for (const l of [1, 2]) { for (const s of this.layers[l].get(v) || []) this._lw(l, s, v, false); this.layers[l].delete(v); this.due[l].delete(v); }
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
          const add = !s.has(id); if (add) { s.add(id); this.watch(id, v, true); for (const l of [1, 2]) if (this.layers[l].get(v)?.delete(id)) this._lw(l, id, v, false); }
          this.pin(v, id, until, add); break;
        }
        case 'r': {
          const [, v, ids, pins, l1 = [], l2 = [], due1 = null, due2 = null] = op;
          for (const id of this.sets.get(v) || []) this.watch(id, v, false);
          const s = new Set(ids); this.sets.set(v, s); for (const id of s) this.watch(id, v, true);
          if (pins.length) this.pins.set(v, new Map(pins)); else this.pins.delete(v);
          for (const [l, list, due] of [[1, l1, due1], [2, l2, due2]]) {
            for (const id of this.layers[l].get(v) || []) this._lw(l, id, v, false);
            if (list.length) { const t = new Set(list); this.layers[l].set(v, t); for (const id of t) this._lw(l, id, v, true); } else this.layers[l].delete(v);
            if (due === null) this.due[l].delete(v); else this.due[l].set(v, due);
          }
          this.reach.delete(v); this.pinDirty.delete(v); this.gt.delete(v); break;
        }
        default: throw new Error(`不认得的操作 ${op[0]}`);
      }
    }
    this.index(w);
  }
  // 主线程套用副本算好的变化 d（update 的一笔）。skip(id)：副本算完之后这个人离开了寺，不加；keep(id)：副本算完之后他向 v 鞠躬（pin），不移除。
  // 回传主线程这边真的变了的 { enter, exit, tier }（三层合起来；没开名单外两层时就是近处）
  // applyDiff 每批对每个观看者叫一次（#72 第二十次的分配取样：主线程的 10%）：不新建闭包、Map，暂存重复使用；没有变化回共用的空阵列（冻住的，不能改）
  _dLay(id) { const A = this._ad; return A.near.has(id) ? 0 : A.S1?.has(id) ? 1 : A.S2?.has(id) ? 2 : -1; }
  _dMark(id) { const b = this._ad.before; if (!b.has(id)) b.set(id, this._dLay(id)); }
  _dRm(l, id) { const A = this._ad; this._dMark(id); const S = l === 0 ? A.near : l === 1 ? A.S1 : A.S2; if (S?.delete(id)) this._lw(l, id, A.v, false); }
  _dAdd(l, id, skip) { const A = this._ad; if (skip(id) || this._dLay(id) >= 0) return; this._dMark(id); (l === 0 ? A.near : l === 1 ? A.S1 : A.S2).add(id); this._lw(l, id, A.v, true); }
  applyDiff(d, skip, keep) {
    const v = d.v, near = this._layer(0, v); this.gt.delete(v); // 主线程照 worker 的结果改名单（#320：主线程自己算时才用 gt）
    const A = this._ad || (this._ad = { v: null, near: null, S1: null, S2: null, before: new Map() });
    A.v = v; A.near = near; A.S1 = this.far ? this._layer(1, v) : null; A.S2 = this.distOn ? this._layer(2, v) : null;
    const before = A.before; before.clear();
    const nIn = d.nIn ?? d.enter, nOut = d.nOut ?? d.exit, l1Out = d.l1Out || NONE, l2Out = d.l2Out || NONE, l1In = d.l1In || NONE, l2In = d.l2In || NONE;
    for (let i = 0; i < nOut.length; i++) { const id = nOut[i]; if (!keep || !keep(id)) this._dRm(0, id); }
    for (let i = 0; i < l1Out.length; i++) this._dRm(1, l1Out[i]);
    for (let i = 0; i < l2Out.length; i++) this._dRm(2, l2Out[i]);
    let full = false;
    for (let i = 0; i < nIn.length; i++) {
      const id = nIn[i];
      if (skip(id)) continue;
      if (!near.has(id) && near.size >= this.max) { // 结果在路上时鞠躬（pin）已经把近处加到 max：不超过 max，他留在原来那层（#129 窗口 1）
        // 上面的 l1Out / l2Out 已经把他从原来那层拿掉（worker 要他升层）：放回去，不然就看不到他、发了 leave（#151 ChatGPT）
        full = true; const b = before.get(id); if (b > 0 && this._dLay(id) < 0) this._dAdd(b, id, skip);
        continue;
      }
      this._dRm(1, id); this._dRm(2, id); this._dAdd(0, id, skip);
    }
    for (let i = 0; i < l1In.length; i++) { const id = l1In[i]; if (this._dLay(id) === 2) this._dRm(2, id); this._dAdd(1, id, skip); }
    for (let i = 0; i < l2In.length; i++) this._dAdd(2, l2In[i], skip);
    let enter = NONE, exit = NONE, tier = NONE;
    for (const [id, b] of before) {
      const a = this._dLay(id);
      if (b < 0 && a >= 0) (enter === NONE ? (enter = []) : enter).push(id);
      else if (b >= 0 && a < 0) (exit === NONE ? (exit = []) : exit).push(id);
      else if (a !== b) (tier === NONE ? (tier = []) : tier).push([id, a]);
    }
    before.clear(); A.near = A.S1 = A.S2 = null; // 不留着别人的名单
    if (full) this._logR(v); // 少搬进近处的人副本也不搬：照主线程的三层，两边一样
    return { enter, exit, tier };
  }

}
