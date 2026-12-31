// 须弥山的画面（#674、#710）：地面和 elevation 对得上、东西不挡路、七宝成对、大小在预算里
import './_browser-paths.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { STAGES, PALACES, POOLS, PALACE_HALF, PALACE, buildSumeru, elevation } from '../shared/sumeru.js';
import { GATE } from '../shared/trayastrimsa.js';
import { walkable } from '../shared/room.js';
import { MODEL_FILE } from '../server/static-routes.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const T = await import('../public/vendor/three.module.min.js');
const { groundGeometry, layout, lift, ringsGeometry, unpackTight, SEAT, SPOTS, PAIRS, ROWS, INNER, ROW } = await import('../public/scene3d/sumeru-forms.js');
const { rockChunks, clouds, plant, plantTrees } = await import('../public/scene3d/sumeru-scene.js');
const { OFFSET, cityGeometry, cityPlan, dressCity, gateGeometry, isClose } = await import('../public/scene3d/sumeru-city.js');
const { drop: down2 } = await import('../public/scene3d/traya-summit.js');
const { createField } = await import('../public/scene3d/sumeru-field.js');
const FILES = ['mountain', 'kit', 'city'].map((k) => `sumeru-${k}.bin`);
const read = (f) => fs.readFileSync(path.join(ROOT, 'public/models', f));
const load = (f) => { const b = read(f); return unpackTight(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)); };
const [mountain, kit, city] = FILES.map(load), W = buildSumeru(), chunks = rockChunks(mountain.get('rock'));
const part = (k) => kit.get(k) || city.get({ palace: 'royal' }[k]);
const half = (z) => Math.max(...STAGES.filter((s) => z <= s.z0 && z >= s.z1).map((s) => s.half));
const down = new T.Vector3(0, -1, 0);
const drop = (meshes, x, z) => new T.Raycaster(new T.Vector3(x, 400, z), down).intersectObjects(meshes)[0]?.point.y;
const solid = (g) => { const m = new T.Mesh(g, new T.MeshBasicMaterial({ side: T.DoubleSide })); m.updateMatrixWorld(); return m; };

test('走得到的地方都有地面，高度和 elevation 差不到一级踏步的一半；山体不盖过路', () => {
  const floor = [solid(groundGeometry())], rock = chunks.map(solid); let n = 0;
  for (const p of Object.values(PALACES)) { const m = solid(city.get('royalFar')); m.position.set(p.x, 60, p.z); m.updateMatrixWorld(); floor.push(m); }
  for (let z = 39.83; z > -496; z -= 2.61) for (let x = -half(z) + .13; x < half(z); x += half(z) > 20 ? 5.37 : 2.37) {
    if (!walkable(x, z, W)) continue;
    const e = elevation(x, z), r = drop(rock, x, z); n++;
    assert.ok(r === undefined || r < e - .05, `(${x.toFixed(2)},${z.toFixed(2)}) 山体 ${r} 盖过地面 ${e}`);
    if (e > 60 && z < STAGES[6].z0 && z > STAGES[6].z1) continue; // 宫殿里另外量
    const y = drop(floor, x, z); assert.ok(y !== undefined, `(${x},${z}) 没有地面`);
    assert.ok(Math.abs(y - e) < .09, `(${x.toFixed(2)},${z.toFixed(2)}) 地面 ${y} 应为 ${e}`);
  }
  assert.ok(n > 900, String(n));
  const hall = solid(city.get('royal')), under = (x, z) => new T.Raycaster(new T.Vector3(x, 4, z), down).intersectObject(hall)[0].point.y, { x: px, z: pz } = PALACES.east;
  for (const [x, z] of [[3.4, 0], [0, -3.4], [7.2, 1], [-1, 7.5], [9.5, 0], [0, 10.2]]) assert.ok(Math.abs(under(x, z) + 60 - elevation(px + x, pz + z)) < .1, `殿里 ${x},${z}`);
});

