// 静山寺 · 毗耶离城维摩诘宅：丈室变大、三万二千师子座、天女散花（白模，第一稿）。位置和尺寸只从 shared/vimalakirti.js 读；依据、哪些是设计见 docs/sutra/places/vimalakirti.md。
// 怎么变大在 vimalakirti-grow.js（只算数），构件在 vimalakirti-forms.js，人在 vimalakirti-people.js；这里管什么时候画什么。
// 每位访客各看各的（设计）：走到床前才变大；镜头到了室外就还原，室外永远是原来那间小房（经：「悉見如故」）。
// 白模的座由 CPU 一张张放；上材质时搬进顶点着色器，每格只传一个时间。
import * as T from '../vendor/three.module.min.js';
import { DOOR, FIGURES, FLOOR, ROOM } from '../shared/vimalakirti.js';
import { COUNT, TIME, flight, room, seats, wants } from './vimalakirti-grow.js';
import * as F from './vimalakirti-forms.js';
import { people } from './vimalakirti-people.js';

const NEAR = 34, MID = 150, NEAR_LOW = 26, MID_LOW = 84, PETALS = 900, PETALS_LOW = 420;

export async function buildScene({ scene, lowPower, signal }) {
  signal?.throwIfAborted(); const root = new T.Group(), look = { background: scene.background, fog: scene.fog }, mat = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }); root.name = 'vimalakirti';
  const add = (name, geometry) => { const m = new T.Mesh(geometry, mat); m.name = name; m.castShadow = m.receiveShadow = true; root.add(m); return m; };
  add('court', F.court(lowPower)); add('city', F.city(lowPower)); const shell = add('shell', F.shell(lowPower)); add('bed', F.bed(lowPower));
  const walls = add('chamber', F.chamber()), ground = add('floor', F.floor(lowPower)); walls.frustumCulled = ground.frustumCulled = false;
  const who = await people(lowPower, signal); for (const m of who.meshes) { m.material = mat; m.castShadow = true; root.add(m); }

  // ---- 座：近、中、远三档，一张座只归一档（访客能走到的地方不大，分法不用跟着人变） ----
  const [near, mid] = lowPower ? [NEAR_LOW, MID_LOW] : [NEAR, MID], groups = [[], [], []]; for (let i = 0; i < COUNT; i++) { const d = Math.hypot(seats[i * 7] - 4, seats[i * 7 + 2]); groups[d < near ? 0 : d < mid ? 1 : 2].push(i); }
  const thrones = [F.throne(0), F.throne(1), F.throneFar()].map((g, k) => { const m = new T.InstancedMesh(g, mat, groups[k].length); m.name = ['throne', 'throne-mid', 'throne-far'][k]; m.frustumCulled = false; m.instanceMatrix.setUsage(T.DynamicDrawUsage); m.count = 0; root.add(m); return m; });
  const out = [0, 0, 0, 0], place = (t, now) => thrones.forEach((m, k) => { const a = m.instanceMatrix.array; let n = 0; for (const i of groups[k]) { flight(i, t, now, out); if (!out[3]) continue; const o = n++ * 16; a.fill(0, o, o + 16); a[o + 2] = 1; a[o + 5] = 1; a[o + 8] = -1; a[o + 15] = 1; a[o + 12] = out[0]; a[o + 13] = out[1]; a[o + 14] = out[2]; } m.count = n; m.visible = n > 0; m.instanceMatrix.needsUpdate = true; }); // 转 -90°：正面朝西，对着床和访客

  // ---- 花：从天女手边散开。菩萨身上的滑落到地；大弟子身上的停着不掉 ----
  const N = lowPower ? PETALS_LOW : PETALS, petals = new T.InstancedMesh(F.petal(), mat, N), h = (n) => { const s = Math.sin(n * 78.233) * 43758.5453; return s - Math.floor(s); }, pose = new T.Object3D(), d = FIGURES.devi, from = [d.x - .3, FLOOR + d.up + 1.5, d.z + .2]; petals.name = 'petals'; petals.frustumCulled = false; root.add(petals);
  const goals = Array.from({ length: N }, (_, i) => { const kind = i % 6, a = h(i) * 6.283, r = Math.sqrt(h(i + .5)); if (kind < 2) { const p = FIGURES.disciples[i % 3], y = .75 + .72 * h(i + .2), w = y > 1.36 ? .2 : .235; return { x: p.x + Math.cos(a) * w, y: FLOOR + y, z: p.z + Math.sin(a) * w * .8, stick: a }; } if (kind < 4) { const p = [FIGURES.manjusri, ...FIGURES.bodhisattvas][i % 4]; return { x: p.x + Math.cos(a) * (.3 + r * .5), y: FLOOR + .012, z: p.z + Math.sin(a) * (.3 + r * .5) }; } return { x: 3 + Math.cos(a) * r * 4.6, y: FLOOR + .012, z: Math.sin(a) * r * 3 }; });
  const strew = (t) => { let n = 0; goals.forEach((g, i) => { const u = (t - TIME.devi - 1 - h(i + .9) * 7) / 3.2; if (u <= 0) return; const e = Math.min(1, u), out_ = 1 - (1 - e) ** 2, sway = Math.sin(e * 9 + i) * .16 * (1 - e); pose.position.set(from[0] + (g.x - from[0]) * out_ + sway, from[1] + Math.sin(Math.min(1, e * 1.6) * Math.PI) * .5 * (1 - e) + (g.y - from[1]) * e * e, from[2] + (g.z - from[2]) * out_ + sway * .6); pose.rotation.set(g.stick !== undefined ? 1.35 : e < 1 ? e * 7 + i : h(i) * .3, g.stick !== undefined ? Math.PI / 2 - g.stick : i, 0, 'YXZ'); pose.updateMatrix(); petals.setMatrixAt(n++, pose.matrix); }); petals.count = n; petals.visible = n > 0; petals.instanceMatrix.needsUpdate = true; };

  const sun = new T.DirectionalLight(0xfff0d6, 3); sun.position.set(-60, 90, 34); root.add(sun, new T.HemisphereLight(0xdfe8f2, 0xb89a70, 1.6)); scene.fog = new T.Fog(0xe9dcc0, 90, 2600); scene.background = new T.Color(0xe9dcc0); scene.add(root);

  // 镜头不钻进去的实心处：西墙不动，别的三面跟着室变；变大以后门也当作关着，镜头不会退到室外去
  const box = (x0, x1, y0, y1, z0, z1) => ({ x0, x1, y0, y1, z0, z1 }), D = DOOR, W = -ROOM.wall, S = { south: box(W, 1100, 0, 700, ROOM.half, 1100), north: box(W, 1100, 0, 700, -1100, -ROOM.half), east: box(ROOM.long, 1100, 0, 700, -1100, 1100), top: box(0, 1100, FLOOR + ROOM.high, 700, -1100, 1100), door: box(W, 0, 0, 700, 0, 0) }, solids = [box(W, 0, 0, 700, D.half, 1100), box(W, 0, 0, 700, -1100, -D.half), box(W, 0, FLOOR + D.high, 700, -D.half, D.half), ...Object.values(S)];
  let t = 0, start = null, last = null;
  const show = (time, reach = null) => {
    t = time; const now = room(t, reach), key = `${now.long},${now.half},${t < TIME.last + .2 ? t : 0}`; if (key !== last) { last = key; walls.geometry.fit(now); place(t, now); S.south.z0 = now.half; S.north.z1 = -now.half; S.east.x0 = now.long; S.top.y0 = FLOOR + now.high; S.door.z0 = t > 0 ? -D.half : 0; S.door.z1 = t > 0 ? D.half : 0; }
    for (const m of who.devi) m.visible = t >= TIME.devi; strew(t);
  };
  show(0);
  return {
    root, solids, far: 1700, show,
    update(tms, focus, camera) {
      const inside = !camera || camera.position.x > W; shell.visible = !inside; ground.visible = inside; // 室外：只有原来的小房
      if (focus && start === null && inside && wants(focus)) start = tms; if (camera && !inside) start = null;
      if (this.hold === undefined) show(start === null ? 0 : (tms - start) / 1000, focus); else show(this.hold);
    },
    dispose() { root.removeFromParent(); root.traverse((m) => { m.geometry?.dispose(); if (m.isInstancedMesh) m.dispose(); }); mat.dispose(); Object.assign(scene, look); },
  };
}
