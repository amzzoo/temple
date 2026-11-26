// 静山寺 · 兴趣范围：格子订阅（#122）。每个人只收到附近几格里的人的移动、状态和个人动作。
// 只知道位置和名单，不知道连接（ws）。服务器定时调用 update()，把名单的变化当成 join / leave 发出去。
//
// 规则（#122 正文，窗口 1 22:05:52 的修正）：
// - 地面切成格子。殿、讲堂（WORLD.regions）每个区域一套格子，边长 cellIn（约 4 米）；外面一套，边长 cellOut（约 8 米）。
//   人挤的地方格子小、人少的地方格子大，两边每人看得到的人数差不多。
// - 看得到：你所在的格和周围 8 格（3×3）里的人。区域里外不互通；门口例外：同一个门口 doorM 米内、一里一外的人互相看得到。
// - 粘性：已经看得到的人，还在你周围 5×5 格里就留着，出了 5×5 才 leave，免得站在格子边上一直进进出出。
// - 人少：3×3 里（加上门口那边）不到 core 人，就往外找最近的人补到 core（DECISIONS"尽量人人可见"）。
// - 人太密（候选人超过 kIn = max 的四分之三，80 → 60）：照 #72 的粘性迟滞，只是候选人限在周围的格子里。被鞠躬固定的人先放、
//   最近的 core 人一定在；原来就看得到的人，还在前 kOut（70）名、或离你不超过 max(stayX × 第 kIn 名的距离, 第 kIn 名 + stayM 米)
//   就留着；名单不到 kIn 人才由近到远补新的人。新来的人不会挤掉老面孔：名单一直补满最近的人的话，大家都在走时每人每秒进出多一倍。
// - pin(v, id, until)：在 until 之前强制让 v 看得到 id（id 向 v 鞠躬，v 必须看得到是谁）。名单满了就不 pin，鞠躬照样送到。
// - 增量：格子里的人只在"跨格、新来、离开"时变动（门口进出另外记）。update() 只重算周围 5×5 格有这种变动的观看者；
//   名单满了（要按远近挑）的观看者，5×5 里有人动就重算；人少（往外补）的观看者每次都算（人少本来就便宜）。
//   大殿里坐着不动的人不花计算，也不再每次重建整个索引（#72：原来"最近 k 人"每次都要排序，占服务器忙碌时间约 39%）。
const EMPTY = new Set();
const bbox = (poly) => [Math.min(...poly.map((p) => p[0])), Math.max(...poly.map((p) => p[0])), Math.min(...poly.map((p) => p[1])), Math.max(...poly.map((p) => p[1]))];
const inPoly = (x, z, poly) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, zi] = poly[i], [xj, zj] = poly[j]; if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c; } return c; };
// 格子的键用数字：第 g 套格子（0 = 外面，r + 1 = 第 r 个区域）的 (cx, cz)。地图在 ±32,000 格以内
const cellKey = (g, cx, cz) => g * 4294967296 + (cx + 32768) * 65536 + (cz + 32768);
// 把 (keys[i], ids[i]) 最小的 k 个移到前面 [0, k)，第 k 小的在 k − 1（key 一样时按 id，和整份排序后取前 k 个完全一样）；was 跟着换。Hoare / Wirth 的 quickselect，平均 O(n)
function selectSmallest(ids, keys, n, k, was) {
  if (k <= 0) return;
  let lo = 0, hi = n - 1; const t = k - 1;
  while (lo < hi) {
    const m = (lo + hi) >> 1, pk = keys[m], pid = ids[m]; let i = lo, j = hi;
    while (i <= j) {
      while (keys[i] < pk || (keys[i] === pk && ids[i] < pid)) i++;
      while (keys[j] > pk || (keys[j] === pk && ids[j] > pid)) j--;
      if (i <= j) { const a = ids[i]; ids[i] = ids[j]; ids[j] = a; const b = keys[i]; keys[i] = keys[j]; keys[j] = b; const c = was[i]; was[i] = was[j]; was[j] = c; i++; j--; }
    }
    if (t <= j) hi = j; else if (t >= i) lo = i; else break;
  }
}

