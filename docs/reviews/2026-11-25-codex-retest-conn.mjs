// Retest #46/#47 using actual createConn and the app's unchanged onBye dispatcher.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { pathToFileURL } from 'node:url';
const root = process.env.TEMPLE_RETEST_DIR;
if (!root) throw new Error('Set TEMPLE_RETEST_DIR to checkout 5962745 or its integration descendant.');
const { createConn } = await import(pathToFileURL(path.join(root, 'public/conn.js')));
const source = fs.readFileSync(path.join(root, 'public/app.js'), 'utf8');
const bye = source.slice(source.indexOf('function onBye(reason)'), source.indexOf("document.addEventListener('visibilitychange'"));
assert.ok(bye.includes('conn.retry(30000)') && bye.includes('conn.retry(60000)'));
function setup() {
  let now=0, seq=0, status='idle';
  const timers=new Map(), sockets=[], banners=[];
  const math=Object.create(Math); math.random=()=>0.5;
  const context=vm.createContext({Math:math, location:{reload(){}}, setStatus:s=>{status=s;}, banner:k=>banners.push(k)});
  vm.runInContext(bye,context);
  const conn=createConn({
    open:()=>{const s={readyState:1,sent:[],closed:0,send(x){this.sent.push(x);},close(){this.closed++;}};sockets.push(s);return s;},
    onOpen:s=>s.send('hello'), onMessage:m=>{if(m.t==='snapshot'){status='live';conn.live();}},
    onBye:r=>context.onBye(r), ui:{connecting(){},offline(){status='offline';banners.push('offline');}},
    isLive:()=>status==='live',isStopped:()=>status==='stopped',random:()=>0.5,
    timers:{set:(f,ms)=>{const id=++seq;timers.set(id,{f,at:now+ms});return id;},clear:id=>timers.delete(id)},
  });
  context.conn=conn;
  function advance(ms){const end=now+ms;for(;;){const next=[...timers].filter(([,t])=>t.at<=end).sort((a,b)=>a[1].at-b[1].at)[0];if(!next)break;timers.delete(next[0]);now=next[1].at;next[1].f();}now=end;}
  return {conn,sockets,banners,advance,status:()=>status,msg:(s,m)=>s.onmessage({data:JSON.stringify(m)})};
}
{
  const h=setup();h.conn.connect();const a=h.sockets[0];a.onopen();h.msg(a,{t:'snapshot'});
  h.msg(a,{t:'bye',reason:'restart'});h.advance(2300);const b=h.sockets[1];assert.ok(b);
  const sent=a.sent.length;a.onopen();h.msg(a,{t:'bye',reason:'replaced'});assert.equal(a.sent.length,sent);assert.notEqual(h.status(),'stopped');
  a.onclose();h.advance(15000);assert.equal(b.closed,1);
  b.onclose();h.advance(1999);assert.equal(h.sockets.length,2);h.advance(1);assert.equal(h.sockets.length,3);
  console.log('PASS #46: old close/open/message cannot corrupt replacement; its 15s deadline and subsequent retry remain active.');
}
for(const [reason,wait] of [['full',30000],['busy',60000]]){
  const h=setup();h.conn.connect();const a=h.sockets[0];a.onopen();h.msg(a,{t:'bye',reason});a.onclose();
  assert.equal(h.banners.at(-1),reason);h.advance(wait-1);assert.equal(h.sockets.length,1);h.advance(1);assert.equal(h.sockets.length,2);
  console.log('PASS #47: '+reason+' preserves '+wait+'ms wait and reason banner after close.');
}
{
  const h=setup();h.conn.connect();const a=h.sockets[0];h.msg(a,{t:'bye',reason:'version'});a.onclose();h.advance(120000);assert.equal(h.sockets.length,1);
  console.log('PASS: version rejection remains stopped.');
}