test('墙、栏、网、树、莲座都在可走范围外面，不挡路；宫殿不超出自己的格子，通道是空的', () => {
  const v = new T.Vector3();
  for (const o of layout()) {
    if (o.part === 'strip') continue; // 远处才画
    const p = part(o.part).getAttribute('position');
    for (let i = 0; i < p.count; i += o.part === 'palace' ? 1 : 3) {
      v.fromBufferAttribute(p, i).applyMatrix4(o.m);
      const ground = elevation(v.x, v.z);
      if (v.y > ground + 1.9) continue; // 头顶上的扇叶可以探进来
      if (o.part === 'palace') { const c = o.m.elements; assert.ok(Math.max(Math.abs(v.x - c[12]), Math.abs(v.z - c[14])) <= PALACE_HALF + .3, '宫殿'); if (v.y < ground + .15) continue; }
      assert.ok(!walkable(v.x, v.z, W) || !walkable(v.x, v.z - .3, W), `${o.part} (${v.x.toFixed(2)},${v.z.toFixed(2)}) 在路上`);
    }
  }
});

test('阶道两旁各七重，每重的墙和门、栏和桄照长阿含经卷十八成对；一重比一重高', () => {
  assert.equal(ROWS, 7); assert.equal(INNER, 3);
  assert.deepEqual(PAIRS, [[0, 1], [1, 0], [2, 3], [3, 2], [4, 5], [5, 4], [6, 7]]);
  assert.match(fs.readFileSync(path.join(ROOT, 'scripts/sumeru.py'), 'utf8'), new RegExp(`GARDEN, INNER = ${ROWS * ROW}, ${INNER * ROW} `));
  const all = layout();
  for (const key of ['lower', 'middle', 'upper']) {
    const s = STAGES.find((k) => k.key === key), inside = all.filter((o) => { const z = o.m.elements[14]; return z <= s.z0 && z > s.z1 && Math.abs(o.m.elements[12]) < s.half + ROWS * ROW + .01; });
    for (const k of ['wall', 'gate', 'rail', 'net', 'tala', 'strip']) for (const side of [-1, 1]) assert.equal(new Set(inside.filter((o) => o.part === k && Math.sign(o.m.elements[12]) === side).map((o) => o.pair[0])).size, 7, `${key} ${k}`);
    for (let k = 1; k < ROWS; k++) assert.ok(lift(k, (s.z0 + s.z1) / 2) > lift(k - 1, (s.z0 + s.z1) / 2));
  }
});

test('人物的位置：三级各两尊守护、四天王各一座，都不在路上；座面和模型对得上，头顶不碰藻井', () => {
  assert.equal(SPOTS.length, 11);
  for (const s of SPOTS) assert.ok(!walkable(s.x, s.z, W), s.key);
  for (const s of SPOTS.filter((k) => k.role === 'king')) { assert.deepEqual([s.x, s.z, s.name], [PALACES[s.key].x, PALACES[s.key].z, PALACES[s.key].king]); assert.ok(SEAT.king + s.height < 9); }
  const sri = SPOTS.find((k) => k.role === 'sri'), pool = POOLS.find((p) => Math.abs(sri.x - p.x) < p.hx - 2 && Math.abs(sri.z - p.z) < p.hz - 2); assert.ok(pool && Math.hypot(sri.x - PALACES.north.x, sri.z - PALACES.north.z) < 36, '吉祥天在北宫旁边的莲池里');
  const seat = (k, y) => new T.Raycaster(new T.Vector3(.01, y, .02), down).intersectObject(solid(part(k)))[0].point.y;
  assert.ok(Math.abs(seat('podium', 3) - SEAT.guard) < .06); assert.ok(Math.abs(seat('palace', 4) - SEAT.king) < .06); assert.ok(SEAT.king > PALACE.floor);
});

