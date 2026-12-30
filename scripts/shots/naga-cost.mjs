// 龙宫「变快」（#762）：同一次打开里量龙宫各处和忉利天，一般、手机画质各一遍；有旧版就在同一处新旧轮流量。每格等显卡画完（读一个点）才停表。
//   node scripts/shot.mjs <repo> "enter&debug&lang=zh&go=trayastrimsa" <out.png> "__js.S.status==='live'" 60 scripts/shots/naga-cost.mjs [旧版模块的网址|none] [拍图：shots]
// 旧版：git worktree/show 把旧的 public/scene3d 放到 public/scene3d-old（量完删掉，不要提交），这里给 /scene3d-old/naga-scene.js
import { VIEWS } from './naga.mjs';
const TRAYA = [[0, 201, 0], [0, 40, 0], [47, 80, 0]];
export default async function ({ app, ev, send, until, shot, sleep, args: [old = 'none', pics] }) {
  const room = app.room, p = () => room.people.get(meId), come = async (map) => { await until(`__js.S.map==='${map}'&&__js.S.status==='live'`, 90); await ev('__js.scene.ready.then(()=>1)'); await sleep(2500); }; let meId = await ev('__js.S.me');
  const go = async (map) => { const w = room.maps[p().map].world, q = p(); w.objects.test = { x: q.x, z: q.z, reach: 5, to: map }; q.last.go = 0; await ev(`__js.send({t:'go',map:'${map}'})`); await come(map); delete w.objects.test; };
  const put = (x, z, yaw) => { Object.assign(p(), { x, z, dx: x, dz: z, mt: Date.now() }); return ev(`(()=>{Object.assign(__js.S.people.get(__js.S.me),{x:${x},z:${z},dx:${x},dz:${z},mt:Date.now()});if(${yaw}!=null)__js.scene.debug.cam.yaw=${yaw};window.dispatchEvent(new Event('resize'))})()`); };
  const wrap = () => ev(`(()=>{if(!window.__css){window.__css=1;const st=document.createElement('style');st.textContent='*{visibility:hidden!important}#scene{visibility:visible!important}';document.head.append(st);}const r=__js.scene.renderer;if(r.__timed)return;r.__timed=true;const g=r.getContext(),raw=r.render.bind(r),px=new Uint8Array(4);window.__ms=[];r.render=(s,c)=>{const main=c.isPerspectiveCamera&&!r.getRenderTarget();if(main){window.__scene=s;window.__each?.();const v=window.__view;if(v){c.position.set(...v.cam);c.lookAt(...v.look);c.fov=50;c.far=720;c.updateProjectionMatrix();c.updateMatrixWorld();}}const t=performance.now();raw(s,c);if(main){g.readPixels(0,0,1,1,g.RGBA,g.UNSIGNED_BYTE,px);__ms.push(performance.now()-t);}};})()`);
  const time = (ms = 900) => ev(`(()=>{__ms.length=0;return new Promise(r=>setTimeout(()=>{const a=__ms.sort((p,q)=>p-q);r(a[a.length>>1])},${ms}));})()`), one = (v) => v.toFixed(1), size = (w, h) => send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false });
  const control = async (note) => { await wrap(); await ev('window.__view=window.__each=null'); const got = []; for (const at of TRAYA) { await put(...at); await sleep(1800); got.push(one(await time())); } console.log(note, '忉利天', got.join(' / '), 'ms'); };
  const naga = async (low) => {
    await wrap(); const q = low ? '手机' : '一般'; if (low) console.log('抗锯齿', await ev('__js.scene.renderer.getContext().getContextAttributes().antialias'), '像素比', await ev('__js.scene.renderer.getPixelRatio()'));
    if (old !== 'none') console.log('旧版', await ev(`(async()=>{const T=await import('/vendor/three.module.min.js'),m=await import('${old}'),s=__scene,box=new T.Scene();const b=await m.buildScene({scene:s,renderer:__js.scene.renderer,lowPower:${!!low}}),all=s.children.filter(c=>c.name==='naga'),was=all.at(-1),now=all[0],hook=s.onBeforeRender;window.__which=(o)=>{was.visible=o;now.visible=!o;s.onBeforeRender=o?()=>{}:hook;window.__each=o?()=>{const q=__js.S.people.get(__js.S.me),f=__js.scene.debug.me?.().position;b.update(performance.now(),new T.Vector3(q.x,f?f.y+.9:0,q.z));}:null;};__which(false);return all.length+' 份'})()`));
    for (const [name, v] of Object.entries(VIEWS)) {
      await size(...(v.tall ? [390, 780] : [1280, 720])); await put(...v.at, null); await ev(`window.__view=${JSON.stringify({ cam: v.cam, look: v.look })}`); await sleep(1300); const a = [], b = [];
      for (let k = 0; k < (old === 'none' ? 1 : 2); k++) { if (old !== 'none') { await ev('__which(true)'); await sleep(350); b.push(await time(600)); await ev('__which(false)'); await sleep(350); } a.push(await time(600)); }
      const mid = (l) => l.reduce((s, x) => s + x, 0) / l.length; console.log(q, name, b.length ? `旧 ${one(mid(b))} →` : '', `${one(mid(a))} ms`, await ev('JSON.stringify(__js.scene.debug.stats())')); if (pics) await shot((low ? 'low-' : '') + name);
    }
    await size(1280, 720); await ev('window.__view=window.__each=null');
  };
  await size(1280, 720); await come('trayastrimsa'); await control('一般 先'); await go('naga'); await naga(false); await go('trayastrimsa'); await control('一般 后');
  await send('Emulation.setHardwareConcurrencyOverride', { hardwareConcurrency: 4 }); await send('Page.reload'); await sleep(3000); await until("window.__js?.S?.status==='live'", 60); meId = await ev('__js.S.me'); const at = await ev('__js.S.map'); if (at !== 'trayastrimsa') console.log('重开以后在', at); // 四核以下 = 低画质
  if (at === 'trayastrimsa') { await come(at); await control('手机 先'); await go('naga'); } else await come('naga'); await naga(true); await go('trayastrimsa'); await control('手机 后');
}
