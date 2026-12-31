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
  let seen = null, shot = null, drawn = 0, u = 0, peeks = null, lastSun = null, rise = null;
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
    camera.fov = fov; camera.near = shot.near ?? .1; if (shot.map === 'trayastrimsa') camera.far = 1500; /* 场景看到别的数会把视角改回去 */ camera.view = null; camera.aspect = out.width / out.height; camera.updateProjectionMatrix();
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
      seen = scene; aim(scene, camera); const light = r.toneMappingExposure; r.toneMappingExposure = light * (shot.exposure ?? 1); draw(scene, camera); r.toneMappingExposure = light; drawn++; // exposure：暗的窟里、廊里，镜头的曝光开大一点
     
      ctx.imageSmoothingQuality = 'high'; ctx.drawImage(r.domElement, 0, 0, out.width, out.height);
    };
  }
  // 小和尚照脚本走：只改这个画面里他自己的位置，速度还是网站的：走 2.4 米/秒，fly 时 14 米/秒；high：开拍时已经飞在几米高
  // path：沿一串点走（绕塔）。每一格都放在路上该到的地方，去处写在前面一步，人就不停、朝着路的方向
  let since = 0;
  function along2(path, d) { for (let i = 1; i < path.length; i++) { const [a, b] = [path[i - 1], path[i]], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (d <= l || i === path.length - 1) return [a[0] + (b[0] - a[0]) * Math.min(1, d / l), a[1] + (b[1] - a[1]) * Math.min(1, d / l)]; d -= l; } }
  function fly() { const l = shot?.monk?.track, p = __js.S.people.get(__js.S.me); if (!l || !p) return false; const a = l[Math.min(l.length - 1, Math.max(0, Math.round((date - since) * .03) - 1))]; Object.assign(p, { x: a[0], z: a[1], dx: a[2], dz: a[3], fly: !!a[4], land: !!a[5], h: a[6], dh: a[7], mt: date, sitting: false, anim: null }); return true; } // track：每一格的位置和高度（PROTOCOL 72 的飞）
  function follow() { if (fly()) return; const path = shot?.monk?.path; if (!path) return; const p = __js.S.people.get(__js.S.me), d = (shot.monk.speed || 2.4) * (date - since) / 1000, a = along2(path, d), b = along2(path, d + .6); if (p) Object.assign(p, { x: a[0], z: a[1], dx: b[0], dz: b[1], mt: date }); }
  function place(m) { since = date; if (fly()) return; if (m?.path) m.from = m.path[0]; const p = __js.S.people.get(__js.S.me); if (p && m) Object.assign(p, { x: m.from[0], z: m.from[1], dx: (m.to || m.from)[0], dz: (m.to || m.from)[1], mt: date, fly: !!m.fly, fh: m.high || 0, sitting: false, anim: null }); }
  window.__cap = {
    start(s, w, h, hour) {
      out.width = w; out.height = h; shot = s; u = 0; peeks = null; lastSun = null; rise = null; hook();
      frozen = true; perf = Math.max(1e6, perf + 1000); date = RealDate.UTC(2026, 11, 30, hour - 8);
      for (let i = 0; i < (s.monk?.fly && !s.monk.high ? 120 : s.wait ? 90 : 24); i++) { place(s.monk); this.step(0); } // 先跑几格让画面、影子就位，人也转到要走的方向；飞的先升到飞稳的高度；等人物的多跑几格，让他淡入完
      // settle：再过几秒（每格四分之一秒），让进暗处的眼睛、天光、载入时画的壁画都到位；要拍「慢慢亮起来」就设 0
      for (let i = 0; i < (s.settle ?? 8) * 4; i++) { place(s.monk); perf += 250 - 1000 / 30; date += 250 - 1000 / 30; this.step(0); }
      place(s.monk); drawn = 0; const undone = new Set(); seen?.traverseVisible((o) => { for (const m of [o.material].flat()) { const d = m && renderer().properties.get(m).uniforms?.done; if (d && d.value < 1) undone.add(o.name || o.type); } });
      return { undone: [...undone], people: __js.scene.debug.people?.().length, placeholder: __js.scene.debug.placeholder, size: [renderer().domElement.width, renderer().domElement.height] };
    },
    step(t) { u = t; perf += 1000 / 30; date += 1000 / 30; follow(); flush(perf); },
    skip(n, t) { for (; n > 0; n -= 7) { const k = Math.min(n, 7) - 1; perf += k * 1000 / 30; date += k * 1000 / 30; this.step(t); } }, // 快快过 n 格，每 7 格画一次：场景自己慢慢变的光（天亮、眼睛适应）也跟得上（小样、接着拍用）
    async grab(t) {
      const n = drawn; this.step(t); if (drawn !== n + 1) throw new Error('这一格画了 ' + (drawn - n) + ' 次');
      const b = await new Promise((r) => out.toBlob(r, 'image/jpeg', .95)), a = new Uint8Array(await b.arrayBuffer()); let s = '';
      for (let i = 0; i < a.length; i += 32768) s += String.fromCharCode.apply(null, a.subarray(i, i + 32768)); return btoa(s);
    },
  };

  // 直接编成 H.264（film.mjs）：一段一段画，段尾留在内存里和下一段的头几格交叠，不存图
  let enc = null, held = [], box = [], desc = null, oops = null;
  const b64 = (a) => { let t = ''; for (let i = 0; i < a.length; i += 32768) t += String.fromCharCode.apply(null, a.subarray(i, i + 32768)); return btoa(t); };
  // 每一格缩成 64×36 记下：平均多亮、有多少变化、和上一格差多少（film.mjs 用来找黑帧、空白、冻结、跳格）
  const mini = document.createElement('canvas'), mctx = mini.getContext('2d', { willReadFrequently: true }); mini.width = 64; mini.height = 36; let was = null;
  function gauge(src = out) {
    mctx.drawImage(src, 0, 0, 64, 36); const d = mctx.getImageData(0, 0, 64, 36).data, n = 64 * 36, a = new Float32Array(n); let sum = 0, sq = 0, diff = 0;
    for (let i = 0; i < n; i++) { a[i] = .3 * d[i * 4] + .59 * d[i * 4 + 1] + .11 * d[i * 4 + 2]; sum += a[i]; sq += a[i] * a[i]; if (was) diff += Math.abs(a[i] - was[i]); }
    const mean = sum / n, got = [+mean.toFixed(1), +Math.sqrt(Math.max(0, sq / n - mean * mean)).toFixed(1), was ? +(diff / n).toFixed(3) : -1]; was = a; return got;
  }
  let gauges = [], stills = [];
  window.__film = {
    gauges() { const g = gauges; gauges = []; was = null; return g; },
    // 材质上有贴图、图却没有载进来的
    holes() { const no = new Set(); seen?.traverse((o) => { if (!o.visible) return; for (const m of [o.material].flat().filter(Boolean)) for (const [k, v] of Object.entries(m)) if (v?.isTexture && !v.isRenderTargetTexture && !v.isDataTexture && !v.isDepthTexture && !v.isFramebufferTexture && (v.image == null || v.image.width === 0)) no.add((o.name || o.type) + '.' + k); }); return [...no]; },
    // 镜头有没有穿过东西：沿路取点，看前后两点之间、四周 room 米以内有没有面（用画面上真的几何算）。跟着人走的镜头不算
    async walls(s, n = 24, room = .3) {
      if (s.follow) return []; const T = await import('/vendor/three.module.min.js'), hits = new Map(), ray = new T.Raycaster(), solid = [];
      seen.traverseVisible((o) => { const m = [o.material].flat()[0]; if (o.isMesh && m && !/sky|dome|cloud|haze|glow|mist/i.test(o.name) && !(m.transparent && !m.depthWrite) && o.layers.mask) solid.push(o); });
      const at = (i) => new T.Vector3(...along(s.cam, i / n, (c) => c.at)), test = (from, dir, far, i) => { ray.set(from, dir); ray.far = far; for (const h of ray.intersectObjects(solid, false)) { const k = h.object.name || h.object.type; hits.set(k, [...(hits.get(k) || []), i / n]); } };
      let a = at(0);
      for (let i = 0; i <= n; i++) { const b = at(i), d = b.clone().sub(a), l = d.length(); if (l > 1e-4) test(a, d.normalize(), l, i); for (const w of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) test(b, new T.Vector3(...w), room, i); a = b; }
      return [...hits].map(([k, t]) => `${k}（${t[0].toFixed(2)} 到 ${t.at(-1).toFixed(2)}）`);
    },
    async still(t, w) { __cap.step(t); const c = new OffscreenCanvas(w, Math.round(w * out.height / out.width)), x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(out, 0, 0, c.width, c.height); stills.push(c); return gauge(); },
    async sheet(cols, labels) { const c = stills[0], s = new OffscreenCanvas(c.width * cols, c.height * Math.ceil(stills.length / cols)), x = s.getContext('2d'); stills.forEach((q, i) => { const X = i % cols * c.width, Y = Math.floor(i / cols) * c.height; x.drawImage(q, X, Y); if (labels) { x.font = '14px sans-serif'; x.fillStyle = '#000a'; x.fillRect(X, Y, 130, 20); x.fillStyle = '#fff'; x.fillText(labels[i], X + 5, Y + 15); } }); stills = []; return b64(new Uint8Array(await (await s.convertToBlob({ type: 'image/jpeg', quality: .88 })).arrayBuffer())); },
    // 验成片：真的放得出来，长度、大小对；在 marks 这几处截图。文件分块送进来
    add(part) { (this.bytes ||= []).push(part); },
    async check(marks, w) {
      const raw = this.bytes.map((p) => Uint8Array.from(atob(p), (c) => c.charCodeAt(0))); const v = document.createElement('video'); v.muted = true; v.src = URL.createObjectURL(new Blob(raw, { type: 'video/mp4' }));
      await new Promise((ok, no) => { v.onloadeddata = ok; v.onerror = () => no(new Error('成片放不出来：' + v.error?.message)); }); const g = []; was = null;
      for (const t of marks) { await new Promise((ok, no) => { v.onerror = () => no(new Error('解码出错：' + v.error?.message)); setTimeout(() => no(new Error('成片在 ' + t + ' 秒解不出画面')), 15000); const shown = (_, m) => (Math.abs(m.mediaTime - t) < .05 ? ok() : v.requestVideoFrameCallback(shown)); v.requestVideoFrameCallback(shown); v.currentTime = t; }); // 等那一格真的摆出来，不然截到上一格
        const c = new OffscreenCanvas(w, Math.round(w * v.videoHeight / v.videoWidth)), x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(v, 0, 0, c.width, c.height); stills.push(c); g.push(gauge(v)); }
      return { secs: v.duration, w: v.videoWidth, h: v.videoHeight, g };
    },
    // 问哪一种编得了：先要显卡的，再要软件的
    async pick(cfg, soft) { for (const hardwareAcceleration of soft ? ['prefer-software'] : ['prefer-hardware', 'prefer-software']) { const c = { ...cfg, hardwareAcceleration }; try { if ((await VideoEncoder.isConfigSupported(c)).supported) return c; } catch {} } return null; },
    open(cfg) { box = []; desc = null; oops = null; enc = new VideoEncoder({ error: (e) => { oops = e; }, output: (c, m) => { const a = new Uint8Array(c.byteLength); c.copyTo(a); box.push({ t: c.timestamp, key: c.type === 'key', data: b64(a) }); if (m?.decoderConfig?.description) desc = { avcC: b64(new Uint8Array(m.decoderConfig.description)), color: m.decoderConfig.colorSpace }; } }); enc.configure(cfg); },
    // 画第 from 到 to 格（不含 to）；这一段共 n 格，头 fade 格和留着的叠，尾 tail 格留着；mute：只留尾巴，不编
    async take(from, to, n, fade, tail, mute) {
      for (let i = from; i < to; i++) {
        const before = drawn; __cap.step(n > 1 ? i / (n - 1) : 0); if (drawn !== before + 1) throw new Error('这一格画了 ' + (drawn - before) + ' 次');
        if (i >= n - tail) { held.push(await createImageBitmap(out)); continue; }
        if (mute) continue;
        if (i < fade && held[i]) { const k = (i + 1) / (fade + 1); ctx.globalAlpha = 1 - k * k * (3 - 2 * k); ctx.drawImage(held[i], 0, 0); ctx.globalAlpha = 1; held[i].close(); if (i === fade - 1) held = held.slice(fade); }
        gauges.push(gauge());
        const f = new VideoFrame(out, { timestamp: Math.round(i * 1e6 / 30), duration: 33333 }); enc.encode(f, { keyFrame: i === from ? from === 0 : i % 60 === 0 }); f.close();
        while (enc.encodeQueueSize > 3) await new Promise((r) => setTimeout(r, 4)); if (oops) throw oops;
      }
      const got = box; box = []; return got;
    },
    async close() { await enc.flush(); enc.close(); if (oops) throw oops; const got = box; box = []; return { got, desc }; },
    drop() { for (const b of held) b.close(); held = []; },
  };
})();
