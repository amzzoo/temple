// 静山寺 · 善财童子参弥勒的画面（#794）。位置和尺寸只从 shared/maitreya.js 读；经文依据、哪些是设计见 docs/sutra/places/maitreya-tower.md。
// 门外：海边的大庄严园，一座大楼阁，善财合掌立在门前。人走近，弹指一声，门开；从门洞看进去就是里面的真东西（不是贴图）。人过了门，一片光，换成里面，门在身后合上：「入已還閉」。
// 里面比外面大得多：近处一圈真楼阁，中圈几百座粗样，远圈贴图，地里再倒映一遍。座空着，只有光，不画弥勒的像。
import * as T from '../vendor/three.module.min.js';
import { elevation, POOL, DOOR, TOWER, WING, YARD, NEAR, SIDE, SEAT, CROWN, CHILD } from '../shared/maitreya.js';
import { createFinish } from './finish.js';
import { noiseTexture } from './yama-light.js';
import { INNER, OUTER, materials, silhouettes, panorama, dyeOf, dustRows } from './maitreya-light.js';
import { childMaterial, loadChild } from './maitreya-child.js';
import { bed, gardenMaterials, petalRows, plantain, planting, pool, tree, tuft } from './maitreya-garden.js';
import * as F from './maitreya-forms.js';

const Y = new T.Vector3(0, 1, 0), at = (x, y, z, turn = 0, s = 1) => new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromAxisAngle(Y, turn), Array.isArray(s) ? new T.Vector3(...s) : new T.Vector3(s, s, s)), clamp = (v) => Math.min(1, Math.max(0, v)), smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const ASIDE = -5000; // 还没轮到的一边先放在底下：照样编译，看不见