export class Interest {
  // max：名单上限（含 pin）；core：人少时至少看得到几个最近的人；cellIn / cellOut：区域里 / 外面的格子边长（米）
  constructor({ max = 80, core = 12, cellIn = 4, cellOut = 8, stayX = 2, stayM = 3, regions = {}, doorM = 3, incremental = true } = {}) {
    this.max = Math.max(1, max); this.core = Math.max(0, Math.min(core, this.max)); this.stayX = stayX; this.stayM = stayM;
    this.kIn = this.max - Math.floor(this.max / 4); this.kOut = this.kIn + Math.floor((this.max - this.kIn) / 2); // 人太密时：补到 kIn（80 → 60）、前 kOut 名（70）不移除（#72 的 k / exit）
    this.cellIn = cellIn; this.cellOut = cellOut; this.doorM = doorM; this.incremental = incremental;
    // 区域：[{ id, poly, box, door }]；门口那一圈里站着谁（一里一外的人互相看得到）
    this.regions = Object.entries(regions).map(([id, r]) => ({ id, poly: r.poly, door: r.door, box: bbox(r.poly) }));
    this.doorCrowd = this.regions.map(() => new Set());
    this.counts = Object.fromEntries(this.regions.map((r) => [r.id, 0])); // 每个区域里有几个（算进人数的）人
    this.ps = new Map();     // 人 -> { x, z, r（区域，-1 = 外面）, g（第几套格子）, cx, cz, door（门口，-1 = 不在）, counted }
    this.cells = new Map();  // 格子 -> Set(人的状态 { id, x, z, … })：重算时直接拿位置，不用再查 ps
    this.bounds = new Map(); // 第几套格子 -> { x0, x1, z0, z1 }（有人到过的格子范围，往外找人时的边界）
    // 增量：tick 每次 index / place / forget 加 1。memStamp：格子里的人上次变动（跨格、新来、离开）；moveStamp：格子里上次有人动；doorStamp：门口那一圈上次变动
    this.tick = 0; this.memStamp = new Map(); this.moveStamp = new Map(); this.doorStamp = this.regions.map(() => 0);
    this.last = new Map();   // 观看者 -> { tick, g, cx, cz, door, mode }：上次重算时的格子和情况（mode：ok / cap 名单满了 / fb 人少往外补）
    this.sets = new Map();     // 观看者 -> Set(看得到的人)（不含自己）
    this.watchers = new Map(); // 被看的人 -> Set(看得到他的观看者)：反向索引，转发时用
    this.pins = new Map();     // 观看者 -> Map(id -> 到期时间)
    this.pinDirty = new Set(); // 上次重算之后有新 pin 的观看者
    this.stats = { checked: 0, skipped: 0 }; // 测试、指标用：一共看了几个候选、增量跳过了几个观看者
    // 第 2 步（server/aoi.js）：不是 null 时，改到索引和名单的操作照顺序记在这里，送给另一个核上的副本照做（apply）
    this.ops = null;
    this._seen = new Set();
    this._ids = []; this._was = []; this._keys = new Float64Array(256); // compute() 重复使用的候选人阵列
  }

  cellOf(g) { return g ? this.cellIn : this.cellOut; }
  regionAt(x, z) {
    for (let i = 0; i < this.regions.length; i++) { const R = this.regions[i], [x0, x1, z0, z1] = R.box; if (x >= x0 && x <= x1 && z >= z0 && z <= z1 && inPoly(x, z, R.poly)) return i; }
    return -1;
  }
  doorAt(x, z) {
    const D2 = this.doorM ** 2;
    for (let i = 0; i < this.regions.length; i++) { const d = this.regions[i].door; if (d && (x - d.x) ** 2 + (z - d.z) ** 2 <= D2) return i; }
    return -1;
  }
  regionOf(id) { const s = this.ps.get(id); return s && s.r >= 0 ? this.regions[s.r].id : null; }
  // v 看不看得到 id 的区域规则（#75）：同一个区域（或都在外面）；或两人在同一个门口，一个在那个区域里、一个在外面
  canSee(v, id) {
    const a = this.ps.get(v), b = this.ps.get(id); if (!a || !b) return false;
    if (a.r === b.r) return true;
    return a.door >= 0 && a.door === b.door && (a.r === a.door || b.r === a.door) && (a.r === -1 || b.r === -1);
  }

