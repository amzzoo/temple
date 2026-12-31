// 拍图脚本共用的几样：摆位置、转镜头、等到站、照清单一张张拍。各脚本自己的走法、清单留在自己的档里。
//   const { me, room, p, cam, put, come, stats, draw, tour } = await kit(ctx, { … });   ctx 是 shot.mjs 传进来的那一包
//   pitch、dist：put 没给时的俯角和远近；camDist：只转镜头时的远近；whole：等整处到齐（最多 15 秒）才算到
export async function kit({ app, ev, until, shot, sleep }, { pitch: P = .155, dist: D = 6.6, camDist = D, whole = false } = {}) {
  const me = await ev('__js.S.me'), room = app.room, p = () => room.people.get(me);
  const stats = () => ev('JSON.stringify([__js.scene.debug.stats(),__js.scene.debug.placeholder])');
  const cam = (yaw, pitch = P, dist = camDist) => ev(`Object.assign(__js.scene.debug.cam,{yaw:${yaw},pitch:${pitch},dist:${dist}})`);
  // 服务器和页面里的自己一起摆过去，镜头也摆好
  const put = async (x, z, yaw, pitch = P, dist = D) => { Object.assign(p(), { x, z, dx: x, dz: z, mt: Date.now() }); await ev(`(()=>{Object.assign(__js.S.people.get(__js.S.me),{x:${x},z:${z},dx:${x},dz:${z},mt:Date.now()});Object.assign(__js.scene.debug.cam,{yaw:${yaw},pitch:${pitch},dist:${dist}})})()`); };
  const come = async (map) => { await until(`__js.S.map==='${map}'&&__js.S.status==='live'`, 60); await ev('__js.scene.ready.then(()=>1)'); if (whole) await ev('Promise.race([__js.scene.complete,new Promise(r=>setTimeout(r,15000))]).then(()=>1)'); await sleep(whole ? 1200 : 1500); };
  // 连画 8 格再等显卡，量 7 次取中间：每格毫秒、绘制次数、三角面
  const draw = () => ev(`(()=>{const r=__js.scene.renderer,o=r.render;return new Promise(done=>{let best=null;r.render=function(s,c){if(!best||s.children.length>best[0].children.length)best=[s,c];return o.call(this,s,c)};setTimeout(()=>{r.render=o;if(!best)return done('这一刻没有画，不量');const [s,c]=best,gl=r.getContext(),px=new Uint8Array(4),sync=()=>gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px),a=[];for(let k=0;k<7;k++){sync();const t=performance.now();for(let i=0;i<8;i++)o.call(r,s,c);sync();a.push((performance.now()-t)/8)}a.sort((x,y)=>x-y);done(JSON.stringify({ms:+a[3].toFixed(2),min:+a[0].toFixed(2),calls:r.info.render.calls,tris:r.info.render.triangles,size:r.domElement.width+'x'+r.domElement.height}))},150)})})()`);
  // list：['名字:x,z,yaw,pitch,dist', …]，只有名字的照现在的样子拍
  const tour = async (list, { wait = 1000, say = draw } = {}) => { for (const v of list) { const [name, at] = v.split(':'); if (at) { await put(...at.split(',').map(Number)); await sleep(wait); } await shot(name); console.log(name, await say()); } };
  return { me, room, p, stats, cam, put, come, draw, tour };
}
