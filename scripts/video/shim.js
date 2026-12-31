// 注进页面的一小段（只在拍摄用的 Chrome 里，网站的程序一个字都不改）：
// 平常时间照走；__cap.freeze() 以后时间停住，__cap.step() 每次前进 1/30 秒、跑一轮 requestAnimationFrame。
(() => {
  const realNow = performance.now.bind(performance), RealDate = Date, realRAF = requestAnimationFrame.bind(window);
  let frozen = false, perf = 0, date = 0, queue = new Map(), id = 0, clock = null;
  Object.defineProperty(navigator, 'hardwareConcurrency', { get: () => 8 }); // 固定用高画质
  performance.now = () => (frozen ? perf : realNow());
  const now = () => (frozen ? date : RealDate.now());
  window.Date = class extends RealDate { constructor(...a) { if (a.length) super(...a); else super(now()); } static now() { return now(); } };
  window.requestAnimationFrame = (fn) => { queue.set(++id, fn); if (!frozen) realRAF(tick); return id; };
  window.cancelAnimationFrame = (n) => queue.delete(n);
  function flush(t) { const q = queue; queue = new Map(); for (const fn of q.values()) try { fn(t); } catch (e) { console.error(e); } }
  function tick() { if (!frozen && queue.size) flush(realNow()); }

  const out = document.createElement('canvas'), ctx = out.getContext('2d');
  let shot = null, drawn = 0, u = 0, peeks = null, lastSun = null, rise = null;
  const mix = (a, b, k) => a + (b - a) * k;
  const EASE = { linear: (t) => t, inout: (t) => t * t * (3 - 2 * t), out: (t) => 1 - (1 - t) ** 2, in: (t) => t * t, soft: (t) => mix(t, t * t * (3 - 2 * t), .6) };
  // 镜头的路：几个点之间用 Catmull-Rom 连起来，转弯不会顿
  function along(keys, t, pick) {
    const n = keys.length - 1; if (!n) return pick(keys[0]);
    const f = Math.min(t * n, n - 1e-6), i = Math.floor(f), k = f - i, at = (j) => pick(keys[Math.max(0, Math.min(n, j))]);
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    return b.map((_, j) => .5 * (2 * b[j] + (c[j] - a[j]) * k + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * k * k + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * k ** 3));
  }
  // 跟人的镜头：上下台阶时人一级一级升降，镜头平滑地跟，不跟着一顿一顿；飞的时候照人
  const level = (y) => (rise = rise === null || shot.monk?.fly ? y : rise + (y - rise) * .16);
  function aim(scene, camera) {
    const S = __js.S, me = __js.scene.debug.people?.().find((p) => p.id === S.me) || { x: 0, y: 0, z: 0 };
    const k = EASE[shot.ease || 'soft'](u), base = shot.follow ? [me.x, level(me.y), me.z] : [0, 0, 0], add = (v) => v.map((q, i) => q + base[i]);
    const pos = add(along(shot.cam, k, (c) => c.at)), look = add(along(shot.cam, k, (c) => c.look));
    const [fov, roll] = along(shot.cam, k, (c) => [c.fov ?? 50, c.roll ?? 0]);
    camera.fov = fov; camera.near = shot.near ?? .1; camera.far = { sumeru: 4200, trayastrimsa: 1500 }[shot.map] ?? 900; camera.view = null; camera.aspect = out.width / out.height; camera.updateProjectionMatrix();
    camera.up.set(0, 1, 0); camera.position.set(...pos); camera.lookAt(...look); camera.rotateZ(roll * Math.PI / 180); camera.updateMatrixWorld();
    scene.traverse((o) => {
      if (o.geometry?.attributes?.seat) o.visible = !shot.noBirds; // 鸟贴着镜头飞过会变成一块白
      if (o.geometry?.type === 'RingGeometry' && o.geometry.parameters.outerRadius < 1) o.visible = false; // 脚下的选人圈、落点记号是界面，不拍（须弥山的海也是 RingGeometry，别一起关掉）
      if (o.isDirectionalLight && o.castShadow && shot.shadow && lastSun !== shot.name) { // 影子的范围跟镜头，不跟人
        const [x, y, z] = shot.shadow, d = o.position.clone().sub(o.target.position); lastSun = shot.name;
        o.target.position.set(x, y, z); o.position.copy(o.target.position).add(d); o.updateMatrixWorld(); o.target.updateMatrixWorld();
        const r = shot.shadowSize || 38; Object.assign(o.shadow.camera, { left: -r, right: r, top: r, bottom: -r, far: 260 }); o.shadow.camera.updateProjectionMatrix();
        renderer().shadowMap.needsUpdate = true;
      }
    });
    // 忉利天会把镜头和访客之间的东西打成网点；镜头不跟人时关掉
    if (!peeks) { peeks = []; scene.traverse((o) => { for (const m of [o.material].flat()) { const p = m && renderer().properties.get(m).uniforms?.peek; if (p) peeks.push(p); } }); if (!peeks.length) peeks = null; }
    if (!shot.follow || shot.monk?.fly) for (const p of peeks || []) p.value.w = 0;
  }
  const renderer = () => __js.scene.renderer;
  function hook() {
    const r = renderer(); if (r.__cap) return; r.__cap = true;
    const draw = r.render.bind(r);
    r.render = (scene, camera) => {
      if (!frozen || !shot || r.getRenderTarget() || !camera.isPerspectiveCamera) return draw(scene, camera);
      aim(scene, camera); draw(scene, camera); drawn++;
      ctx.imageSmoothingQuality = 'high'; ctx.drawImage(r.domElement, 0, 0, out.width, out.height);
    };
  }
  // 小和尚照脚本走：只改这个画面里他自己的位置，速度还是网站的：走 2.4 米/秒，fly 时 14 米/秒；high：开拍时已经飞在几米高
  function place(m) { const p = __js.S.people.get(__js.S.me); if (p && m) Object.assign(p, { x: m.from[0], z: m.from[1], dx: (m.to || m.from)[0], dz: (m.to || m.from)[1], mt: date, fly: !!m.fly, fh: m.high || 0, sitting: false, anim: null }); }
  window.__cap = {
    start(s, w, h, hour) {
      out.width = w; out.height = h; shot = s; u = 0; peeks = null; lastSun = null; rise = null; hook();
      frozen = true; perf = Math.max(1e6, perf + 1000); date = RealDate.UTC(2026, 11, 30, hour - 8);
      for (let i = 0; i < (s.monk?.fly && !s.monk.high ? 120 : s.wait ? 90 : 24); i++) { place(s.monk); this.step(0); } // 先跑几格让画面、影子就位，人也转到要走的方向；飞的先升到飞稳的高度；等人物的多跑几格，让他淡入完
      place(s.monk); drawn = 0; return { people: __js.scene.debug.people?.().length, placeholder: __js.scene.debug.placeholder, size: [renderer().domElement.width, renderer().domElement.height] };
    },
    step(t) { u = t; perf += 1000 / 30; date += 1000 / 30; flush(perf); },
    async grab(t) {
      const n = drawn; this.step(t); if (drawn !== n + 1) throw new Error('这一格画了 ' + (drawn - n) + ' 次');
      const b = await new Promise((r) => out.toBlob(r, 'image/jpeg', .95)), a = new Uint8Array(await b.arrayBuffer()); let s = '';
      for (let i = 0; i < a.length; i += 32768) s += String.fromCharCode.apply(null, a.subarray(i, i + 32768)); return btoa(s);
    },
  };
})();