  _stamp(map, g, cx, cz) { map.set(cellKey(g, cx, cz), this.tick); }
  _cellAdd(n, g, cx, cz) {
    const k = cellKey(g, cx, cz); let s = this.cells.get(k); if (!s) this.cells.set(k, (s = new Set())); s.add(n);
    const b = this.bounds.get(g); if (!b) this.bounds.set(g, { x0: cx, x1: cx, z0: cz, z1: cz }); else { if (cx < b.x0) b.x0 = cx; if (cx > b.x1) b.x1 = cx; if (cz < b.z0) b.z0 = cz; if (cz > b.z1) b.z1 = cz; }
  }
  _cellDel(n, g, cx, cz) { const s = this.cells.get(cellKey(g, cx, cz)); if (s) s.delete(n); }
  _count(s, sign) { if (s.r >= 0 && s.counted) this.counts[this.regions[s.r].id] += sign; }
  _door(id, from, to) {
    if (from === to) return;
    if (from >= 0) { this.doorCrowd[from].delete(id); this.doorStamp[from] = this.tick; }
    if (to >= 0) { this.doorCrowd[to].add(id); this.doorStamp[to] = this.tick; }
  }
  // 放一个人到（新的）位置：跨格、新来就记下格子的变动；同一格里动了只记"有人动"
  _set(id, x, z, counted) {
    const s = this.ps.get(id);
    if (s && s.x === x && s.z === z) { if (s.counted === counted) return false; this._count(s, -1); s.counted = counted; this._count(s, 1); return true; }
    const r = this.regionAt(x, z), door = this.doorAt(x, z), g = r + 1, C = this.cellOf(g), cx = Math.floor(x / C), cz = Math.floor(z / C);
    if (!s) {
      const n = { id, x, z, r, g, cx, cz, door, counted }; this.ps.set(id, n);
      this._cellAdd(n, g, cx, cz); this._stamp(this.memStamp, g, cx, cz); this._stamp(this.moveStamp, g, cx, cz);
      this._door(id, -1, door); this._count(n, 1);
      return true;
    }
    this._count(s, -1);
    if (s.g !== g || s.cx !== cx || s.cz !== cz) {
      this._cellDel(s, s.g, s.cx, s.cz); this._stamp(this.memStamp, s.g, s.cx, s.cz); this._stamp(this.moveStamp, s.g, s.cx, s.cz);
      this._cellAdd(s, g, cx, cz); this._stamp(this.memStamp, g, cx, cz);
    }
    this._stamp(this.moveStamp, g, cx, cz);
    this._door(id, s.door, door);
    // 站在门口那一圈里走进或走出区域：门口的人没变，但门那一边的观看者看不看得到他变了（他在另一套格子里的旧格可能不在观看者的 5×5 里，#124 Codex）
    if (s.r !== r) { if (door >= 0) this.doorStamp[door] = this.tick; if (s.door >= 0) this.doorStamp[s.door] = this.tick; }
    s.x = x; s.z = z; s.r = r; s.g = g; s.cx = cx; s.cz = cz; s.door = door; s.counted = counted;
    this._count(s, 1);
    return true;
  }
  _remove(id) {
    const s = this.ps.get(id); if (!s) return;
    this._cellDel(s, s.g, s.cx, s.cz); this._stamp(this.memStamp, s.g, s.cx, s.cz); this._stamp(this.moveStamp, s.g, s.cx, s.cz);
    this._door(id, s.door, -1); this._count(s, -1);
    this.ps.delete(id);
  }

