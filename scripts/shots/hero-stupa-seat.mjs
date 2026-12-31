// 夜摩天佛塔、龙宫师子座、兜率天七宝座和宝帐、忉利天帝释座、南门、帝释宫：原来的和高精度的，同一个机位各一张（#783）。真的把那个景建出来，不走进寺，只换那几件：
//   node scripts/shot.mjs <repo> "x" <out.png> "true" 5 scripts/shots/hero-stupa-seat.mjs [stupa] [throne] [tushita-seat] [traya-seat] [traya-gate] [traya-palace]
const VIEWS = { // 眼、看哪里，从那件的原点量；fov
  stupa: { wide: [-15, 3.6, 25, 0, 8.2, 0, 46], near: [-4.05, 1.75, 8.37, -3.62, 2.35, 5.9, 58], eaves: [-7.6, 1.7, 12.6, -5, 4.7, 8, 50] },
  throne: { wide: [-5.6, 4.4, 13.2, 0, 3.7, 0, 48], near: [-4.7, 2.3, 6.7, -4.0, 2.05, 3.2, 52], silk: [1.9, 3.7, 7.0, 0, 3.0, 0, 52] },
  'tushita-seat': { wide: [-9, 3.2, 30, 0, 9.5, 0, 58], seat: [-5, 2.4, 17, -1, 5.2, 0, 46], near: [-11, 2.2, 13, -5.2, 9.6, 5, 44], top: [2.6, 13.2, 11, 0, 10.6, 0, 52] },
  'traya-seat': { wide: [-3.4, 2.6, 10.6, 0, 4.9, 0, 64], near: [-2.9, 2.3, 6.4, -.6, 2.2, 1.5, 64], cloth: [1.7, 3.9, 6.2, -.1, 2.6, 1.2, 64], back: [5.2, 2.6, -8.4, 0, 3.6, -2, 64] },
  'traya-gate': { m25: [6, 1.7, -35, 0, 13, 0, 66], wide: [7, 3, -50, 0, 25, 0, 62], near: [-2.4, 1.7, -8.6, -5.1, 2.3, -5.6, 62], hall: [-1, 1.7, -13, .4, 13, 3, 78], eaves: [8, 14, -34, 0, 34, -4, 52] },
  'traya-palace': { m25: [-6, 5, 50, 0, 13, 20, 66], wide: [-24, 9, 62, 0, 31, 0, 66], near: [-3, 9.2, 35, 0, 12, 22, 52], steps: [5, 1.7, 46, 0, 9, 20, 66], side: [38, 28, 48, 0, 26, 0, 66] },
};
const SCENE = { stupa: 'yama', throne: 'naga', 'tushita-seat': 'tushita', 'traya-seat': 'trayastrimsa', 'traya-gate': 'trayastrimsa', 'traya-palace': 'trayastrimsa' };
const page = async (which, place) => {
  const T = await import('/vendor/three.module.min.js'), hero = await import(`/scene3d/${which}-hero.js`), { buildScene } = await import(`/scene3d/${place}-scene.js`);
  if (window.hp?.next && window.hp.place === place) return window.hp.next(which); // 同一个景不重建
  document.body.innerHTML = ''; document.body.style.cssText = 'margin:0;overflow:hidden'; window.hp?.end?.();
  const r = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }), bad = []; r.setSize(innerWidth, innerHeight); document.body.append(r.domElement); r.debug.onShaderError = (gl, p, v, f) => bad.push((gl.getShaderInfoLog(v) + gl.getShaderInfoLog(f) + gl.getProgramInfoLog(p)).slice(0, 900));
  const scene = new T.Scene(), t0 = performance.now(), built = await buildScene({ scene, renderer: r, lowPower: false }), t1 = performance.now(), prep = async (which) => { const hero = await import(`/scene3d/${which}-hero.js`), t1 = performance.now(), named = (n) => { let q; built.root.traverse((o) => { if (o.name === n) q ??= o; }); return q; };
  const { carve } = await import(`/scene3d/${which}-carve.js`), made = carve(false), t2 = performance.now(), mat = named(hero.REPLACES[0]).material, uniforms = mat.uniforms?.peek ? mat.uniforms : { peek: { value: new T.Vector4() } }, group = hero.buildHero(T, false, { made, uniforms }); group.position.copy(hero.SPOT); scene.add(group);
  // 手机那一份，顺便试 fade 的接口编译得过
  const small = hero.buildHero(T, true, { uniforms, fade: { uniforms: { uTry: { value: 1 } }, vert: { head: 'uniform float uTry; varying float vHero;\n', body: 'vHero=uTry;' }, frag: { head: 'varying float vHero;\n', body: 'if(vHero<.5) discard;' } } }); small.position.copy(hero.SPOT); scene.add(small);
  const old = []; built.root.traverse((o) => { if (hero.REPLACES.some((n) => o.name === n || o.name.startsWith(n + '-') && !/canopy|palace-big/.test(o.name))) old.push(o); }); const cam = new T.PerspectiveCamera(50, innerWidth / innerHeight, .05, 900), one = new Uint8Array(4), gl = r.getContext();
  const draw = () => { for (const o of old) o.layers.set(window.hp.on ? 1 : 0); group.visible = window.hp.on === true; small.visible = window.hp.on === 'low'; built.update(5000, null); r.render(scene, cam); };
  window.hp = {
    on: false, place, next: async (n) => { for (const o of old) o.layers.set(0); for (const g of [group, small]) { scene.remove(g); g.userData.dispose(); } return prep(n); }, end: () => { built.dispose(); r.dispose(); r.forceContextLoss(); },
    async show(on, v) { this.on = on; const s = hero.SPOT; cam.fov = v[6]; cam.position.set(s.x + v[0], s.y + v[1], s.z + v[2]); cam.updateProjectionMatrix(); cam.lookAt(s.x + v[3], s.y + v[4], s.z + v[5]); cam.updateMatrixWorld(); if (!mat.uniforms?.peek) uniforms.peek.value.set(cam.position.x, cam.position.y - 1.6, cam.position.z, 1); draw(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, one); const a = performance.now(); for (let i = 0; i < 20; i++) draw(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, one); return { ms: +((performance.now() - a) / 20).toFixed(2), calls: r.info.render.calls, tris: r.info.render.triangles, bad: bad.splice(0) }; },
  };
  return { 景: Math.round(t1 - t0), 刻: Math.round(t2 - t1), 换掉: old.map((o) => o.name), 新: group.children.map((o) => [o.name, o.geometry.index.count / 3]) };
  }; return prep(which);
};
export default async function ({ ev, send, shot, sleep, port, args }) {
  await send('Page.navigate', { url: `http://127.0.0.1:${port}/none` }); await sleep(800);
  for (const which of args.length ? args : ['stupa', 'throne']) {
    console.log(which, JSON.stringify(await ev(`(${page})(${JSON.stringify(which)},${JSON.stringify(SCENE[which])}).catch(e=>String(e.stack))`)));
    await ev(`hp.show(false,${JSON.stringify(Object.values(VIEWS[which])[0])})`); await sleep(400); // 第一格先画一次，尺寸才定
    for (const [name, v] of Object.entries(VIEWS[which])) for (const on of name === 'near' ? [false, true, 'low'] : [false, true]) { console.log(name, on, JSON.stringify(await ev(`hp.show(${JSON.stringify(on)},${JSON.stringify(v)})`))); await shot(`${which}-${name}-${on === 'low' ? 'low' : on ? 'hero' : 'was'}`); }
  }
}
