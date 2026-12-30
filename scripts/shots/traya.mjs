// 忉利天的固定机位（#710）：到达、门下仰望、进门、城内、善法堂里、昼度树、宝阶、四园、帝释宫、飞起来的鸟瞰、手机竖屏；每个机位印绘制次数和面数。
//   node scripts/shot.mjs <repo> "enter&debug&lang=zh" <out.png> "__js.S.status==='live'" 60 scripts/shots/traya.mjs [high|low] [只拍哪几个，逗号分开]
// high：不管机器几核都用一般画质的场景；low：手机画质；不写就照这台机器。
export const VIEWS = { // cruise：飞稳了平常的镜头
  cruise: { at: [0, 150], cam: [0, 71, 161.6], look: [0, 67, 150] }, cruise2: { at: [0, 110], cam: [0, 72.5, 131], look: [0, 67, 120] },
  // 站在哪里 [x, z]，镜头在哪里、看哪里（不写就照平常的镜头），竖屏
  arrive: { at: [0, 201] }, gate: { at: [0, 134], cam: [2.2, 1.3, 140.5], look: [-1.2, 15, 118] }, enter: { at: [0, 104], cam: [0, 2.3, 110], look: [0, 9.5, 0] }, city: { at: [47, 47], cam: [51, 3, 53], look: [0, 17, -20] },
  hall: { at: [0, 13], cam: [1.4, 2.6, 19.5], look: [0, 9, -4] }, tree: { at: [-150, -150], cam: [-143, 2.5, -139], look: [-169, 13, -169] }, stairs: { at: [216, 48], cam: [205, 4.5, 41], look: [250, -9, 55] }, garden: { at: [20, 190], cam: [24, 2.8, 194], look: [-2, 7, 162] }, south: { at: [3, 160], cam: [6, 2.6, 150], look: [0, 15, 205] }, outn: { at: [30, -190], cam: [33, 3.2, -183], look: [10, 22, -300] }, oute: { at: [196, -70], cam: [186, 3.2, -52], look: [330, 24, -190] }, high: { at: [0, 0], cam: [-40, 70, 150], look: [60, 60, -300] }, highw: { at: [0, 0], cam: [100, 70, 60], look: [-300, 55, -40] },
  back: { at: [0, 178], cam: [3, 2.2, 160], look: [0, 27, 196] }, eaves: { at: [100, 140], cam: [96, 2, 146], look: [114, 44, 114] }, gateup: { at: [48, 150], cam: [47, 2, 150], look: [48, 36, 122] },
  summit: { at: [0, 207], cam: [2.6, 4.6, 199], look: [0, -4, 250] }, summit2: { at: [0, 207], cam: [24, 27, 222], look: [-3, -9, 268] }, summit3: { at: [0, 207], cam: [-60, 34, 240], look: [90, -6, 130] },
  east: { at: [150, 0], cam: [143, 2.4, 5], look: [173, 8, -8] }, palace: { at: [8, -24], cam: [12, 2.4, -20.5], look: [-3, 22, -62] }, pool: { at: [147, 169], cam: [141, 3.2, 163], look: [175, 1, 176] }, pond: { at: [15, 106], cam: [10, 2.2, 108], look: [34, 4, 92] }, naga: { at: [138, -160], cam: [131, 4, -152], look: [205, 8, -205] },
  film14: { at: [24, 100], cam: [25.6, 52, 106], look: [21, 49, 86] }, film15: { at: [30, 90], cam: [29.2, 66, 95.6], look: [28, 64, 80] }, film16: { at: [-130, -115], cam: [-131.2, 65.7, -109], look: [-128.7, 67, -127] }, // 短片 14、15、16 的机位（正中一条就是竖的画面）
  air: { at: [0, 160], cam: [44, 66, 240], look: [-8, 0, 10] }, over: { at: [-120, 120], cam: [-205, 105, 215], look: [6, 0, -14] }, far: { at: [0, 0], cam: [-20, 62, 40], look: [150, 30, -300] }, market: { at: [70, 93], cam: [82, 2.6, 92.5], look: [66, 3.4, 98] }, lane: { at: [47, 80], cam: [48.6, 2.4, 92], look: [47, 9, 30] }, wall: { at: [60, 131], cam: [63, 1.6, 133], look: [50, 10, 125] }, phone: { at: [0, 201], tall: true }, phone2: { at: [0, 100], cam: [0, 2.3, 106], look: [0, 14, 0], tall: true },
};
export default async function ({ app, ev, until, shot, sleep, args: [mode, only] }) {
  const room = app.room, me = await ev('__js.S.me'), p = room.people.get(me), nal = room.maps.nalanda.world;
  nal.objects.test = { x: p.dx, z: p.dz, reach: 5, to: 'trayastrimsa' }; p.last.go = 0; await ev(`__js.send({t:'go',map:'trayastrimsa'})`); await sleep(600); delete nal.objects.test;
  await until(`__js.S.map==='trayastrimsa'&&__js.S.status==='live'`); await until('__js.scene.debug?.me?.().visible', 90);
  await ev(`(()=>{const r=__js.scene.renderer,raw=r.render.bind(r);r.render=(s,c)=>{if(c.isPerspectiveCamera){window.__scene=s;window.__focus?.();const v=window.__view;if(v){c.position.set(...v.cam);c.lookAt(...v.look);c.updateMatrixWorld();}}raw(s,c);};})()`); await until('!!window.__scene');
  if (mode === 'high' || mode === 'low') console.log('重建', await ev(`(async()=>{const T=await import('/vendor/three.module.min.js'),m=await import('/scene3d/trayastrimsa-scene.js'),s=__scene,old=s.getObjectByName('trayastrimsa');s.remove(old);const t=performance.now(),b=await m.buildScene({scene:s,renderer:__js.scene.renderer,lowPower:${mode === 'low'}});window.__focus=()=>{const q=__js.S.people.get(__js.S.me);b.update(performance.now(),new T.Vector3(q.x,.9,q.z));};return Math.round(performance.now()-t)+' ms'})()`));
  for (const [name, v] of Object.entries(VIEWS)) {
    if (only ? !only.split(',').includes(name) : ['back', 'eaves', 'gateup', 'summit2', 'summit3', 'east', 'palace', 'pool', 'pond', 'naga', 'over', 'wall', 'phone2', 'film14', 'film15', 'film16'].includes(name)) continue;
    const [x, z] = v.at; Object.assign(p, { x, dx: x, z, dz: z }); await ev(`Object.assign(__js.S.people.get(__js.S.me),{x:${x},dx:${x},z:${z},dz:${z}})`);
    await ev(`(()=>{const c=document.querySelector('#scene');${v.tall ? `Object.defineProperty(window,'innerWidth',{value:${v.tall ? 280 : 0},configurable:true,writable:true});c.style.cssText='width:280px;height:'+innerHeight+'px;right:auto'` : `if(window.__iw)Object.defineProperty(window,"innerWidth",{value:window.__iw,configurable:true,writable:true});window.__iw??=innerWidth;c.style.cssText=''`};window.dispatchEvent(new Event('resize'));window.__view=${v.cam ? JSON.stringify({ cam: v.cam, look: v.look }) : 'null'};})()`);
    await sleep(1600); console.log(name, await ev(`new Promise(r=>{let n=0,a;const f=t=>{a??=t;if(++n>30)r(JSON.stringify({ms:Math.round((t-a)/3)/10,...__js.scene.debug.stats()}));else requestAnimationFrame(f)};requestAnimationFrame(f)})`)); await shot(name);
  }
}