  // positions: Map(id -> {x, z})，寺里所有的人（含暂离）。counted(id)：算不算进区域人数（只算在线的，和全寺人数 count 同一个标准，#101）；没给就全部算
  // 只处理有变动的人：没动的人只看一下位置一样就跳过（不重建整个索引）
  index(positions, counted = null) {
    this.tick++;
    const seen = this._seen; seen.clear();
    for (const [id, p] of positions) { seen.add(id); const c = counted ? !!counted(id) : true; if (this._set(id, p.x, p.z, c) && this.ops) this.ops.push(['m', id, p.x, p.z, c]); }
    for (const id of this.ps.keys()) if (!seen.has(id)) { this._remove(id); if (this.ops) this.ops.push(['x', id]); } // 离开了
  }
  // 只把一个人放进（或移到）现在的索引（hello 用，#121）。他的名单一定要重算（同一个 token 换了连线、旧的还开着时，位置可能变了）
  place(id, p, counted = true) { this.tick++; this.last.delete(id); this._set(id, p.x, p.z, !!counted); if (this.ops) this.ops.push(['p', id, p.x, p.z, !!counted]); }

  // 离 v 最近的 n 个看得到的人（不含 v），由近到远，距离完全准确。回传 [{id, d}]
  // 在 v 那套格子里一圈一圈往外找（第 r 圈以外的人距离至少 (r - 1) × 格子边长），再加上门口那边的人
  nearest(v, n) {
    const s = this.ps.get(v); if (!s || n <= 0) return [];
    const found = [], C = this.cellOf(s.g), b = this.bounds.get(s.g);
    const take = (id) => { if (id === v || !this.canSee(v, id)) return; const q = this.ps.get(id); this.stats.checked++; found.push({ id, d: Math.hypot(q.x - s.x, q.z - s.z) }); };
    if (s.door >= 0) for (const id of this.doorCrowd[s.door]) if (this.ps.get(id).g !== s.g) take(id);
    if (b) {
      const maxR = Math.max(s.cx - b.x0, b.x1 - s.cx, s.cz - b.z0, b.z1 - s.cz, 0);
      for (let r = 0; r <= maxR; r++) {
        for (let dx = -r; dx <= r; dx++) {
          const edge = dx === -r || dx === r;
          for (let dz = -r; dz <= r; dz += edge ? 1 : 2 * r || 1) { const l = this.cells.get(cellKey(s.g, s.cx + dx, s.cz + dz)); if (l) for (const q of l) take(q.id); }
        }
        if (found.length >= n) { found.sort((a, b2) => a.d - b2.d || (a.id < b2.id ? -1 : 1)); if (found[n - 1].d <= r * C) return found.slice(0, n); }
      }
    }
    found.sort((a, b2) => a.d - b2.d || (a.id < b2.id ? -1 : 1));
    return found.slice(0, n);
  }

  // pin 在上次重算之后没变：没有新的 pin（force）、也没有到期的（#102、#109）
  pinsStable(v, now) {
    if (this.pinDirty.has(v)) return false;
    const m = this.pins.get(v); if (!m || !m.size) return true;
    for (const until of m.values()) if (until < now) return false;
    return true;
  }
  // 有新的 pin：下次重算这个人时不能跳过。对方原来就在名单上时不用（只是续 pin），到期时照样会重算
  pin(v, id, until, dirty = true) { let m = this.pins.get(v); if (!m) this.pins.set(v, (m = new Map())); m.set(id, until); if (dirty) this.pinDirty.add(v); }