test('大小：每个镜头里不超过 32 万面、手机 20 万面；压缩后不超过原来的 1.5 倍，档名在路由里', async () => {
  const tris = (g) => (g.index || g.attributes.position).count / 3, GATE = tris(gateGeometry()), castle = [tris(await cityGeometry(2)), tris(await cityGeometry(1))], small = tris(await cityGeometry(0)), fixed = tris(groundGeometry()) + tris(ringsGeometry()) + GATE + clouds().length * 2 + 5000;
  assert.ok(fixed + castle[0] < 90000 && castle[1] < 20000, `${fixed}、山顶的城 ${castle} 面是一直在的`);
  // 站在哪里、往哪边看：和 scripts/shots/figures.mjs 的镜头一样
  const cam = new T.PerspectiveCamera(55, 1.8, .075, 4200), frustum = new T.Frustum(), m = new T.Matrix4(), worst = [];
  const low = rockChunks(mountain.get('rockFar')), sizes = Object.fromEntries(SPOTS.flatMap((k) => (k.role === 'guard' ? [''] : ['', '-mid', '-near']).map((t) => [k.figure + t, JSON.parse(read(`figure-${k.figure}${t}.bin`).subarray(4, 100).toString().split('}')[0] + '}').i / 3])));
  const people = (at, lowPower) => SPOTS.reduce((n, k) => { const d = Math.hypot(k.x - at.x, k.z - at.z); return n + (d > 75 ? 0 : sizes[k.figure + (k.role === 'guard' || d > 32 ? '' : d > 15 || lowPower ? '-mid' : '-near')]); }, 0); // 立像照远近换（figures.js 的 TIERS，多算两米）；看不看得到都算
  for (const lowPower of [false, true]) {
    const group = new T.Group(), field = createField(group), one = new T.MeshBasicMaterial(); plant(field, { kit, city }, { jewel: one, lace: one, lowPower }); plantTrees(field, { mountain, kit }, { jewel: one, lace: one, lowPower });
    let most = 0, shade = 0;
    for (let z = 32; z > -494; z -= 12) for (const yaw of [0, .6, Math.PI / 2, Math.PI, -Math.PI / 2]) for (const [pitch, dist] of [[.1, 6.6], [.35, 14]]) {
      const eye = new T.Vector3(z < -206 && z > -306 ? 20 : 0, elevation(z < -206 && z > -306 ? 20 : 0, z) + 2.1, z);
      cam.position.set(eye.x + Math.sin(yaw) * Math.cos(pitch) * dist, eye.y + Math.sin(pitch) * dist, eye.z + Math.cos(yaw) * Math.cos(pitch) * dist); cam.lookAt(eye); cam.updateMatrixWorld(); field.update(cam, eye, true);
      frustum.setFromProjectionMatrix(m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
      let n = fixed + (isClose(cam.position) ? castle[+lowPower] : small) + 4000 + people(eye, lowPower) - (lowPower ? tris(ringsGeometry()) - tris(ringsGeometry(true)) : 0); for (const g of lowPower ? low : chunks) if (frustum.intersectsSphere(g.boundingSphere)) n += tris(g); // 4000：访客
      for (const o of group.children) n += o.count * tris(o.geometry);
      most = Math.max(most, n); field.shade(eye); let k = 0; for (const o of group.children) if (o.castShadow) { o.onBeforeShadow(); k += o.count * tris(o.geometry); o.onAfterShadow(); } shade = Math.max(shade, n + k + 40000); // 40000：近处的山体
    }
    worst.push(most, shade); field.dispose();
  }
  console.log('最多几面：平常、重画影子那一格；手机同样两个', worst.map(Math.round));
  assert.ok(worst[0] < 3.2e5 && worst[1] < 5e5 && worst[2] <= 197388, String(worst));
  assert.ok(FILES.reduce((a, f) => a + zlib.gzipSync(read(f)).length, 0) < 670 * 1024);
  for (const f of FILES) assert.match(f, MODEL_FILE);
});

test('构件照镜头和远近挑：看不到的不画，近的细、远的粗；影子只在重画的那一格有数', () => {
  const group = new T.Group(), field = createField(group), items = Array.from({ length: 40 }, (_, i) => ({ m: new T.Matrix4().setPosition(0, 0, -i * 5), pair: [1, 2] }));
  field.add({ items, near: kit.get('tala'), far: kit.get('talaFar'), material: new T.MeshBasicMaterial(), radius: 20, cast: kit.get('talaFar') });
  const cam = new T.PerspectiveCamera(55, 1.6, .1, 400), [near, far, cast] = group.children; cam.position.set(0, 2, 6); cam.updateMatrixWorld(); field.update(cam, cam.position);
  assert.ok(near.count >= 3 && near.count < 8, String(near.count)); assert.ok(far.count > 30);
  cam.rotation.y = Math.PI; cam.updateMatrixWorld(); field.update(cam, cam.position); assert.ok(near.count + far.count < 4);
  field.shade(new T.Vector3()); assert.equal(cast.count, 0); cast.onBeforeShadow(); assert.ok(cast.count > 8 && cast.count < 20); cast.onAfterShadow(); assert.equal(cast.count, 0);
  field.dispose(); assert.equal(group.children.length, 0);
});

test('多罗树换成高精度的（#783）：圈到的那一棵照换了多少淡出，换完了不画，别的不动；镜头没动也跟得上', () => {
  const fine = { uHeroN: { value: 0 }, uHeroAt: { value: [new T.Vector4()] }, uHeroBox: { value: [new T.Vector3(.05, .05, .05)] } }, group = new T.Group(), field = createField(group, fine), items = [0, 5, 10].map((z) => ({ m: new T.Matrix4().setPosition(0, 0, -z), pair: [1, 2] }));
  field.add({ items, near: kit.get('tala'), far: kit.get('talaFar'), material: new T.MeshBasicMaterial(), radius: 20, hero: true }); const cam = new T.PerspectiveCamera(55, 1.6, .1, 400), near = group.children[0], pair = near.geometry.attributes.pair.array; cam.position.set(0, 2, 6); cam.updateMatrixWorld();
  const draw = () => { field.update(cam, cam.position); return near.count; }; assert.equal(draw(), 3); fine.uHeroN.value = 1; fine.uHeroAt.value[0].set(0, 0, -5, .25); assert.equal(draw(), 3); const d = Math.hypot(2, 11); assert.ok(Math.abs((d - pair[4 + 2]) / 7 - .25) < 1e-4 && pair[4 + 3] === -1); fine.uHeroAt.value[0].w = 1; assert.equal(draw(), 2); fine.uHeroN.value = 0; assert.equal(draw(), 3); field.dispose();
});

test('山顶的城就是忉利天的城：南门正对平台、门洞容得下阶道，城墙和楼不伸进能走的地方；空气接得上；两边的阶道对得上', async () => {
  const gate = gateGeometry(); gate.computeBoundingBox(); const box = gate.boundingBox, S = Object.fromEntries(STAGES.map((s) => [s.key, s]));
  assert.ok(box.max.z < S.summit.z1 - 1 && box.max.z > S.summit.z1 - 6 && Math.abs(box.min.y - 120) < .2, JSON.stringify(box)); assert.equal(OFFSET + GATE.z1, S.summit.z1 - 6.5);
  const door = new T.Raycaster(new T.Vector3(0, 124, S.summit.z1), new T.Vector3(0, 0, -1), 0, 24); for (const x of [-4, 0, 4]) { door.ray.origin.x = x; assert.equal(door.intersectObject(solid(gate)).length, 0, `门洞 ${x}`); }
  for (const level of [2, 1, 0]) { const g = await cityGeometry(level), p = g.attributes.position; for (let i = 0; i < p.count; i++) assert.ok(p.getZ(i) < S.summit.z1 - 2, `${level}：${p.getZ(i)}`); }
  assert.ok(cityPlan(2).every(([, , x, , z]) => Math.abs(x) > 15 || z < -540)); // 南门后面到善见城门之间是空的
  // 材质换成须弥山的空气：真的走一遍换字的那一步（没有显卡，不编译）
  const u = () => ({ value: null }), uniforms = { grainMap: u(), sunDir: u(), clock: u(), peek: u() }, one = new T.BufferGeometry(), mat = new T.ShaderMaterial({ vertexShader: 'void main(){ u=uv; }', fragmentShader: 'void main(){\n#include <tonemapping_fragment>\n}' });
  const castle = dressCity({ gate: Object.assign(new T.Mesh(one, mat), { userData: { map: new T.Texture() } }), geometry: one, coarse: one }, { uniforms, envMap: null, renderer: null, lowPower: false });
  const s = { uniforms: {}, vertexShader: T.ShaderLib.standard.vertexShader, fragmentShader: T.ShaderLib.standard.fragmentShader }; castle.city.material.onBeforeCompile(s);
  for (const f of [s.fragmentShader, castle.gate.material.fragmentShader]) { assert.equal(f.split('airy(').length, 3); assert.equal((f.match(/uniform float clock;/g) || []).length, f === s.fragmentShader ? 1 : 0); } assert.ok(!s.fragmentShader.includes('mix(gl_FragColor.rgb,heaven('));
  castle.update({ x: 0, y: 122, z: -480 }); assert.ok(castle.city.visible && !castle.far.visible); castle.update({ x: 0, y: 4, z: 30 }); assert.ok(!castle.city.visible && castle.far.visible); castle.dispose();
  // 忉利天那边往下看到的一段：起点、坡度和这边一样
  assert.equal(down2(S.summit.z0 - OFFSET), -0); for (const d of [10, 30, 50]) assert.ok(Math.abs(elevation(0, S.summit.z0 + d) - 120 - down2(S.summit.z0 + d - OFFSET)) < 1e-9);
});
