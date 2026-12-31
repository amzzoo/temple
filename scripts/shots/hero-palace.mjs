// 忉利天的七宝栏楯罗网金铃、兜率天的四十九重宝宫：原来的和高精度的，同一个机位各一张，量每帧多花多少（#783）。真的把那个景建出来，不走进寺，只换那几件：
//   node scripts/shot.mjs <repo> "x" <out.png> "true" 5 scripts/shots/hero-palace.mjs [rail] [palace]
const VIEWS = { // 眼、看哪里，从那件的原点量；fov；整个绕着原点转多少
  rail: { wide: [-7, 2.2, 9.5, 1.5, 2.0, 0, 52], near: [-3.4, 1.9, 3.7, -.6, 1.75, 0, 62], bells: [-1.2, 1.75, 2.7, .3, 2.6, 0, 56] },
  palace: { near: [5, 36.4, 53, -1, 35.2, 42, 58, .75], window: [1.4, 35.0, 46.9, -.1, 34.75, 40, 56, .75], eaves: [-7, 33.4, 47.5, 1, 36.4, 42, 60, .75], mid: [24, 44, 72, -2, 48, 30, 55, .5], ground: [30, 1.7, 74, 2, 50, 0, 62, 0], far: [100, 40, 190, 0, 84, 0, 50, 0] },
};
const page = async (which) => {
  const place = which === 'rail' ? 'trayastrimsa' : 'tushita', file = which === 'rail' ? 'traya-rail' : 'tushita-palace', T = await import('/vendor/three.module.min.js'), hero = await import(`/scene3d/${file}-hero.js`), { buildScene } = await import(`/scene3d/${place}-scene.js`);
  document.body.innerHTML = ''; document.body.style.cssText = 'margin:0;overflow:hidden'; window.hp?.end?.();
  const r = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }), bad = []; r.setSize(innerWidth, innerHeight); document.body.append(r.domElement); r.debug.onShaderError = (gl, p, v, f) => bad.push((gl.getShaderInfoLog(v) + gl.getShaderInfoLog(f) + gl.getProgramInfoLog(p)).slice(0, 900));
  const scene = new T.Scene(), built = await buildScene({ scene, renderer: r, lowPower: false }), t1 = performance.now(), { carve } = await import(`/scene3d/${file}-carve.js`), made = carve(false), t2 = performance.now(), old = [], names = which === 'rail' ? ['wall-foot', 'nets'] : hero.REPLACES;
  built.root.traverse((o) => { if (names.some((n) => o.name === n || o.name.startsWith(n + '-'))) old.push(o); });
  let spot = hero.SPOT, opts = {}; if (which === 'rail') { const { CITY } = await import('/shared/trayastrimsa.js'), F = await import('/scene3d/traya-palaces.js'), x = CITY.gates[2] + 24, z = CITY.half - .12; spot = { x, y: 0, z }; opts = { bays: hero.row(x - F.BAY, z, x + F.BAY, z, .02) }; } // 墙脚两间 26 米，七格七种宝
  const uniforms = old[0].material.uniforms?.peek ? old[0].material.uniforms : { peek: { value: new T.Vector4() }, clock: { value: 0 } }, group = hero.buildHero(T, false, { made, uniforms, ...opts }), small = hero.buildHero(T, true, { uniforms, ...opts, fade: { uniforms: { uTry: { value: 1 } }, vert: { head: 'uniform float uTry; varying float vHero;\n', body: 'vHero=uTry;' }, frag: { head: 'varying float vHero;\n', body: 'if(vHero<.5) discard;' } } }); // 手机那一份，顺便试 fade 的接口编译得过
  if (which !== 'rail') for (const g of [group, small]) g.position.copy(spot); scene.add(group, small);
  const cam = new T.PerspectiveCamera(50, innerWidth / innerHeight, .05, 900), one = new Uint8Array(4), gl = r.getContext(), done = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, one);
  const draw = () => { for (const o of old) o.layers.set(window.hp.on ? 1 : 0); group.visible = window.hp.on === true; small.visible = window.hp.on === 'low'; built.update(5000, null); const g = window.hp.on === true ? group : small; if (window.hp.on) g.userData.update?.(cam.position); r.render(scene, cam); };
  window.hp = { on: false, end: () => { built.dispose(); r.dispose(); r.forceContextLoss(); },
    async show(on, v) {
      const s = spot, up = new T.Vector3(0, 1, 0), at = (i) => new T.Vector3(v[i], v[i + 1], v[i + 2]).applyAxisAngle(up, v[7] ?? 0).add(s); cam.fov = v[6]; cam.position.copy(at(0)); cam.updateProjectionMatrix(); cam.lookAt(at(3)); uniforms.peek.value.set(0, 0, 0, 0); cam.updateMatrixWorld(); const cost = {};
      for (const k of [false, on, false, on]) { this.on = k; for (let i = 0; i < 4; i++) draw(); done(); const a = performance.now(); for (let i = 0; i < 30; i++) draw(); done(); (cost[k] ??= []).push((performance.now() - a) / 30); } // 原来、现在轮流量两遍，取小的
      this.on = on; draw(); return { ms: Object.fromEntries(Object.entries(cost).map(([k, l]) => [k, +Math.min(...l).toFixed(2)])), calls: r.info.render.calls, tris: r.info.render.triangles, mine: on ? (on === true ? group : small).children.map((o) => [o.name.split('-').pop(), o.geometry.instanceCount]) : 0, bad: bad.splice(0) };
    } };
  return { 刻: Math.round(t2 - t1), 换掉: old.map((o) => o.name), at: spot };
};
export default async function ({ ev, send, shot, sleep, port, args }) {
  await send('Page.navigate', { url: `http://127.0.0.1:${port}/none` }); await sleep(800);
  for (const which of args.length ? args : ['rail', 'palace']) {
    console.log(which, JSON.stringify(await ev(`(${page})(${JSON.stringify(which)}).catch(e=>String(e.stack))`)));
    await ev(`hp.show(false,${JSON.stringify(Object.values(VIEWS[which])[0])})`); await sleep(300);
    for (const [name, v] of Object.entries(VIEWS[which])) for (const on of name === 'near' ? [false, true, 'low'] : [false, true]) { console.log(name, on, JSON.stringify(await ev(`hp.show(${JSON.stringify(on)},${JSON.stringify(v)})`))); await shot(`${which}-${name}-${on === 'low' ? 'low' : on ? 'hero' : 'was'}`); }
  }
}