export async function buildScene({ scene, renderer, lowPower: low, signal, first, more, after, play }) {
  signal?.throwIfAborted();
  const fin = createFinish({ renderer, lowPower: low, bevel: .05, signal }), root = new T.Group(), out = new T.Group(), inn = new T.Group(), look = { background: scene.background, fog: scene.fog }; root.name = 'maitreya'; out.name = 'outside'; inn.name = 'inside'; root.add(out, inn);
  const sil = silhouettes(), U = { grain: { value: noiseTexture() }, clock: { value: 0 }, view: { value: new T.Vector2(1280, 720) }, pano: { value: null }, sil: { value: sil }, wash: { value: 0 }, gate: { value: 0 } };
  scene.background = null; scene.fog = null; scene.userData.ground = { elevation, light: { dir: [.7, .52, -.4], cast: .35, soft: .5 } }; scene.add(root);
  if (renderer) { renderer.shadowMap.enabled = false; renderer.toneMapping = T.NeutralToneMapping; renderer.toneMappingExposure = 1; }
  const lamp = new T.DirectionalLight(0xffe6bd, 1.9); lamp.position.set(-.7, .55, .49); root.add(new T.HemisphereLight(0xf4eef4, 0xb59a88, 1.7), lamp); // 只照访客
  const kid = loadChild(signal).catch((e) => { signal?.throwIfAborted(); console.warn('maitreya: figure', e); return null; }); // 善财：边走边下载，画面不等
  const mat = materials(U, low), green = gardenMaterials(U, low), solid = [], ball = new T.Sphere(), one = new T.Matrix4();
  const add = (group, name, geometry, material, order = 0) => { const m = new T.Mesh(geometry, material); m.name = name; m.renderOrder = order; group.add(m); return m; };
  const many = (group, name, geometry, material, list, { hue = null, front = list.length, sort = true } = {}) => { // hue：每座一色瓦；front：前面几座在门里面（x > 0），从门外看进去只画这些
    const m = new T.InstancedMesh(geometry, material, list.length); m.name = name; list.forEach((q, i) => m.setMatrixAt(i, q)); if (hue) geometry.setAttribute('dye', new T.InstancedBufferAttribute(new Float32Array(hue.flat()), 3)); m.computeBoundingSphere(); m.userData.front = front; group.add(m); geometry.computeBoundingSphere();
    if (sort) solid.push({ mesh: m, gap: 0, balls: list.map((q) => { ball.copy(geometry.boundingSphere).applyMatrix4(q); return [...ball.center.toArray(), ball.radius]; }) }); return m; };
  // 一大片的分成四角，镜头背后的不画；各角的瓦色各自一份
  const spread = (name, geometry, material, rows, order) => { const parts = [[], [], [], []]; for (const r of rows) { const p = r.m.elements; parts[(p[12] > 62 ? 1 : 0) + (p[14] > 0 ? 2 : 0)].push(r); } parts.forEach((list, i) => { if (!list.length) return; const g = new T.BufferGeometry(); for (const [k, a] of Object.entries(geometry.attributes)) g.setAttribute(k, a); if (geometry.index) g.setIndex(geometry.index); list.sort((a, b) => (a.m.elements[12] < 1) - (b.m.elements[12] < 1)); const m = many(inn, name + i, g, material, list.map((r) => r.m), { hue: list.map((r) => r.hue), front: list.filter((r) => r.m.elements[12] >= 1).length, sort: order === undefined }); if (order !== undefined) { m.renderOrder = order; m.boundingSphere.center.y *= -1; } }); };
  // 近的用细样、远的用粗样，走近了换；同一座的位置、瓦色不变
  const pairs = [], pair = (name, fine, plain, material, rows, near, size = 17, group = inn) => { const make = (g, tag) => { const m = many(group, name + tag, g, material, rows.map((r) => r.m), { hue: rows.map((r) => r.hue) }); m.userData.pair = true; m.instanceMatrix.setUsage(T.DynamicDrawUsage); m.frustumCulled = false; return m; }; pairs.push({ rows: rows.map((r) => ({ ...r, near: false })), a: make(fine, ''), b: make(plain, '-far'), near, group, size, first: true }); };
  const cone = new T.Frustum(), view = new T.Matrix4(); // 镜头背后的不画
  const slit = new T.Frustum(), a3 = new T.Vector3(), b3 = new T.Vector3(), rim = [[0, -1], [DOOR.top, -1], [DOOR.top, 1], [0, 1]].map(([y, s]) => new T.Vector3(0, y, s * DOOR.half)); // 从门洞看进去：洞口以外的不画
  const choose = (camera, through) => { const eye = camera.position; cone.setFromProjectionMatrix(view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)); if (through) for (let i = 0; i < 6; i++) { const q = slit.planes[i]; if (i > 3) { q.copy(cone.planes[i]); continue; } a3.copy(rim[i]); b3.copy(rim[(i + 1) % 4]); q.setFromCoplanarPoints(eye, a3, b3); if (q.distanceToPoint(a3.set(0, DOOR.top / 2, 0)) < 0) q.negate(); } for (const p of pairs) { if (!p.group.visible || (p.group === inn && inn.position.y < 0 && ready)) continue; const lens = through && p.group === inn ? slit : cone; let change = p.first; for (const r of p.rows) { const e = r.m.elements, k = e[5]; ball.center.set(e[12], e[13] + p.size * .45 * k, e[14]); ball.radius = p.size * .62 * k + 3; const seen = lens.intersectsSphere(ball), d = Math.hypot(e[12] - eye.x, e[13] + 5 - eye.y, e[14] - eye.z), now = d < p.near + (r.near ? 3 : 0); if (now !== r.near || seen !== r.seen) { r.near = now; r.seen = seen; change = true; } } if (!change) continue; p.first = false; for (const [mesh, on] of [[p.a, true], [p.b, false]]) { let n = 0; const dye = mesh.geometry.attributes.dye; for (const r of p.rows) if (r.seen && r.near === on) { mesh.setMatrixAt(n, r.m); dye.setXYZ(n, ...r.hue); n++; } mesh.count = n; mesh.instanceMatrix.needsUpdate = dye.needsUpdate = true; } } };
  const nearFirst = (eye) => { for (const o of solid) { o.gap = Infinity; for (const [x, y, z, r] of o.balls) o.gap = Math.min(o.gap, Math.hypot(x - eye.x, y - eye.y, z - eye.z) - r); } solid.sort((a, b) => a.gap - b.gap).forEach((o, i) => { o.mesh.renderOrder = (o.mesh.parent === inn ? 12 : 0) + i / 100; }); }; // 近的先画
  const smoothed = (m, o = {}) => fin.smooth(m.done(), { pack: ['shine', 0, 8], ground: null, refine: 0, shade: .62, voxels: 2.4e5, turned: true, ...o });

  // ---------- 门外 ----------
  const skyOut = add(out, 'sky', new T.SphereGeometry(10, 24, 16), mat.skyOut, 5); skyOut.frustumCulled = false;
  const ground = add(out, 'ground', new T.PlaneGeometry(7000, 7000).rotateX(-Math.PI / 2), mat.ground, -6); ground.position.y = YARD.y; ground.frustumCulled = false;
  const hole = add(root, 'punch', new T.PlaneGeometry(DOOR.half * 2, DOOR.top).rotateY(-Math.PI / 2).translate(.02, DOOR.top / 2, 0), mat.punch, -5);
  const far = 3600, wall = new T.BufferGeometry(); { const w = DOOR.half, t = DOOR.top, B = 4000, q = (y0, y1, z0, z1) => [[y0, z0], [y0, z1], [y1, z1], [y0, z0], [y1, z1], [y1, z0]].flatMap(([y, z]) => [.03, y, z]); wall.setAttribute('position', new T.Float32BufferAttribute([...q(-B, 0, -B, B), ...q(t, B, -B, B), ...q(0, t, -B, -w), ...q(0, t, w, B)], 3)); }
  const mask = add(root, 'mask', wall, mat.mask, 10); mask.frustumCulled = false; mask.visible = hole.visible = false; // 门洞以外都挡住：里面的东西只从门洞露出来
  const doorSky = add(root, 'door-sky', new T.PlaneGeometry(DOOR.half * 2, DOOR.top).rotateY(-Math.PI / 2).translate(.04, DOOR.top / 2, 0), mat.skyDoor, 30); doorSky.visible = false;
  const wash = add(root, 'wash', new T.PlaneGeometry(2, 2), mat.wash, 99); wash.frustumCulled = false; wash.visible = false;

  // ---------- 走过门、开门 ----------
  let ready = !after, inside = null, leave = -1e9, open = 0, want = 0, armed = false, last = 0; const mode = { pause: 0, get inside() { return inside === true; }, get open() { return open; } };
  const doors = [], doorsIn = []; const skyIn = add(inn, 'inner-sky', new T.SphereGeometry(10, 24, 16), mat.skyIn, 30); skyIn.frustumCulled = false; let floor = null, gate = null, back = null, glowDoor = null;
  const swing = (list, k) => list.forEach((d, i) => { d.rotation.y = d.userData.shut + (i ? 1 : -1) * d.userData.way * k * 1.72; });
  const update = (tms, focus, camera) => {
    const dt = Math.min(.1, Math.max(0, (tms - last) / 1000)); last = tms; U.clock.value = tms / 1000; if (renderer) renderer.getDrawingBufferSize(U.view.value); const eye = camera?.position; if (eye) { nearFirst(eye); } const x = focus?.x ?? -50, z = focus?.z ?? 0, now = x > DOOR.swap;
    if (inside !== null && now !== inside) { leave = tms; armed = false; open = now ? 1 : 0; want = 0; } inside = now;
    if (now && x > 9) armed = true; const call = now ? armed && x < 6 && Math.abs(z) < 5 : ready && x > -9.6 && Math.abs(z) < 6; if (call && !want) { want = 1; if (last > 0) play?.('snap'); } else if (!call && (now || x < -13 || Math.abs(z) > 9)) want = 0;
    const wait = want && open < .001 ? (mode.pause = (mode.pause || 0) + dt) < .28 : (mode.pause = 0, false); if (!wait) open = clamp(open + (want ? dt / 1.7 : -dt / 1.3)); const k = open * open * (3 - 2 * open); swing(now ? doorsIn : doors, k); // 弹指声先响，门再开
    const near = 1 - smooth(0, now ? 1.5 : 1.1, Math.abs(x - DOOR.swap)), after2 = 1 - clamp((tms - leave - 80) / 1000), a = Math.max(near * (now ? .9 : 1) * (now || open > 0 ? 1 : 0), after2 * after2 * (3 - 2 * after2)); U.wash.value = a; wash.visible = a > .003;
    const through = !now && open > .002 && !!eye && eye.x < 0; hole.visible = mask.visible = doorSky.visible = through; out.visible = true; inn.visible = true; out.position.y = now ? ASIDE : 0; inn.position.y = now || through ? 0 : ASIDE; if (ready) { out.visible = !now; inn.visible = now || through; }
    if (camera) choose(camera, through); U.gate.value = through ? 1 : 0; const front = !through && (!eye || eye.x > .1); for (const d of doorsIn) d.visible = front;
    skyIn.visible = !through; if (back) back.visible = !through; if (gate) gate.visible = front; for (const o of inn.children) if (low && /under/.test(o.name)) o.visible = !through; else if (o.isInstancedMesh && !o.userData.pair) o.count = through ? o.userData.front : o.instanceMatrix.count; if (glowDoor) glowDoor.visible = now && open > .002;
  };
  const solids = [-1, 1].map((s) => ({ x0: 0, x1: 21, y0: 0, y1: 44, z0: s < 0 ? -TOWER.half : DOOR.half, z1: s < 0 ? -DOOR.half : TOWER.half })), over = { x0: 0, x1: 21, y0: DOOR.top, y1: 44, z0: -DOOR.half, z1: DOOR.half }, halls = [-1, 1].map((s) => ({ x0: SIDE.x - SIDE.core, x1: SIDE.x + SIDE.core, y0: 0, y1: 5, z0: s * SIDE.z - SIDE.core, z1: s * SIDE.z + SIDE.core }));
  const part = { update, far, pitch: -.02, get solids() { return inside ? halls : [...solids, over]; } };

  { const g = await smoothed(F.tower(fin, low), { ground: 0 }); many(out, 'tower', g, mat.tower, [at(TOWER.x, 0, 0, -Math.PI / 2)]); }
  many(out, 'terrace', await smoothed(F.terrace(fin), { shade: .3 }), mat.out, [at(0, 0, 0)]);
  const frame = new F.Kit(fin); F.doorway(frame, false); many(out, 'frame', await smoothed(frame), mat.out, [at(-.02, 0, 0, -Math.PI / 2)]);
  const leafG = await smoothed(F.leaf(fin)); for (const s of [-1, 1]) { const m = add(out, 'leaf', leafG, mat.out); m.position.set(.1, 0, s * DOOR.half); m.userData = { shut: s < 0 ? -Math.PI / 2 : Math.PI / 2, way: 1 }; m.rotation.y = m.userData.shut; doors.push(m); }
  first?.(part);
  many(out, 'wings', await smoothed(F.wing(fin, low), { ground: 0 }), mat.out, [-1, 1].map((s) => at(WING.x, 0, s * WING.z, -Math.PI / 2))); many(out, 'bridges', await smoothed(F.bridge(fin)), mat.out, [-1, 1].map((s) => at(WING.x, 0, s * (WING.z - WING.r + TOWER.half) / 2, Math.PI / 2)));
  // 园子：花树、海边的树、宝池、花坛、芭蕉、落花
  { const g = planting(low), ground = (x) => (x > -10 ? 0 : YARD.y), rows = (list) => list.map(({ x, z, turn, s: k, hue }) => ({ m: at(x, ground(x), z, turn, k), hue }));
    [3, 11].forEach((seed, k) => pair('trees' + k, tree(true, seed), tree(false, seed), green.sprig, rows(g.trees.filter((_, i) => i % 2 === k)), low ? 14 : 30, 6.8, out));
    { const list = rows(g.shore); const make = () => tree(false, 29, { tile: 1, high: 1.25, wide: .85 }); pair('shore-trees', make(), make(), green.sprig, list, 0, 8, out); } // 一种样子，只是镜头背后的不画
    { const list = rows(g.palms); many(out, 'plantains', plantain(!low), green.sprig, list.map((r) => r.m), { hue: list.map((r) => r.hue) }); }
    many(out, 'beds', await smoothed(bed(fin), { shade: .2 }), mat.out, g.beds.map(([x, z, w, d]) => at(x, YARD.y, z, 0, [w, 1, d]))); many(out, 'flowers', tuft(), green.sprig, g.tufts.map(([x, y, z, t, k]) => at(x, y, z, t, k)), { hue: g.tufts.map((q) => q[5]) });
    const pools = [-1, 1].map((q) => at(POOL.x, YARD.y, q * POOL.z, q < 0 ? Math.PI : 0)); many(out, 'pools', await smoothed(pool(fin), { shade: .3 }), mat.out, pools); many(out, 'water', new T.PlaneGeometry(POOL.hx * 2 - .9, POOL.hz * 2 - .9).rotateX(-Math.PI / 2).translate(0, POOL.water, 0), green.water, pools);
    const list = petalRows(low ? 130 : 380), q = new T.InstancedBufferGeometry(); q.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); q.setIndex([0, 1, 2, 0, 2, 3]); q.setAttribute('spot', new T.InstancedBufferAttribute(new Float32Array(list.flat()), 4)); q.instanceCount = list.length; add(out, 'petals', q, green.petals, 9).frustumCulled = false; }
  { const L = 6.3, list = []; for (const s of [-1, 1]) { for (let z = YARD.stair + .4 + L / 2; z < WING.z + 6; z += L) list.push(at(YARD.x1 + .25, 0, s * z, Math.PI / 2)); for (let x = YARD.x1 + .3 + L / 2; x < 22; x += L) list.push(at(x, 0, s * (WING.z + 7.8))); const X = POOL.hx + POOL.rail, Z = POOL.hz + POOL.rail; for (const q of [-1, 1]) { for (const e of [-.5, .5]) list.push(at(POOL.x + e * X, YARD.y, s * POOL.z + q * Z, 0, [X / L, .86, 1])); list.push(at(POOL.x + q * X, YARD.y, s * POOL.z, Math.PI / 2, [Z * 2 / L, .86, 1])); } } many(out, 'rails-out', await smoothed(F.railing(fin, L, F.OUT)), mat.out, list); }
  more?.();

  // ---------- 门里 ----------
  const mids = F.middle(low), fars = F.distant(low); U.pano.value = await fin.rest.run(panorama([...mids.map(([x, y, z, s, , k], i) => [x, y, z, s, k ? 1 : 0, i]), ...fars.map(([x, y, z, s, k], i) => [x, y, z, s, k, i]), [CROWN.x, 0, 0, CROWN.top, 0, 3]], sil, low));
  const turnIn = (x, z) => Math.atan2(62 - x, -z); // 近处的楼阁都朝着中间
  for (let k = 0; k < 3; k++) pair('pavilion' + k, await smoothed(F.pavilion(fin, k, low), { ground: 0 }), await smoothed(F.coarse(() => F.pavilion(fin, k, true)), { ground: 0 }), mat.near, NEAR.map(([x, y, z, s, q], i) => ({ q, m: at(x, y, z, turnIn(x, z), s), hue: dyeOf(i >> 1) })).filter((r) => r.q === k), low ? 15 : 25);
  { const g = await smoothed(F.hanging(fin), { shade: .3 }), list = NEAR.filter((q) => q[1] > 0); many(inn, 'pendants', g, mat.near, list.map(([x, y, z, s]) => at(x, y, z, 0, s)), { hue: list.map(() => [1, 1, 1]) }); }
  pair('hall', await smoothed(F.hall(fin, low), { ground: 0 }), await smoothed(F.coarse(() => F.hall(fin, true)), { ground: 0 }), mat.near, [-1, 1].map((s, i) => ({ m: at(SIDE.x, 0, s * SIDE.z), hue: dyeOf(i) })), 34, 25);
  // 楼阁里面的楼阁：一座里有一座，大的那两座里再放一圈
  const nest = [-1, 1].flatMap((s) => [[at(SIDE.x, .9, s * SIDE.z, 0, 4.6), 2], ...Array.from({ length: 8 }, (_, i) => { const a = i / 8 * 2 * Math.PI; return [at(SIDE.x + Math.cos(a) * 1.95, .9, s * SIDE.z + Math.sin(a) * 1.95, a, 1.05), i]; })]);
  many(inn, 'nested', await smoothed(F.tiny(fin, 6, 3, !low, true), { shade: .4 }), mat.near, nest.map((q) => q[0]), { hue: nest.map((q) => dyeOf(q[1])) }); many(inn, 'nested-far', F.tiny(fin, 6, 3, false, true).done(), mat.near, NEAR.map(([x, y, z, s], i) => at(x, y + .93 * s, z, i, 2.5 * s)), { hue: NEAR.map((_, i) => dyeOf(i + 2)) });
  many(inn, 'seat', await smoothed(F.seat(fin), { ground: 0 }), mat.one, [at(SEAT.x, 0, 0)]);
  { const L = 4.8, rows = F.railRows(); many(inn, 'rails', await smoothed(F.railing(fin, L)), mat.one, rows.map(([x, z, t, k]) => at(x, 0, z, t, [k, 1, 1]))); }
  // 中圈：两种粗样，再加最高的一座；under 是地里倒映的
  for (let k = 0; k < 2; k++) { const shape = () => F.tiny(fin, k ? 4 : 6, k ? 3 : 4), rows = mids.map(([x, y, z, s, t, kind], i) => ({ kind, m: at(x, y, z, t, s), hue: dyeOf(i) })).filter((r) => r.kind === k), more2 = [...NEAR.map(([x, y, z, s, q], i) => ({ kind: q === 1 ? 1 : 0, m: at(x, y, z, 0, 17 * s), hue: dyeOf(i >> 1) })), ...[-1, 1].map((s, i) => ({ kind: 0, m: at(SIDE.x, 0, s * SIDE.z, 0, 25), hue: dyeOf(i) }))].filter((r) => r.kind === k); spread('middle' + k, shape().done(), mat.mid, rows); spread('under' + k, F.coarse(shape).done(), mat.under, [...rows, ...more2], 11); }
  { const g = F.tiny(fin, 8, 11), r = [at(CROWN.x, 0, 0, Math.PI / 8, CROWN.top)]; many(inn, 'crown', g.done(), mat.mid, r, { hue: [dyeOf(3)] }); many(inn, 'crown-under', F.coarse(() => F.tiny(fin, 8, 9)).done(), mat.under, r, { hue: [dyeOf(3)], sort: false }).renderOrder = 11; }
  // 远圈：一张贴图
  { const g = new T.InstancedBufferGeometry(), f = (a, n) => new T.InstancedBufferAttribute(new Float32Array(a), n), rows = [...fars].sort((a, b) => Math.hypot(b[0] - 62, b[2]) - Math.hypot(a[0] - 62, a[2])); g.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('spot', f(rows.flatMap((q) => q.slice(0, 4)), 4)); g.setAttribute('which', f(rows.flatMap((q) => [q[4], q[5]]), 2)); g.setAttribute('dye', f(rows.flatMap((_, i) => dyeOf(i)), 3)); g.instanceCount = rows.length; add(inn, 'far', g, mat.far, 1).frustumCulled = false; add(inn, 'far-under', g, mat.farUnder, 0).frustumCulled = false; }
  { const n = F.nets(low), quads = (list) => { const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('spot', new T.InstancedBufferAttribute(new Float32Array(list.flat()), 4)); g.instanceCount = list.length; return g; };
    add(inn, 'net', F.ribbons(n.lines), mat.net, 6); add(inn, 'beads', quads(n.beads), mat.bead, 7).frustumCulled = false; add(inn, 'dust', quads(dustRows(low ? 160 : 420)), mat.dust, 9).frustumCulled = false; add(inn, 'glow', quads([[SEAT.x + 1.2, 4.9, 0, 9], [CROWN.x - 8, 30, 0, 46]]), mat.glow, 5).frustumCulled = false;
    const hang = n.mirrors.map(([x, y, z, r]) => new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromUnitVectors(Y, new T.Vector3(x < 40 ? -.55 : 40 - x + 4, -.12 * Math.abs(z), -z * (x < 40 ? .16 : 1)).normalize()), new T.Vector3(r, r, r))); many(inn, 'mirror-frames', await smoothed(F.mirrorFrame(fin), { shade: .3 }), mat.one, hang, { sort: false }).renderOrder = 13; many(inn, 'mirrors', new T.CircleGeometry(1.02, 40).rotateX(-Math.PI / 2), mat.mirror, hang, { sort: false }).renderOrder = 14; }
  add(inn, 'aura', new T.PlaneGeometry(17, 17).rotateY(-Math.PI / 2), mat.aura, 8).position.set(SEAT.x + 1.35, 5.1, 0);
  { const W = 9000, G = (x0) => new T.PlaneGeometry(W, W * 2).rotateX(-Math.PI / 2).translate(x0 + W / 2, 0, 0); floor = add(inn, 'floor', G(0), mat.floor, 3); back = add(inn, 'floor-back', G(-W), mat.floor, 3); floor.frustumCulled = back.frustumCulled = false; }
  { const f = new F.Kit(fin); F.gatehouse(f); gate = many(inn, 'gate', await smoothed(f, { ground: 0 }), mat.one, [at(0, 0, 0, Math.PI / 2)]); for (const s of [-1, 1]) { const m = add(inn, 'leaf-in', leafG, mat.one, 12.5); m.position.set(-.06, 0, s * DOOR.half); m.userData = { shut: s < 0 ? -Math.PI / 2 : Math.PI / 2, way: -1 }; m.rotation.y = m.userData.shut; doorsIn.push(m); } glowDoor = add(inn, 'door-light', new T.PlaneGeometry(DOOR.half * 2, DOOR.top).rotateY(Math.PI / 2).translate(-.3, DOOR.top / 2, 0), mat.light, 29); }
  // 善财：座前一位；近处每座楼阁里也有一位（「自見其身遍在一切諸樓閣中」），用粗的一档
  { const got = await kid; if (got) { const outer = childMaterial(U, OUTER, got.head), inner = childMaterial(U, INNER, got.head), one1 = [1, 1, 1]; pair('sudhana', got.near, got.far, outer, [{ m: at(CHILD.out.x, 0, CHILD.out.z, Math.PI / 2 + .12), hue: one1 }], low ? 9 : 16, 1.2, out); pair('sudhana-in', got.near.clone(), got.far.clone(), inner, [{ m: at(CHILD.in.x, 0, CHILD.in.z, Math.PI / 2 + .25), hue: one1 }], low ? 9 : 16, 1.2);
    many(inn, 'sudhanas', got.far.clone(), inner, NEAR.map(([x, y, z, s]) => { const t = turnIn(x, z); return at(x + Math.sin(t) * 2.3 * s, y + .63 * s, z + Math.cos(t) * 2.3 * s, t, 1.08); })); } }
  after?.then?.(() => { ready = true; });
  return { ...part, get solids() { return part.solids; }, root, mode, dispose() { Object.assign(scene, look); delete scene.userData.ground; } };
}
