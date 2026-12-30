// 站着不动时每格画多少面、重画阴影的那几格多少（#698）：node scripts/shot.mjs <repo> "enter&debug&go=sumeru" <out.png> "__js.S.status==='live'" 60 scripts/shots/steady.mjs sumeru
export default async function ({ ev, until, shot, sleep, args: [map = 'sumeru'] }) {
  await until(`__js.S.map==='${map}'&&__js.S.status==='live'`, 100); await ev('__js.scene.ready.then(()=>1)');
  const sample = () => ev(`new Promise(r=>{const n={};let k=0;const f=()=>{const s=__js.scene.debug.stats(),a=s.triangles+' 面 '+s.calls+' 次';n[a]=(n[a]||0)+1;if(++k>=180)r(JSON.stringify(n));else requestAnimationFrame(f)};requestAnimationFrame(f)})`);
  console.log('刚到', await sample()); await sleep(6000); console.log('站定', await sample()); await shot(map);
}
