    const {cookies}=await call('Storage.getCookies',{browserContextId:context});
    if(!cookies.some(c=>c.name==='isolated'&&c.value===targetId))throw Error('isolation probe failed');
    console.log('ISOLATED',Date.now());
    ws.close();
  } finally {
    if(context)await call('Target.disposeBrowserContext',{browserContextId:context}).catch(()=>{});
    browser?.close();
    await app.stop();
    fs.rmSync(dir,{recursive:true,force:true});
  }
}
