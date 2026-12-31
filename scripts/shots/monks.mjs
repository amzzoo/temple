// 经典场景里的比丘（#785）：把挂钟拨到那一刻，镜头直接对着某一位拍；量画的次数，还有「画比丘」和「不画比丘」一格差几毫秒（等显卡做完）
//   node scripts/shot.mjs <repo> "enter&debug&go=jeta" <out.png> "__js.S.status==='live'" 60 scripts/shots/monks.mjs jeta 名字:第几位,第几秒,方位,仰角,多远,看多高,视角 … [offline]
// 方位 0 是正面，正数往这一位的左边转；秒数是 play(t) 的 t
export default async function ({ app, ev, until, shot, sleep, args: [map, ...views] }) {
  await until(`__js.S.map==='${map}'&&__js.S.status==='live'`, 60); await ev('__js.scene.ready.then(()=>1)'); await ev('Promise.race([__js.scene.complete,new Promise(r=>setTimeout(r,20000))]).then(()=>1)');
  await ev(`document.head.insertAdjacentHTML('beforeend','<style>#toast,#route,#door,body>*:not(canvas):not(:has(canvas)){visibility:hidden!important}</style>')`);
  await ev(`(async()=>{const m=await import('/scene3d/${map}-monks.js'),now=Date.now.bind(Date),r=__js.scene.renderer,o=r.render.bind(r);window.__t=0;window.__hold=null;Date.now=()=>window.__hold===null?now():window.__hold;window.__play=m.play;
    r.render=(s,c)=>{if(s.children.length>3){window.__draw=[s,c,o];const w=window.__cam;if(w){c.position.set(...w.at);c.up.set(0,1,0);c.lookAt(...w.to);c.fov=w.fov;c.updateProjectionMatrix();c.updateMatrixWorld();}}o(s,c);};})()`);
  const me = await ev('__js.S.me');
  for (const v of views.filter((s) => s.includes(':'))) {
    const [name, spec] = v.split(':'), [i, t, az, up, dist, look, fov = 40] = spec.split(',').map(Number);
    const at = JSON.parse(await ev(`(()=>{const p=__play(${t}).monks[${i}].pose,a=p.yaw+${az};const to=[p.x,p.y+${look},p.z],k=Math.cos(${up})*${dist};window.__cam={to,at:[p.x+Math.sin(a)*k,to[1]+Math.sin(${up})*${dist},p.z+Math.cos(a)*k],fov:${fov}};window.__hold=${t}*1000;return JSON.stringify([p.x+Math.sin(a)*(${dist}+2.5),p.z+Math.cos(a)*(${dist}+2.5)])})()`)), q = app.room.people.get(me);
    Object.assign(q, { x: at[0], z: at[1], dx: at[0], dz: at[1] }); await ev(`Object.assign(__js.S.people.get(__js.S.me),{x:${at[0]},z:${at[1]},dx:${at[0]},dz:${at[1]}})`); await sleep(name === views[0].split(':')[0] ? 9000 : 2600); await shot(name);
    console.log(name, await ev(`(()=>{const [s,c,o]=__draw,r=__js.scene.renderer,g=s.getObjectByName('bhikkhus'),gl=r.getContext(),px=new Uint8Array(4),sync=()=>gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px),run=(on)=>{g.visible=on;sync();const t=performance.now();for(let k=0;k<8;k++)o(s,c);sync();return(performance.now()-t)/8};
      const a=[],b=[];for(let k=0;k<9;k++){a.push(run(true));b.push(run(false));}g.visible=true;o(s,c);const calls=r.info.render.calls;a.sort((x,y)=>x-y);b.sort((x,y)=>x-y);return JSON.stringify({比丘:g.children.filter(m=>m.visible).map(m=>m.name+' '+(m.geometry.instanceCount??'')),calls,有:+a[4].toFixed(2),没有:+b[4].toFixed(2)})})()`));
  }
  if (views.includes('offline')) { await ev(`__js.S.status='offline'`); await sleep(400); console.log('看不到大家时', await ev(`JSON.stringify(__draw[0].getObjectByName('bhikkhus').visible)`)); }
  console.log('下载', await ev(`JSON.stringify(performance.getEntriesByType('resource').filter(r=>/bhikkhu-.*(bin|webp)/.test(r.name)).map(r=>[r.name.split('/').pop(),Math.round(r.startTime),r.encodedBodySize]))`), await ev('JSON.stringify(__js.scene.debug.times)'));
}
