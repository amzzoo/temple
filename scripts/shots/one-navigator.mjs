// 导航合成一个入口（#788）：山水寺院、龙宫，电脑和手机各一张；景点走过去、直接去、旧版经中境都点一次
//   node scripts/shot.mjs <repo> "enter&debug&lang=zh&hour=10&go=mountain" <out.png> "__js.S.status==='live'" 40 scripts/shots/one-navigator.mjs
export default async function ({ ev, send, until, shot, sleep }) {
  const size = (width, height, mobile) => send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: mobile ? 2 : 1, mobile });
  const open = () => ev(`document.querySelector('#btnNav').click()`), ready = () => ev('Promise.resolve(__js.scene.ready).then(()=>1)');
  const press = (s) => ev(`[...document.querySelectorAll('#navPanel button')].find(b=>(b.getAttribute('aria-label')||b.textContent).startsWith('${s}')).click()`);
  const at = () => ev(`(()=>{const p=__js.S.people.get(__js.S.me);return [__js.S.map,__js.walker.tag(),p.dx,p.dz,document.querySelector('#toastTxt').textContent].join(' ')})()`);
  const hint = () => ev(`(()=>{const r=e=>{const b=document.querySelector(e).getBoundingClientRect();return [b.left,b.top,b.right,b.bottom].map(Math.round).join()};return !document.querySelector('#navHint').hidden+' '+r('#navHint')+' 寺名 '+r('.brand .name')})()`);
  await ready(); await sleep(6000);
  await size(390, 844, true); await sleep(1000); console.log('手机提示', await hint()); await shot('phone-hint');
  await size(1280, 720, false); await sleep(800); console.log('电脑提示', await hint()); await shot('desktop-hint');
  await open(); await ev(`document.querySelectorAll('#navPanel details')[4].open=true`); await sleep(400); await shot('mountain-desktop'); console.log('点过以后', await hint());
  await press('走过去 · 桑奇大塔'); await sleep(1500); console.log('走', await at());
  await open(); await press('直接去 · 桑奇大塔'); await sleep(3000); console.log('直接去', await at()); await shot('stupa');
  await size(390, 844, true); await sleep(800); await open(); await sleep(400); await shot('mountain-phone');
  await ev(`document.querySelector('#navPanel').scrollTop=99999`); await sleep(300); await shot('mountain-phone-end');
  await press('见宝塔'); await sleep(4000); console.log('经中境', await ev(`!document.querySelector('#sutra').hidden+' '+document.querySelector('#realm').value`)); await shot('sutra');
  await ev(`document.querySelector('#return').click()`); await sleep(1000); console.log('回来后焦点', await ev('document.activeElement.id'));
  await open(); await ev(`[...document.querySelectorAll('#navPanel .navGrid button')].find(b=>b.firstChild.textContent==='龙宫').click()`);
  await until(`__js.S.map==='naga'&&__js.S.status==='live'`, 40); await ready(); await sleep(6000);
  await open(); await sleep(400); await shot('naga-phone'); await size(1280, 720, false); await sleep(1500); await shot('naga-desktop');
}
