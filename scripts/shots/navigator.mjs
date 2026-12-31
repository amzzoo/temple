// 导航面板（#788）：电脑、手机竖屏各拍一张面板；点出口 → 自己走过去 → 进下一处；再直接去一处
//   node scripts/shot.mjs <repo> "enter&debug&lang=zh&hour=10&go=bamboo" <out.png> "__js.S.status==='live'" 40 scripts/shots/navigator.mjs [panel：只拍面板]
export default async function ({ ev, send, until, shot, sleep, args }) {
  const at = () => ev(`(()=>{const p=__js.S.people.get(__js.S.me);return JSON.stringify({map:__js.S.map,st:__js.S.status,tag:__js.walker.tag(),dx:p?.dx,dz:p?.dz})})()`);
  const open = () => ev(`document.querySelector('#btnNav').click()`), size = (width, height, mobile) => send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: mobile ? 2 : 1, mobile });
  const pick = (name) => ev(`[...document.querySelectorAll('#navPanel button')].find(b=>b.firstChild.textContent==='${name}').click()`);
  const key = async (code, k = code) => { for (const type of ['keyDown', 'keyUp']) await send('Input.dispatchKeyEvent', { type, code, key: k }); };
  await ev('Promise.resolve(__js.scene.ready).then(()=>1)'); await size(1280, 720, false); await sleep(5000);
  await open(); await sleep(400); await shot('desktop');
  console.log('打开后焦点', await ev('document.activeElement.textContent')); await key('Escape'); console.log('Esc 后', await ev(`document.querySelector('#navPanel').hidden+' '+document.activeElement.id`));
  await size(390, 844, true); await sleep(1500); await open(); await sleep(400); await shot('phone');
  console.log('手机', await ev(`(()=>{const p=document.querySelector('#navPanel'),r=e=>{const b=e.getBoundingClientRect();return [b.left,b.top,b.right,b.bottom].map(Math.round)};return JSON.stringify({panel:r(p),scroll:p.scrollHeight,min:Math.min(...[...p.querySelectorAll('button')].map(b=>b.offsetHeight)),brand:r(document.querySelector('.brand .name')),right:r(document.querySelector('.right')),wide:document.documentElement.scrollWidth})})()`));
  await ev(`document.querySelector('#navPanel').scrollTop=9999`); await sleep(300); await shot('phone-end');
  await ev(`document.querySelector('#langMenu [data-l=en]').click()`); await open(); await sleep(400); await shot('phone-en'); console.log('英文', await ev(`JSON.stringify([document.querySelector('.brand .name').getBoundingClientRect().right,document.querySelector('.right').getBoundingClientRect().left])`));
  if (args.includes('panel')) { await size(360, 740, true); await sleep(600); await shot('phone-360'); return; }
  await ev(`document.querySelector('#langMenu [data-l=zh]').click()`); await size(1280, 720, false); await sleep(800);
  await open(); await pick('灵鹫山'); await sleep(1500); console.log('走', await at()); await shot('walk1');
  await key('Escape'); await sleep(400); console.log('Esc 停下', await at()); // 走的途中停得下来
  await open(); await pick('灵鹫山'); await sleep(9000); await shot('walk2'); await until(`__js.S.map==='gijjhakuta'&&__js.S.status==='live'`, 60);
  await ev('Promise.resolve(__js.scene.ready).then(()=>1)'); await sleep(2500); console.log('到了', await at()); await shot('walk3');
  const same = await ev('window.__same=1'); await ev(`__js.send({t:'state',sitting:true})`); await sleep(600); // 坐着直接去：先起身
  await open(); await ev(`[...document.querySelectorAll('#navPanel .navGrid button')].find(b=>b.firstChild.textContent==='龙宫').click()`);
  await until(`__js.S.map==='naga'&&__js.S.status==='live'`, 40); await ev('Promise.resolve(__js.scene.ready).then(()=>1)'); await sleep(3000);
  console.log('直接去', await at(), '同一页', same === await ev('window.__same')); await shot('jump');
}