  // 上次重算之后，v 的名单可能变了吗
  _changed(s, L) {
    if (L.mode === 'fb' || s.g !== L.g || s.cx !== L.cx || s.cz !== L.cz || s.door !== L.door) return true;
    if (s.door >= 0 && (this.doorStamp[s.door] > L.tick || L.mode === 'cap')) return true;
    for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) {
      const k = cellKey(s.g, s.cx + dx, s.cz + dz);
      if ((this.memStamp.get(k) || 0) > L.tick) return true;
      if (L.mode === 'cap' && (this.moveStamp.get(k) || 0) > L.tick) return true;
    }
    return false;
  }

  // 照规则算 v 现在的名单（不看增量）。回传 { next: Set, mode }
  // 候选人收进重复使用的阵列（ids / keys = 距离 / was = 原来就看得到），距离只算一次；名单满了用 quickselect，不整份排序（#124：入寺时几百人挤在出生点那一格）
  compute(v, now) {
    const s = this.ps.get(v), cur = this.sets.get(v) || EMPTY, ids = this._ids, was = this._was;
    let keys = this._keys, n = 0, inner = 0;
    const add = (q, isIn) => {
      const c = cur.has(q.id); if (!isIn && !c) return;
      if (n === keys.length) { const k2 = new Float64Array(keys.length * 2); k2.set(keys); this._keys = keys = k2; }
      const dx = q.x - s.x, dz = q.z - s.z; ids[n] = q.id; keys[n] = Math.sqrt(dx * dx + dz * dz); was[n] = c; n++;
    };
    for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) {
      const l = this.cells.get(cellKey(s.g, s.cx + dx, s.cz + dz)); if (!l) continue;
      const in3 = dx >= -1 && dx <= 1 && dz >= -1 && dz <= 1; // 3×3 都看得到；5×5 外圈只留原来就看得到的
      this.stats.checked += l.size;
      for (const q of l) if (q !== s) { add(q, in3); if (in3) inner++; }
    }
    if (s.door >= 0) for (const id of this.doorCrowd[s.door]) { const q = this.ps.get(id); if (q !== s && q.g !== s.g && this.canSee(v, id)) { add(q, true); inner++; } } // 门口一里一外
    let mode = 'ok';
    if (inner < this.core) { // 人少：补到最近的 core 人（人少时候选人本来就少，用 Set 去掉重复）
      mode = 'fb'; const have = new Set(ids.slice(0, n));
      for (const { id } of this.nearest(v, this.core)) if (!have.has(id)) { have.add(id); add(this.ps.get(id), true); }
    }
    const next = new Set(), pins = this.pins.get(v);
    if (pins) for (const [id, until] of [...pins].sort((a, b) => b[1] - a[1])) { // 被鞠躬固定的人先放；名单满了就丢掉放不下的 pin
      if (until < now || !this.ps.has(id) || id === v) pins.delete(id);
      else if (next.size < this.max) next.add(id);
      else pins.delete(id);
    }
    if (next.size) { let m = 0; for (let i = 0; i < n; i++) if (!next.has(ids[i])) { ids[m] = ids[i]; keys[m] = keys[i]; was[m] = was[i]; m++; } n = m; } // 已经放进去的 pin 不再当候选人
    if (n <= this.kIn) { for (let i = 0; i < n && next.size < this.max; i++) next.add(ids[i]); }
    else { // 人太密（候选人超过 kIn）：和 #72 的粘性迟滞一样，原来就看得到的人先留着，空位才补新的人，免得新来一个就挤掉一个
      if (mode === 'ok') mode = 'cap';
      const E = Math.min(n, this.kOut); selectSmallest(ids, keys, n, E, was); // 前 kOut 名（只对这几个排序）
      const top = Array.from({ length: E }, (_, i) => i).sort((a, b) => keys[a] - keys[b] || (ids[a] < ids[b] ? -1 : 1));
      const dK = keys[top[Math.min(this.kIn, E) - 1]], limit = Math.max(this.stayX * dK, dK + this.stayM);
      for (let r = 0; r < Math.min(this.core, E) && next.size < this.max; r++) next.add(ids[top[r]]); // 身边的人一定在
      for (const i of top) if (was[i] && next.size < this.max) next.add(ids[i]);                       // 原来就看得到、还在前 kOut 名
      const keep = []; for (let i = E; i < n; i++) if (was[i] && keys[i] <= limit) keep.push(i);         // 原来就看得到、离得不够远
      keep.sort((a, b) => keys[a] - keys[b] || (ids[a] < ids[b] ? -1 : 1));
      for (const i of keep) { if (next.size >= this.max) break; next.add(ids[i]); }
      for (const i of top) { if (next.size >= this.kIn) break; next.add(ids[i]); }                      // 空位由近到远补到 kIn
    }
    ids.length = 0;
    return { next, mode };
  }

  // 重算这些观看者的名单。返回 [{ v, enter: [id], exit: [id] }]（只列出有变化的）
  update(viewers, now = 0) {
    const out = [];
    for (const v of viewers) {
      const s = this.ps.get(v); if (!s) continue;
      const L = this.last.get(v);
      if (this.incremental && L && this.sets.has(v) && this.pinsStable(v, now) && !this._changed(s, L)) { this.stats.skipped++; continue; }
      this.pinDirty.delete(v);
      const cur = this.sets.get(v) || EMPTY, { next, mode } = this.compute(v, now);
      if (L) { L.tick = this.tick; L.g = s.g; L.cx = s.cx; L.cz = s.cz; L.door = s.door; L.mode = mode; }
      else this.last.set(v, { tick: this.tick, g: s.g, cx: s.cx, cz: s.cz, door: s.door, mode });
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

  // 有人离开寺：从所有名单和格子里拿掉。返回原来看得到他的观看者
  forget(id) {
    const had = [...this.audience(id)];
    for (const v of had) this.sets.get(v)?.delete(id);
    this.watchers.delete(id);
    for (const s of this.sets.get(id) || []) this.watch(s, id, false);
    this.sets.delete(id); this.pins.delete(id); this.last.delete(id); this.pinDirty.delete(id);
    for (const m of this.pins.values()) m.delete(id);
    this.tick++; this._remove(id);
    if (this.ops) this.ops.push(['g', id]);
    return had;
  }
  // 不再观看（连接断开），但人还在寺里（暂离）：别人照样看得到他
  stopViewing(v) {
    for (const s of this.sets.get(v) || []) this.watch(s, v, false);
    this.sets.delete(v); this.pins.delete(v); this.last.delete(v); this.pinDirty.delete(v);
    if (this.ops) this.ops.push(['s', v]);
  }

  // ---------- 第 2 步（server/aoi.js）：副本照主线程记下的操作做，两边的索引和名单一直一样 ----------
  // m 移动 / x 拿出索引 / p hello 放进索引 / g 离开寺 / s 不再观看 / f 鞠躬（照主线程的结果：1 = 加进名单，0 = 只续 pin）/ r 主线程算好的名单和 pin
  apply(op) {
    switch (op[0]) {
      case 'm': this._set(op[1], op[2], op[3], op[4]); break;
      case 'x': this._remove(op[1]); break;
      case 'p': this.place(op[1], { x: op[2], z: op[3] }, op[4]); break;
      case 'g': this.forget(op[1]); break;
      case 's': this.stopViewing(op[1]); break;
      case 'f': { // 名单里没有他就加回来（主线程续 pin 时还看得到他，副本却刚照自己的结果把他移掉；主线程那边不照结果移除，#127 Codex P2）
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
        this.last.delete(v); this.pinDirty.delete(v); break;
      }
      default: throw new Error(`不认得的操作 ${op[0]}`);
    }
  }
  // 主线程套用副本算好的变化。skip(id)：副本算完之后这个人离开了寺，不加；keep(id)：副本算完之后他向 v 鞠躬（pin），不移除。回传真的变了的 { enter, exit }
  applyDiff(v, enter, exit, skip, keep = () => false) {
    let s = this.sets.get(v); if (!s) this.sets.set(v, (s = new Set()));
    const en = [], ex = [];
    for (const id of exit) if (!keep(id) && s.delete(id)) { this.watch(id, v, false); ex.push(id); }
    for (const id of enter) if (!s.has(id) && !skip(id)) { s.add(id); this.watch(id, v, true); en.push(id); }
    return { enter: en, exit: ex };
  }
}
