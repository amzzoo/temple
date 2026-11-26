import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { createLectureMedia, byteRange } from '../server/lecture-media.js';

test('音视频 Range 处理前缀、后缀、末端与非法／多段请求',()=>{
 assert.deepEqual(byteRange('bytes=2-4',10),{status:206,start:2,end:4});
 assert.deepEqual(byteRange('bytes=-4',10),{status:206,start:6,end:9});
 assert.deepEqual(byteRange('bytes=8-',10),{status:206,start:8,end:9});
 assert.deepEqual(byteRange('bytes=8-100',10),{status:206,start:8,end:9});
 for(const value of ['bytes=10-','bytes=4-2','bytes=-0','bytes=0-1,4-5','bytes=9999999999999999999999-'])assert.equal(byteRange(value,10),null);
 assert.equal(byteRange('bytes=0-',0),null);
});
test('媒体仅公开节目白名单，支持流式 GET、HEAD、Range 和错误范围，不暴露本地文件路径',async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'temple-lecture-')),mediaDir=path.join(dir,'media');fs.mkdirSync(mediaDir);
 const bytes=Buffer.from('0123456789');fs.writeFileSync(path.join(mediaDir,'001.wav'),bytes);
 const file=path.join(dir,'program.json');fs.writeFileSync(file,JSON.stringify({version:1,firstDay:'2026-11-26',episodes:[{id:'test',title:'测试素材',kind:'audio',file:'001.wav',duration:2}]}));
 const serve=createLectureMedia({programFile:file,mediaDir});
 const server=http.createServer((req,res)=>{if(!serve(req,res,req.url)){res.writeHead(404);res.end();}});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const base=`http://127.0.0.1:${server.address().port}`;
 try{
  const p=await (await fetch(base+'/lectures.json')).json();assert.equal(p.episodes[0].src,'/lecture-media/test.wav');assert.equal('file' in p.episodes[0],false);
  const part=await fetch(base+'/lecture-media/test.wav',{headers:{Range:'bytes=2-4'}});assert.equal(part.status,206);assert.equal(part.headers.get('content-range'),'bytes 2-4/10');assert.equal(await part.text(),'234');
  const head=await fetch(base+'/lecture-media/test.wav',{method:'HEAD'});assert.equal(head.headers.get('content-length'),'10');assert.equal(await head.text(),'');
  const changed=await fetch(base+'/lecture-media/test.wav',{headers:{Range:'bytes=2-4','If-Range':'"old"'}});assert.equal(changed.status,200);assert.equal(await changed.text(),'0123456789');
  const invalid=await fetch(base+'/lecture-media/test.wav',{headers:{Range:'bytes=100-'}});assert.equal(invalid.status,416);
  assert.equal((await fetch(base+'/lecture-media/001.wav')).status,404);
  assert.equal((await fetch(base+'/program.json')).status,404);
  assert.deepEqual(Buffer.from(await (await fetch(base+'/lecture-media/test.wav')).arrayBuffer()),bytes);
 }finally{await new Promise(r=>server.close(r));fs.rmSync(dir,{recursive:true,force:true});}
});
test('配置中的符号链接也不能越出素材目录',(t)=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'temple-lecture-link-'));
 try{
  const media=path.join(dir,'media');fs.mkdirSync(media);fs.writeFileSync(path.join(dir,'outside.wav'),'test');
  try{fs.symlinkSync(path.join(dir,'outside.wav'),path.join(media,'link.wav'));}
  catch(error){
   if(process.platform==='win32'&&error.code==='EPERM'){t.skip('Windows 当前账户无符号链接权限');return;}
   throw error;
  }
  const programFile=path.join(dir,'program.json');fs.writeFileSync(programFile,JSON.stringify({version:1,episodes:[{id:'a',title:'测试',kind:'audio',file:'link.wav',duration:1}]}));
  assert.throws(()=>createLectureMedia({programFile,mediaDir:media}),/超出/);
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
});
