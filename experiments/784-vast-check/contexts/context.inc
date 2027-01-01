  const profile = process.env.PROFILE;
  let browser, context, seq=0;
  const call=(method,params={})=>new Promise((resolve,reject)=>{
    const id=++seq;
    const on=data=>{
      const m=JSON.parse(data);
      if(m.id!==id)return;
      browser.off('message',on);
      if(m.error) reject(Error(m.error.message)); else resolve(m.result);
    };
    browser.on('message',on);browser.send(JSON.stringify({id,method,params}));
  });
  try {
    const file=path.join(profile,'DevToolsActivePort');
    for(let i=0;i<300&&!fs.existsSync(file);i++)await sleep(100);
    const [port,endpoint]=fs.readFileSync(file,'utf8').trim().split('\n');
    browser=new WebSocket('ws://127.0.0.1:'+port+endpoint);
    await new Promise((ok,fail)=>{browser.once('open',ok);browser.once('error',fail)});
    context=(await call('Target.createBrowserContext',{disposeOnDetach:true})).browserContextId;
    const {targetId}=await call('Target.createTarget',{url:'about:blank',browserContextId:context});
    const cookie={name:'isolated',value:targetId,url:'http://127.0.0.1/'};
    await call('Storage.setCookies',{cookies:[cookie],browserContextId:context});
    console.log('OPEN',Date.now(),context);
    const t={webSocketDebuggerUrl:'ws://127.0.0.1:'+port+'/devtools/page/'+targetId};
