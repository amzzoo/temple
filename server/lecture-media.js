// 固定节目清单与素材白名单。音视频流式发送，避免把大文件读进世界进程内存。
import fs from 'node:fs';
import path from 'node:path';
import { pipeline } from 'node:stream';
import { normalizeProgram, chantStatus } from '../shared/lectures.js';

const MIME = { mp3:'audio/mpeg', m4a:'audio/mp4', ogg:'audio/ogg', opus:'audio/ogg', wav:'audio/wav', mp4:'video/mp4', webm:'video/webm' };
export function byteRange(value, size) {
  if (!value) return { status:200, start:0, end:size-1 };
  const m=/^bytes=(\d*)-(\d*)$/.exec(value);
  if (!m || (!m[1]&&!m[2]) || !size) return null;
  let start, end;
  if (!m[1]) { const n=Number(m[2]); if(!Number.isSafeInteger(n)||n<=0)return null;start=Math.max(0,size-n);end=size-1; }
  else {start=Number(m[1]);end=m[2]?Number(m[2]):size-1;}
  if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start<0||start>=size||end<start)return null;
  return { status:206, start, end:Math.min(end,size-1) };
}

export function createLectureMedia({ programFile, mediaDir, security = {} }) {
  const program=normalizeProgram(JSON.parse(fs.readFileSync(programFile,'utf8'))), files=new Map();
  if(program.episodes.length){
    const base=fs.realpathSync(mediaDir);
    for(const episode of program.episodes){
      if(!episode.file)throw new Error('服务器节目单必须指定本地 file');
      const file=fs.realpathSync(path.resolve(base,episode.file));
      if(!file.startsWith(base+path.sep))throw new Error('讲经素材超出素材目录');
      const stat=fs.statSync(file);if(!stat.isFile())throw new Error('讲经素材不是文件');
      files.set(episode.src,{file,size:stat.size,type:MIME[episode.src.split('.').pop()],etag:`"${stat.size}-${stat.mtimeMs}"`});
    }
  }
  const publicProgram={...program,episodes:program.episodes.map(({file,...e})=>e)};
  const json=Buffer.from(JSON.stringify(publicProgram));
  serve.chants=chantStatus(program); // 后台：露天说法场的佛号、咒语实际有没有素材（#76）
  return serve;
  function serve(req,res,pathname){
    if(pathname==='/lectures.json'){
      res.writeHead(200,{...security,'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','Content-Length':json.length});
      res.end(req.method==='HEAD'?undefined:json);return true;
    }
    const f=files.get(pathname);if(!f)return false;
    const headers={...security,'Content-Type':f.type,'Accept-Ranges':'bytes','Cache-Control':'no-cache',ETag:f.etag};
    if(!req.headers.range && req.headers['if-none-match']===f.etag){res.writeHead(304,headers);res.end();return true;}
    const requested = req.headers['if-range'] && req.headers['if-range'] !== f.etag ? undefined : req.headers.range;
    const range=byteRange(requested,f.size);
    if(!range){res.writeHead(416,{...headers,'Content-Range':`bytes */${f.size}`});res.end();return true;}
    if(range.status===206)headers['Content-Range']=`bytes ${range.start}-${range.end}/${f.size}`;
    res.writeHead(range.status,{...headers,'Content-Length':Math.max(0,range.end-range.start+1)});
    if(req.method==='HEAD'||!f.size){res.end();return true;}
    pipeline(fs.createReadStream(f.file,{start:range.start,end:range.end}),res,err=>{if(err&&!res.destroyed)res.destroy(err);});
    return true;
  }
}
