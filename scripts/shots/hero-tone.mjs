// 每一件会换档的（#783）：原来的和高精度的平均色差多少，粗的要乘多少才对得上。真的把那个景建出来（不走进寺），站在换上的距离，相对的两个方向（迎光、背光）；只算画着那一件的点，线性、没有压色调。
//   node scripts/shot.mjs <repo> "x" <out.png> "true" 5 scripts/shots/hero-tone.mjs [tushita,yama 只看几处] [low 手机] [key=行树]
// 「不染的部分」：instanceColor 是黑的时候还剩多少（一格里颜色不跟着走的，例如金的线脚）
// 印出来：细 ÷ 粗（红绿蓝）；有 instanceColor 的再印「乘」：那个颜色要乘的数（反光不跟着颜色走，所以试一次、照反应再算），和乘了以后还差多少
const TREE = [['干', '^tree-trunk', 'hero-wood'], ['冠', '^tree-crown', 'hero-(leaf|flower|fruit)']];
export const LIST = { // by：每一种各量一处；few：挑几处；d 站多远，eye 眼睛多高，look 看多高；parts：[名字, 原来的网格, 高精度的网格] 分开量；ways 从哪几边看（弧度，0 在东、负的在北），不写就是相对的两边
  trayastrimsa: { 行树: { by: 'pair', d: 8, eye: 2.2, look: 3, parts: TREE }, 昼度树: { d: 31, eye: 4, look: 15, parts: [['干', '^day-tree$', 'day-hero-wood'], ['冠', '^day-tree-crown', 'day-hero-(?!wood)']] }, 七宝栏楯: { by: 'pair', d: 5, eye: 1.8, look: 1.3 }, 帝释御座: { d: 13, eye: 2.4, look: 3 }, 南门: { d: 28, eye: 3, look: 12, ways: [-1.42, -1.82] }, 帝释宫: { d: 48.5, eye: 3, look: 20, ways: [1.42, 1.82] }, 宝阶的栏楯: { few: 2, d: 5, eye: 2, look: 1 }, 莲花: { few: 3, d: 6, eye: 2.4, look: 0 } },
  tushita: { 行树: [{ by: 'pair', d: 17, eye: 3, look: 9 }, { note: '干', by: 'pair', d: 6, eye: 1.7, look: 1.6, fov: 26 }], 宝座宝帐: { d: 22, eye: 3, look: 9 }, 宝花: { few: 4, d: 30, eye: 8, look: 2 }, 八色渠: { few: 2, d: 7, eye: 2.4, look: 0.3 }, 四角宝柱: { d: 26, eye: -4, look: 2 } },
  sumeru: { 多罗树: { by: 'pair', d: 8.5, eye: 2.2, look: 4 }, 莲花: { few: 3, d: 6, eye: 2.4, look: 0 } },
  yama: { stupa: { d: 25, eye: 3, look: 9 }, 角峰: { d: 27, eye: -4, look: 6 }, 莲花: { few: 3, d: 6, eye: 2.4, look: 0 }, 宝铃树: { by: 'kind', d: 9, eye: 2.4, look: 5, parts: [['干', '^tree-trunk', 'tree-wood'], ['连铃', '^tree-trunk', 'tree-']] }, 宝门: { few: 2, d: 13, eye: 2.4, look: 8, fov: 72, ways: [1.45, -1.69] } },
  nirmanarati: { 落花树: [{ by: 'hue', d: 13, eye: 2.4, look: 7 }, { note: '干', d: 5, eye: 1.7, look: 1.5, fov: 26 }], 宝莲: { d: 18, eye: 4, look: 2 } },
  naga: { throne: { d: 14, eye: 2.4, look: 5 }, 思夷华树: { d: 14, eye: 2.4, look: 6 }, 入海宝阶: { few: 2, d: 8, eye: 3, look: 0, over: true }, 幢幡: { few: 2, d: 10, eye: 2.4, look: 5, ways: [1.35, -1.79] }, 大殿的座: { by: 'kind', d: 5.5, eye: 2.2, look: .7 } },
};
export const page = async (place, low, canvas) => {
  const T = await import('/vendor/three.module.min.js'), { buildScene } = await import(`/scene3d/${place}-scene.js`); window.ht?.end(); document.body.innerHTML = '';
  const W = 480, H = 300, bad = [], r = canvas ?? new T.WebGLRenderer({ antialias: false }); if (!canvas) document.body.append(r.domElement); r.setSize(W, H); r.debug.onShaderError = (g, p, v, f) => bad.push((g.getShaderInfoLog(v) + g.getShaderInfoLog(f) + g.getProgramInfoLog(p)).slice(0, 600));
  const t0 = performance.now(), scene = new T.Scene(), built = await buildScene({ scene, renderer: r, lowPower: low }), heroes = built.heroes;
  const rt = new T.WebGLRenderTarget(W, H, { type: T.FloatType }), cam = new T.PerspectiveCamera(55, W / H, 0.05, 900), at = new T.Vector3(), rest = (ms) => new Promise((ok) => setTimeout(ok, ms)); let t = 1000;
  // 一格 16 毫秒：走得太大步，hero.js 会以为画面变慢，降成中档
  const step = () => { t += 16; built.update(t, at, cam); }, name = (o) => o.name + '|' + ([o.material].flat()[0]?.name ?? ''), state = (key) => heroes.state().find((q) => q.key === key);
  const shoot = () => { r.setRenderTarget(rt); r.clear(); r.render(scene, cam); const q = new Float32Array(W * H * 4); r.readRenderTargetPixels(rt, 0, 0, W, H, q); r.setRenderTarget(null); return q; };
  // 和「两种都不画」比，不一样的点就是这一件
  const tone = (q, none) => { const v = [0, 0, 0]; let n = 0; for (let i = 0; i < q.length; i += 4) { if (Math.abs(q[i] - none[i]) + Math.abs(q[i + 1] - none[i + 1]) + Math.abs(q[i + 2] - none[i + 2]) < 0.012) continue; n++; for (let j = 0; j < 3; j++) v[j] += Math.min(4, Math.max(0, q[i + j])); } return { v, n }; };
  const both = (qa, qb, none) => { const a = [0, 0, 0], b = [0, 0, 0]; let n = 0; const off = (q, i) => Math.abs(q[i] - none[i]) + Math.abs(q[i + 1] - none[i + 1]) + Math.abs(q[i + 2] - none[i + 2]) >= 0.012; for (let i = 0; i < qa.length; i += 4) { if (!off(qa, i) && !off(qb, i)) continue; n++; for (let j = 0; j < 3; j++) { a[j] += Math.min(4, Math.max(0, qa[i + j])); b[j] += Math.min(4, Math.max(0, qb[i + j])); } } return { a, b, n }; };
  const spotsOf = (p, c) => { if (c.by) { const seen = new Map(); for (const s of p.spots) if (!seen.has(s[c.by])) seen.set(s[c.by], s); return [...seen].sort((a, b) => a[0] - b[0]); } const n = Math.min(c.few ?? 1, p.spots.length); return Array.from({ length: n }, (_, i) => [i, p.spots[Math.floor((i + 0.5) * p.spots.length / n)]]); };

  async function stand(key, s, u, c, k) { // 站好，等这一处全换上
    cam.fov = c.fov ?? 55; cam.updateProjectionMatrix(); const g = c.ways?.[k] ?? (k / 2 + 0.08) * Math.PI * 2; cam.position.set(s.x + Math.cos(g) * c.d, s.y + c.eye, s.z + Math.sin(g) * c.d); cam.lookAt(s.x, s.y + c.look, s.z); cam.updateMatrixWorld(true); at.set(cam.position.x, s.y, cam.position.z);
    const [bx, by, bz] = s.boxes[0], on = () => { for (let i = 0; i < u.uHeroN.value; i++) { const a = u.uHeroAt.value[i]; if (a.w > 0.99 && Math.hypot(a.x - bx, a.y - by, a.z - bz) < 0.01) return true; } return false; };
    const far = [cam.position.clone(), at.clone()], look = () => { cam.lookAt(s.x, s.y + c.look, s.z); cam.updateMatrixWorld(true); }; if (c.spots > 1) { const n = 0.4; cam.position.set(s.x + Math.cos(g) * n, s.y + 1.7, s.z + Math.sin(g) * n); look(); at.set(cam.position.x, s.y, cam.position.z); } // 成排的只换最近的一两棵：先站到跟前等它换上，再退回去量（时间几乎不走，不会重新挑）
    for (let i = 0, wait = 0; i < 400 && wait < 1500; i++) { step(); if (i % 8 === 0) { r.render(scene, cam); const ready = state(key).state === 'ready'; await rest(ready ? 0 : 15); if (!ready) { wait++; i -= 8; } } if (i > 12 && on()) { cam.position.copy(far[0]); look(); at.copy(far[1]); t += 1; built.update(t, at, cam); return true; } } return false;
  }
  function measure(key, s, u, c, part, sum) {
    const [, oldName, heroName] = part, N = s.boxes.length, keep = { n: u.uHeroN.value, a: u.uHeroAt.value.map((v) => v.clone()), b: u.uHeroBox.value.map((v) => v.clone()) }, masks = [], seen = [], fine = [], old = [];
    s.boxes.forEach(([x, y, z, hx, hy, hz], i) => { u.uHeroAt.value[i].set(x, y, z, 1); u.uHeroBox.value[i].set(hx, hy, hz); }); // 只留这一处
    scene.traverse((o) => {
      if (!o.isMesh) return; const hero = o.userData.hero;
      if (hero) { if (hero !== key) return; /* 照名字认：换完以后的材质没有交叠的参数 */ seen.push([o, o.visible]); if (o.visible && (!heroName || new RegExp(heroName).test(name(o)))) fine.push(o); else o.visible = false; return; }
      const other = oldName && !new RegExp(oldName).test(o.name) && c.parts.some((q) => new RegExp(q[1]).test(o.name)), mask = other ? 0 : 1; if (o.layers.mask !== mask && (other || !o.layers.mask)) { masks.push([o, o.layers.mask]); o.layers.mask = mask; }
      if (!oldName || new RegExp(oldName).test(o.name)) old.push(o);
    });
    const set = (hero, rough) => { u.uHeroN.value = rough ? 0 : N; for (const o of fine) o.visible = hero; };
    set(false, false); shoot(); const none = shoot(); set(true, false); const qb = shoot(); set(false, true); const qa = shoot(); let A = tone(qa, none), B = tone(qb, none); if (c.over) { const m = both(qa, qb, none); A = { v: m.a, n: m.n }; B = { v: m.b, n: m.n }; } // over：有一部分是贴在原来上面的，两边都算同一批点
    if (A.n > 150 && B.n > 150) {
      for (let i = 0; i < 3; i++) { sum.a[i] += A.v[i]; sum.b[i] += B.v[i]; } sum.na += A.n; sum.nb += B.n; const was = [];
      for (const o of old) if (o.isInstancedMesh && o.instanceColor) for (let i = 0; i < o.count; i++) { const e = o.instanceMatrix.array, x = e[i * 16 + 12] + o.position.x, y = e[i * 16 + 13] + o.position.y, z = e[i * 16 + 14] + o.position.z; if (s.boxes.some((b) => Math.abs(x - b[0]) < b[3] && Math.abs(y - b[1]) < b[4] && Math.abs(z - b[2]) < b[5])) was.push([o, i, [...o.instanceColor.array.slice(i * 3, i * 3 + 3)]]); }
      if (was.length) {
        const dye = (f) => { for (const [o, i, v] of was) { for (let j = 0; j < 3; j++) o.instanceColor.array[i * 3 + j] = v[j] * f[j]; o.instanceColor.needsUpdate = true; } }, hue = (q) => q.v.map((v) => v / q.n), a = hue(A), b = hue(B);
        let f = b.map((v, i) => { const q = v / Math.max(1e-4, a[i]); return Math.abs(q - 1) < 0.03 ? 1.1 : Math.min(3, Math.max(0.3, q)); }); dye(f); const one = hue(tone(shoot(), none)); // 先试一次，看它跟着变多少
        f = f.map((v, i) => { const power = Math.log(one[i] / a[i]) / Math.log(v); return power > 0.15 ? Math.min(4, Math.max(0.2, (b[i] / a[i]) ** (1 / power))) : 1; }); dye(f); const C = tone(shoot(), none); dye([0, 0, 0]); const Z = tone(shoot(), none); dye([1, 1, 1]); sum.nz += Z.n; for (let i = 0; i < 3; i++) sum.z[i] += Z.v[i];
        sum.w += A.n; sum.nc += C.n; for (let i = 0; i < 3; i++) { sum.f[i] += f[i] * A.n; sum.c[i] += C.v[i]; }
      }
    }
    for (const [o, v] of seen) o.visible = v; for (const [o, m] of masks) o.layers.mask = m; u.uHeroN.value = keep.n; keep.a.forEach((v, i) => u.uHeroAt.value[i].copy(v)); keep.b.forEach((v, i) => u.uHeroBox.value[i].copy(v));
  }
  window.ht = {
    scene,
    end() { built.dispose(); rt.dispose(); r.dispose(); r.forceContextLoss?.(); },
    async one(key, c) {
      let p; for (let i = 0; i < 60 && !(p = heroes.pieces().find((q) => q.key === key)); i++) { step(); await rest(50); } if (!p) return [`没有这一件：${key}；有 ${heroes.pieces().map((q) => q.key)}`];
      c.spots = p.spots.length; const u = p.uniforms ?? heroes.uniforms, out = [], f3 = (l) => l.map((v) => +v.toFixed(3)).join(','), avg = (l, n) => l.map((v) => v / Math.max(1, n)), parts = c.parts ?? [['']];
      for (const [kind, s] of spotsOf(p, c)) {
        const sums = parts.map(() => ({ a: [0, 0, 0], b: [0, 0, 0], c: [0, 0, 0], f: [0, 0, 0], na: 0, nb: 0, nc: 0, w: 0, z: [0, 0, 0], nz: 0 }));
        for (let k = 0; k < 2; k++) { if (!await stand(key, s, u, c, k)) { out.push(`${key} ${kind} 换不上 ${JSON.stringify(state(key))}`); break; } parts.forEach((part, i) => measure(key, s, u, c, part, sums[i])); }
        sums.forEach((q, i) => { const a = avg(q.a, q.na), b = avg(q.b, q.nb), d = avg(q.c, q.nc); out.push(`${key} ${kind} ${parts[i][0]}${c.note ?? ''} 点 ${q.na}/${q.nb} 粗 ${f3(a)} 细 ${f3(b)} 细÷粗 ${f3(b.map((v, j) => v / Math.max(1e-4, a[j])))}${q.w ? ` 乘 ${f3(avg(q.f, q.w))} 还差 ${f3(b.map((v, j) => v / Math.max(1e-4, d[j])))} 不染的部分 ${f3(avg(q.z, q.nz))}` : ''}`); });
      }
      return out.concat(bad.splice(0).map((x) => '着色器错误 ' + x));
    },
  };
  return Math.round(performance.now() - t0);
};
export default async function ({ ev, send, sleep, port, args }) {
  await send('Page.navigate', { url: `http://127.0.0.1:${port}/none` }); await sleep(800); const low = args.includes('low'), pick = args.find((a) => a.split(',').every((k) => LIST[k]))?.split(','), key = args.find((a) => a.startsWith('key='))?.slice(4).split(','), t0 = Date.now();
  for (const place of pick ?? Object.keys(LIST)) {
    console.log(place, low ? '手机' : '一般', '建', await ev(`(${page})(${JSON.stringify(place)},${low}).catch(e=>String(e.stack))`), '毫秒，第', Math.round((Date.now() - t0) / 1000), '秒');
    for (const [k, c] of Object.entries(LIST[place]).flatMap(([k, l]) => [l].flat().map((c) => [k, c]))) if (Date.now() - t0 > 290000) { console.log('  时间到，没量：', k); } else if (!key || key.includes(k)) for (const line of await ev(`ht.one(${JSON.stringify(k)},${JSON.stringify(c)}).catch(e=>[String(e.stack)])`)) console.log(' ', line);
  }
}
