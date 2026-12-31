// 静山寺 · 龙宫画面里少算看不到的（#762，docs/sutra/places/naga.md「变快」）：画面一样，只是不送去画，或用不必挖洞的那一种材质。
//   每一件（实例）自己查：镜头外的不画；镜头在水上时，水底的不画（水面不透明，本来就看不到）；镜头在水里时，岸上的不画。
//   剩下的由近到远排，近的先画，后面被挡住的就不用上色。远的可以换粗的那一种（在屏幕上差不到两个像素才换）。
//   挡在镜头和人之间的要打成网点。着色器里只要有 discard，显卡就不能先比深度再上色（同一格慢三四成），所以只有真的碰到那条线的几件才换成会挖洞的材质（cut），别的都用不挖洞的。
// 镜头和人都没动就不重排；看得到的没有变，就不重新上传。
import * as T from '../vendor/three.module.min.js';
import { SEA } from '../shared/naga.js';

const HOLE = 2.3, CELL = 1.6; // 网点最远到那条线 2.15 米；形体照 1.6 米一格记哪里有东西
// 形体在哪几格里：每个三角形隔不到半格取一点。大的一件要算几十到上百毫秒，所以中间 yield，由 ready 在背后一点点算
export function* cells(g) {
  const p = g.attributes.position, ix = g.index, b = g.boundingBox, at = [b.min.x, b.min.y, b.min.z], n = [b.max.x - at[0], b.max.y - at[1], b.max.z - at[2]].map((v) => Math.floor(v / CELL) + 1), on = new Uint8Array(n[0] * n[1] * n[2]), v = [0, 1, 2].map(() => new T.Vector3());
  for (let i = 0, m = ix ? ix.count : p.count, work = 0; i < m; i += 3) {
    v.forEach((q, j) => q.fromBufferAttribute(p, ix ? ix.getX(i + j) : i + j)); const s = Math.max(1, Math.ceil(Math.max(v[0].distanceTo(v[1]), v[1].distanceTo(v[2]), v[2].distanceTo(v[0])) / CELL * 2)); if ((work += 20 + s * s) > 20000) { work = 0; yield; }
    for (let a = 0; a <= s; a++) for (let c = 0; c <= s - a; c++) { const k = a / s, l = c / s, o = 1 - k - l, f = (e, d) => Math.min(n[d] - 1, Math.max(0, Math.floor((v[0][e] * o + v[1][e] * k + v[2][e] * l - at[d]) / CELL))); on[(f('y', 1) * n[2] + f('z', 2)) * n[0] + f('x', 0)] = 1; }
  }
  return { at, n, on };
}

const gap = (v, i) => Math.max(0, i * CELL - v, v - (i + 1) * CELL); // 离第 i 格的边多远

