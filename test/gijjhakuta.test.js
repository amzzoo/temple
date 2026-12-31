// 灵鹫山接到步行画面（#730）：面数、绘制上限；石阶画在 elevation 的高度；镜头的地面不低于山坡；离开时放干净
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import './_browser-paths.js';
import { path, at, steps, elevation } from '../shared/gijjhakuta.js';

const T = await import('../public/vendor/three.module.min.js');
const { buildScene } = await import('../public/scene3d/gijjhakuta-place.js');
const count = (root) => { let draws = 0, tris = 0; root.traverse((o) => { if (o.isMesh) { draws++; tris += (o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3; } }); return [draws, tris]; };

test('两档都在上限以内；脚下有石阶；镜头不会钻进山坡；离开时放干净', async () => {
  for (const [lowPower, most] of [[false, 320000], [true, 200000]]) {
    const scene = new T.Scene(), t0 = performance.now(), b = await buildScene({ scene, renderer: null, lowPower }), [draws, tris] = count(b.root);
    console.log(`${lowPower ? '手机' : '一般'}：${draws} 次、${tris} 面、${Math.round(performance.now() - t0)} 毫秒`);
    assert.ok(draws <= 70); assert.ok(tris <= most); assert.ok(b.far >= 800); assert.equal(scene.userData.ground.elevation, elevation);
    const ray = new T.Raycaster(new T.Vector3(), new T.Vector3(0, -1, 0), 0, 4), rock = b.root.getObjectByName('steps-and-rock');
    for (let i = 0; i < steps.length; i++) for (const t of [.3, .7]) { const [x, z] = at(i, t), y = elevation(x, z); ray.ray.origin.set(x, y + 1.9, z); const hit = ray.intersectObject(rock)[0]; assert.ok(hit && Math.abs(hit.point.y - y) < .1, `${i},${t}`); assert.ok(b.floor(x, z) >= y); }
    // 走得到的地方，头顶到脚下没有石头伸进来（岩块重做以后，#786）
    ray.far = 2.4; for (let i = 0; i < steps.length; i++) for (let t = .06; t < 1; t += .11) for (const s of [-.86, -.5, .5, .86]) { const [x, z] = at(i, t, s), y = elevation(x, z); ray.ray.origin.set(x, y + 2.25, z); const hit = ray.intersectObject(rock)[0]; assert.ok(hit && Math.abs(hit.point.y - y) < .17, `石头挡路：第 ${i} 段 ${t.toFixed(2)}，${s}：高出 ${(hit?.point.y - y).toFixed(2)}`); }
    // 远处的城、树都在走得到的地方外面；影子图真的有东西
    const far = b.root.getObjectByName('far-city').geometry; far.computeBoundingBox(); assert.ok(far.boundingBox.max.x < -80, '城在山脚外面'); const lit = rock.material.uniforms.high.value.image; assert.ok(lit.data.some((v) => v) && lit.data.length === lit.width * lit.height * 2);
    const land = b.root.getObjectByName('ridge-and-valley'); for (const [x, z] of [[40, 40], [-50, 20], [10, 5], [0, -35]]) { ray.far = 200; ray.ray.origin.set(x, 80, z); const y = ray.intersectObject(land)[0].point.y; assert.ok(b.floor(x, z) > y - .6, `${x},${z}`); }
    b.update(0, new T.Vector3(path[0][0], 2, path[0][1])); b.dispose(); assert.equal(scene.children.length, 0); assert.equal(scene.userData.ground, undefined);
  }
});

test('灵鹫山多下载的不超过 600 KB（手机更小）', () => {
  const kb = (list) => list.reduce((s, n) => s + statSync(new URL('../public/' + n, import.meta.url)).size, 0) / 1024, same = ['textures/gijjhakuta-city.webp', 'textures/gijjhakuta-rock.webp', 'textures/gijjhakuta-earth.webp', 'scene3d/gijjhakuta-far-data.js'];
  const full = kb([...same, 'textures/gijjhakuta-land.webp']), low = kb([...same, 'textures/gijjhakuta-land-low.webp']); console.log(`下载：一般 ${full.toFixed(0)} KB、手机 ${low.toFixed(0)} KB（没有算压缩）`); assert.ok(full <= 600, `${full}`); assert.ok(low <= 360, `${low}`);
});

test('步行画面照场景说的来：远裁面、镜头不低于山坡、实心的东西挡镜头（几处共用，合并时别掉）', () => {
  const realm = readFileSync(new URL('../public/scene3d/realm.js', import.meta.url), 'utf8');
  for (const has of [/if \(b\.far\) \{ camera\.far = b\.far; camera\.updateProjectionMatrix\(\); \}/, /\(built\?\.floor \|\| elevation\)\(c\.x, c\.z\) \+ eyeFloor/, /if \(built\?\.solids\)/]) assert.match(realm, has);
});
