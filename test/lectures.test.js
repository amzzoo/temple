import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeProgram, playingAt, captionAt, DAY_MS, lectureGain, lecturePlaces } from '../shared/lectures.js';
import { buildWorld } from '../shared/world.js';
import { validate, effective, browserCfg } from '../shared/settings.js';

const raw=()=>({version:1,firstDay:'2026-11-26',episodes:[{id:'a',title:'甲',kind:'audio',file:'001.wav',duration:120,cues:[{start:0,end:10,text:'甲一'},{start:10,end:20,text:'甲二'}]},{id:'b',title:'乙',kind:'video',file:'b.webm',duration:180}]});
const start=Date.UTC(2026,10,26,12);
test('排播按 UTC 公共时间：开播前等待，迟到接当前秒数，播完休息，次日换集',()=>{
 const p=normalizeProgram(raw());
 assert.equal(playingAt(start-1,p).state,'waiting');
 const first=playingAt(start+65000,p);assert.equal(first.episode.id,'a');assert.equal(first.position,65);
 assert.equal(playingAt(start+120000,p).state,'waiting');
 assert.equal(playingAt(start+DAY_MS,p).episode.id,'b');
 assert.equal(playingAt(start+2*DAY_MS,p).episode.id,'a');
});
test('当天循环、跨午夜和关闭均有确定结果，不依赖浏览器时区',()=>{
 const p=normalizeProgram(raw());
 assert.equal(playingAt(start+125000,p,{'lecture.mode':1}).position,5);
 assert.equal(playingAt(start+125000,p,{'lecture.mode':1}).cycle,1);
 assert.equal(playingAt(start+DAY_MS,p,{'lecture.mode':1}).episode.id,'b');
 const late=Date.UTC(2026,10,26,23);p.episodes[0].duration=7200;
 const f=playingAt(late+3600000,p,{'lecture.hourUtc':23});assert.equal(f.episode.id,'a');assert.equal(f.position,3600);
 assert.equal(playingAt(start,p,{'lecture.enabled':0}).state,'disabled');
 assert.equal(playingAt(NaN,p).state,'invalid');
 assert.equal(playingAt(start,p,{'lecture.hourUtc':24}).state,'invalid');
 assert.equal(playingAt(start,{episodes:[]}).state,'empty');
});
test('节目和字幕白名单拒绝重复 ID、目录穿越、非法格式、日期和字幕；公开清单可往返',()=>{
 const p=normalizeProgram(raw());assert.equal(p.episodes[0].src,'/lecture-media/a.wav');
 const pub={...p,episodes:p.episodes.map(({file,...e})=>e)};assert.equal(normalizeProgram(pub).episodes[0].id,'a');
 for(const change of [r=>r.episodes.push({...r.episodes[0]}),r=>r.episodes[0].id=undefined,r=>r.episodes[0].file='../a.wav',r=>r.episodes[0].file='/etc/a.wav',r=>r.episodes[0].file='x\\a.wav',r=>r.episodes[0].kind='__proto__',r=>r.episodes[0].duration=Infinity,r=>r.firstDay='2026-02-30',r=>r.episodes[0].cues='bad',r=>r.episodes[0].cues[1].start=5]){const r=raw();change(r);assert.throws(()=>normalizeProgram(r));}
 assert.equal(captionAt(p.episodes[0],0),'甲一');assert.equal(captionAt(p.episodes[0],10),'甲二');assert.equal(captionAt(p.episodes[0],20),'');
});
test('后台排播只限制时钟和枚举的合法值，快照携带配置；容量仍不设人为上限',()=>{
 assert.equal(validate({'lecture.hourUtc':23,'lecture.minuteUtc':59,'lecture.mode':1}).ok,true);
 for(const values of [{'lecture.hourUtc':24},{'lecture.minuteUtc':60},{'lecture.mode':2},{'lecture.enabled':2}])assert.equal(validate(values).ok,false);
 assert.equal(validate({seats:100000}).ok,true);
 const cfg=browserCfg(effective({'lecture.hourUtc':6,'lecture.mode':1}).values);assert.equal(cfg['lecture.hourUtc'],6);assert.equal(cfg['lecture.mode'],1);
});

test('讲堂内外音量只读取区域多边形；旧地图按距离衰减，空位置不出声',()=>{
 const places=[{x:0,z:0,poly:[[-3,-3],[3,-3],[3,3],[-3,3]]}];
 assert.equal(lectureGain({x:0,z:0},places),1);
 assert.equal(lectureGain({x:5,z:0},places),0.08);
 assert.equal(lectureGain(null,places),0);
 assert.equal(lectureGain({x:5,z:0},[{x:0,z:0}]),1);
 assert.equal(lectureGain({x:30,z:0},[{x:0,z:0}]),0.08);
});

test('新地图录播锚点落在讲坛并朝向讲堂门；院落数变化不保留旧舞台',()=>{
 const world=buildWorld(),places=lecturePlaces(world);assert.equal(places.length,world.courts);
 for(const p of places){const seat=world.blocks[p.id+'Seat'],door=world.regions[p.id].door;
  assert.ok(p.x>=Math.min(...seat.map(v=>v[0]))&&p.x<=Math.max(...seat.map(v=>v[0])));
  assert.equal(p.z,door.z);assert.equal(Math.sin(p.yaw),door.nx);assert.ok(Math.abs(Math.cos(p.yaw)-door.nz)<1e-10);
  assert.equal(lectureGain({x:(p.x+door.x)/2,z:p.z},[p]),1);
 }
 assert.equal(lecturePlaces(buildWorld({courts:0})).length,0);
 const explicit={regions:{a:{lecture:{x:1,z:2,y:3,yaw:0.5}}}};assert.equal(lecturePlaces(explicit)[0].y,3);
});