export function createCull(peek) { // peek：访客的位置，w = 有没有
  const list = [], planes = new Float32Array(24), VP = new T.Matrix4(), last = new Float32Array(36), frustum = new T.Frustum(), spot = new T.Vector3(), eye = new T.Vector3(), mid = new T.Vector3(), way = new T.Vector3(); let seen = false;
  // 这一件碰不碰得到镜头到人的那条线。人脚边的（座、台边、灯脚）不算：矮，挡不住人
  const met = (q, i) => {
    if (!q.cells) return true; // 格子还没算好：先一律用会挖洞的那一种，画出来一样，只是慢一点
    const c = q.cells, inv = q.inv[i] ??= new T.Matrix4().fromArray(q.all, i * 16).invert(), r = HOLE * inv.getMaxScaleOnAxis(), R = Math.ceil(r / CELL), n = Math.min(40, Math.ceil(way.length() / .8)), feet = spot.set(peek.x, peek.y - .9, peek.z).applyMatrix4(inv).y + .1;
    for (let k = 0; k <= n; k++) {
      spot.copy(way).multiplyScalar(k / n * .9).add(eye).applyMatrix4(inv); const x = Math.floor((spot.x - c.at[0]) / CELL), y = Math.floor((spot.y - c.at[1]) / CELL), z = Math.floor((spot.z - c.at[2]) / CELL);
      for (let b = Math.max(0, y - R); b <= Math.min(c.n[1] - 1, y + R); b++) if (c.at[1] + b * CELL > feet) for (let d = Math.max(0, z - R); d <= Math.min(c.n[2] - 1, z + R); d++) for (let a = Math.max(0, x - R); a <= Math.min(c.n[0] - 1, x + R); a++) if (c.on[(b * c.n[2] + d) * c.n[0] + a] && gap(spot.x - c.at[0], a) ** 2 + gap(spot.y - c.at[1], b) ** 2 + gap(spot.z - c.at[2], d) ** 2 < r * r) return true;
    }
    return false;
  };
  // far：远的那一种，beyond 米以外用；cut：会挖洞的那一种；first：先画深度的那一份，跟着近的走
  const add = (mesh, { far = null, beyond = 1e9, cut = null, first = null } = {}) => {
    const n = mesh.count, all = mesh.instanceMatrix.array.slice(), dye = mesh.instanceColor.array.slice(), g = mesh.geometry; g.boundingSphere ?? g.computeBoundingSphere(); g.computeBoundingBox();
    const ball = new Float32Array(n * 6), m = new T.Matrix4(), s = new T.Sphere(), b = new T.Box3(); // 每件的圆心、半径、最低、最高
    for (let i = 0; i < n; i++) { m.fromArray(all, i * 16); s.copy(g.boundingSphere).applyMatrix4(m); b.copy(g.boundingBox).applyMatrix4(m); ball.set([s.center.x, s.center.y, s.center.z, s.radius + .6, b.min.y, b.max.y], i * 6); }
    const kinds = [mesh, far, cut].map((o, j) => { if (!o) return null; if (n > 1) { o.instanceMatrix.setUsage(T.DynamicDrawUsage); o.instanceColor.setUsage(T.DynamicDrawUsage); } if (j) { o.count = 0; o.visible = false; } return { o, was: Array.from({ length: n }, (_, i) => (j ? -1 : i)), count: j ? 0 : n }; });
    seen = false; list.push({ mesh, n, all, dye, ball, kinds, beyond, first, inv: [], cells: null, away: new Float32Array(n), pick: [[], [], []] });
  };
  const run = (camera) => {
    const a = camera.projectionMatrix.elements, w = camera.matrixWorld.elements; let same = seen;
    for (let i = 0; i < 36; i++) { const v = i < 16 ? a[i] : i < 32 ? w[i - 16] : peek.getComponent(i - 32); if (last[i] !== Math.fround(v)) { same = false; last[i] = v; } } if (same) return; seen = true;
    VP.copy(camera.matrixWorld).invert().premultiply(camera.projectionMatrix); frustum.setFromProjectionMatrix(VP); frustum.planes.forEach((p, i) => { planes[i * 4] = p.normal.x; planes[i * 4 + 1] = p.normal.y; planes[i * 4 + 2] = p.normal.z; planes[i * 4 + 3] = p.constant; });
    const X = w[12], Y = w[13], Z = w[14], over = Y > SEA + .5, under = Y < SEA - .5, hole = peek.w > .5; eye.set(X, Y, Z); way.set(peek.x, peek.y, peek.z).sub(eye); const l2 = way.lengthSq() || 1;
    for (const q of list) {
      const { n, ball, away, pick, kinds, beyond } = q; for (const p of pick) p.length = 0;
      for (let i = 0, k = 0; i < n; i++, k += 6) {
        const x = ball[k], y = ball[k + 1], z = ball[k + 2], r = ball[k + 3]; if (over && ball[k + 5] < SEA - 6 || under && ball[k + 4] > SEA + .1) continue;
        let out = false; for (let p = 0; p < 24 && !out; p += 4) out = planes[p] * x + planes[p + 1] * y + planes[p + 2] * z + planes[p + 3] < -r; if (out) continue;
        const d = away[i] = Math.hypot(x - X, y - Y, z - Z) - r; let to = d > beyond && kinds[1] ? 1 : 0;
        if (hole && kinds[2]) { mid.set(x - X, y - Y, z - Z); const t = Math.min(.9, Math.max(0, mid.dot(way) / l2)); if (mid.addScaledVector(way, -t).length() < r + HOLE && met(q, i)) to = 2; }
        pick[to].push(i);
      }
      kinds.forEach((kind, j) => {
        if (!kind) return; const { o, was } = kind, now = pick[j]; now.sort((e, f) => away[e] - away[f]); let same = now.length === kind.count; for (let i = 0; same && i < now.length; i++) same = was[i] === now[i]; if (same) return;
        kind.count = o.count = now.length; o.visible = now.length > 0; if (!j && q.first) { q.first.count = o.count; q.first.visible = o.visible; }
        now.forEach((i, t) => { was[t] = i; if (n > 1) { o.instanceMatrix.array.set(q.all.subarray(i * 16, i * 16 + 16), t * 16); o.instanceColor.array.set(q.dye.subarray(i * 3, i * 3 + 3), t * 3); } }); if (n > 1) o.instanceMatrix.needsUpdate = o.instanceColor.needsUpdate = true;
      });
    }
  };
  // 场景建好以后在背后把每一件的格子算好（#783：以前第一次走近大殿、龙柱时当场算，停 106 到 175 毫秒）。rest：warm.js 的 pacer
  const ready = async (rest) => { for (const q of list) if (q.kinds[2] && !q.cells) { await rest(); q.cells = await rest.run(cells(q.mesh.geometry)); seen = false; } };
  // 每一样全部的件（镜头外的也算）：画影子用（grounded.js）
  const whole = () => list.map(({ mesh, all, kinds }) => ({ name: mesh.name, geometry: mesh.geometry, far: kinds[1]?.o.geometry ?? null, all }));
  return { add, run, ready, whole };
}
