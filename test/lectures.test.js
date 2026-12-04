import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeProgram, playingAt, captionAt, DAY_MS, lectureGain, lecturePlaces } from '../shared/lectures.js';
import { buildWorld } from '../shared/world.js';
import { validate, effective, browserCfg, SETTINGS } from '../shared/settings.js';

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
 assert.equal(lectureGain({x:5,z:0},places),0.75,'露天（没有门）：出了范围照离边的距离渐弱');assert.equal(lectureGain({x:20,z:0},places),0,'远处真正 0（#76 2026-12-01 09:39）');
 assert.equal(lectureGain(null,places),0);
 assert.equal(lectureGain({x:5,z:0},[{x:0,z:0}]),1);
 assert.equal(lectureGain({x:30,z:0},[{x:0,z:0}]),0,'旧地点：再远也是真正 0');
});

test('#76 地点：每间讲堂 + 露天说法场，主堂是编号最小的讲堂，说法场另放佛号、咒语（#76 2026-12-04）；说法场在讲座上、面向听众、不放幕布，听讲范围是说法场',()=>{
 for(const courts of [0,1,4,7]){
  const world=buildWorld({courts}),places=lecturePlaces(world);
  assert.deepEqual(places.filter(p=>p.main).map(p=>p.id),courts?['lecture1']:[]);assert.equal(places.at(-1).id,'dais');
  const d=places.at(-1),b=world.blocks.dais,a=world.zones.assembly;
  assert.equal(d.screen,false);assert.equal(d.builtInPlatform,true);assert.equal(d.yaw,0,'面向南边（+z）的说法场');
  assert.ok(d.x>=Math.min(...b.map(v=>v[0]))&&d.x<=Math.max(...b.map(v=>v[0]))&&d.z>=Math.min(...b.map(v=>v[1]))&&d.z<=Math.max(...b.map(v=>v[1])),'在讲座上');
  assert.ok(a.z0>d.z,'听众在讲座南边');
  assert.equal(lectureGain({x:(a.x0+a.x1)/2,z:(a.z0+a.z1)/2},places),1,'站在说法场中间听得清楚');
  assert.equal(lectureGain({x:a.x0,z:a.z1-0.5},places),1,'说法场边上也听得清楚');
  assert.ok(lectureGain(world.spawn,places)>0,'山门就在露天说法场旁边：听得到');assert.equal(lectureGain({x:0,z:-70},places),0,'大殿佛座前：听不到讲经');
 }
});

test('新地图录播锚点落在讲坛并朝向讲堂门；院落数变化不保留旧舞台',()=>{
 const world=buildWorld(),places=lecturePlaces(world).filter(p=>p.id!=='dais');assert.deepEqual(places.map(p=>p.id),['lecture1','lecture2','lecture3','lecture4'],'每间讲堂各一个听区（#76 P2）');
 assert.deepEqual(lecturePlaces(world).filter(p=>p.main).map(p=>p.id),['lecture1'],'主堂：编号最小的讲堂（露天说法场 #76 2026-12-04 起另放佛号）');
 for(const p of places){const seat=world.blocks[p.id+'Seat'],door=world.regions[p.id].door;
  assert.ok(p.x>=Math.min(...seat.map(v=>v[0]))&&p.x<=Math.max(...seat.map(v=>v[0])));
  assert.equal(p.z,door.z);assert.equal(Math.sin(p.yaw),door.nx);assert.ok(Math.abs(Math.cos(p.yaw)-door.nz)<1e-10);
  assert.equal(lectureGain({x:(p.x+door.x)/2,z:p.z},[p]),1);
 }
 assert.deepEqual(lecturePlaces(buildWorld({courts:0})).map(p=>p.id),['dais'],'没有院落：只剩露天说法场');
 const explicit={regions:{a:{lecture:{x:1,z:2,y:3,yaw:0.5}}}};assert.equal(lecturePlaces(explicit)[0].y,3);
});

test('#76 自然空间听感：讲堂里 1、门外渐弱到 0、背面墙外 0（隔墙不漏音）',async()=>{
 const {LECTURE_DOOR_M}=await import('../shared/lectures.js');
 const world=buildWorld(),places=lecturePlaces(world),l=places.find(p=>p.id==='lecture1'),door=l.door;
 assert.ok(door,'讲堂带门的位置');
 const g=(x,z)=>lectureGain({x,z},places),at=(m)=>g(door.x+door.nx*m,door.z+door.nz*m);
 assert.equal(g(l.x,l.z),1);
 assert.ok(at(2.5)>0.3&&at(2.5)<0.7,`门外 2.5 米一半左右（${at(2.5)}）`);
 assert.equal(at(LECTURE_DOOR_M+0.5),0,'门外再远：0');
 const xs=l.poly.map(p=>p[0]),zs=l.poly.map(p=>p[1]);
 assert.equal(g(door.nx>0?Math.min(...xs)-1:Math.max(...xs)+1,(Math.min(...zs)+Math.max(...zs))/2),0,'讲堂背面墙外 1 米');
});

test('#76 外部收听：只收 https、最多 20 条、标题必填；没有 links 时节目单照旧', () => {
 const base = { version: 1, firstDay: '2026-11-30', episodes: [] };
 assert.equal(normalizeProgram(base).links, undefined);
 const p = normalizeProgram({ ...base, links: [{ title: ' 修行要诀 ', speaker: '元音老人', url: 'https://www.ffxzxy.com/video', source: '印心之家' }] });
 assert.deepEqual(p.links, [{ title: '修行要诀', url: 'https://www.ffxzxy.com/video', host: 'www.ffxzxy.com', speaker: '元音老人', source: '印心之家' }]);
 for (const bad of [{ title: 'x', url: 'http://a.example/' }, { title: 'x', url: 'javascript:alert(1)' }, { title: '', url: 'https://a.example/' }, { title: 'x', url: 'https://a.example/"><script>' }, 'x'])
   assert.throws(() => normalizeProgram({ ...base, links: [bad] }), /外部链接/);
 assert.throws(() => normalizeProgram({ ...base, links: 'x' }), /外部链接/);
 const many = Array.from({ length: 30 }, (_, i) => ({ title: 't' + i, url: 'https://a.example/' + i }));
 assert.equal(normalizeProgram({ ...base, links: many }).links.length, 20);
});

test('#76 P2 分堂：节目照 hall 分到各堂；不带 hall 的在主堂；门牌照实标"筹备中"',async()=>{
 const {programFor,hallSign}=await import('../shared/lectures.js');
 const ep=(id,extra={})=>({id,kind:'audio',title:id,speaker:'讲者'+id,duration:60,file:id+'.mp3',...extra});
 const program=normalizeProgram({version:1,firstDay:'2026-01-01',episodes:[ep('a'),ep('b',{hall:'lecture2'}),ep('c',{hall:'lecture2'})],
  links:[{title:'外链',url:'https://example.org/x',hall:'lecture3'}],halls:{lecture2:{name:' 英语堂 ',lang:'English'},lecture4:{name:'米拉日巴堂',speaker:'米拉日巴尊者道歌'}}});
 assert.equal(program.episodes[1].hall,'lecture2');assert.equal(program.episodes[0].hall,undefined);
 assert.deepEqual(program.halls.lecture2,{name:'英语堂',speaker:'',lang:'English'});
 const world=buildWorld(),P=Object.fromEntries(lecturePlaces(world).map(p=>[p.id,p]));
 assert.deepEqual(programFor(program,P.lecture1).episodes.map(e=>e.id),['a']);
 assert.deepEqual(programFor(program,P.dais).episodes.map(e=>e.id),[],'露天说法场不再和主堂共用节目（#76 2026-12-04）');
 assert.deepEqual(programFor(program,P.lecture2).episodes.map(e=>e.id),['b','c']);
 assert.equal(programFor(program,P.lecture3).episodes.length,0);assert.equal(programFor(program,P.lecture3).links.length,1);
 assert.equal(playingAt(Date.parse('2026-01-02T12:00:30Z'),programFor(program,P.lecture2)).episode.id,'c','各堂自己排播');
 assert.deepEqual(hallSign(program,P.lecture2),{id:'lecture2',name:'英语堂',speaker:'讲者b',lang:'English',ready:true});
 assert.equal(hallSign(program,P.lecture3).ready,true,'只有外部链接也算有内容');
 assert.deepEqual(hallSign(program,P.lecture4),{id:'lecture4',name:'米拉日巴堂',speaker:'米拉日巴尊者道歌',lang:'',ready:false},'有门牌、没节目：筹备中');
 assert.equal(hallSign(normalizeProgram({version:1,episodes:[]}),P.lecture1).ready,false);
 assert.throws(()=>normalizeProgram({version:1,episodes:[ep('x',{hall:'../a'})]}),/讲堂编号/);
 assert.throws(()=>normalizeProgram({version:1,episodes:[],halls:{lecture1:{name:''}}}),/堂名/);
 assert.throws(()=>normalizeProgram({version:1,episodes:[],halls:[]}),/门牌/);
});

test('#76 露天说法场放佛号、咒语：后台 lecture.dais 选，整天照服务器时钟循环，主堂和其他讲堂不变', async () => {
 const {programFor,hallSign,chantStatus,DAIS_CHANTS}=await import('../shared/lectures.js');
 const ep=(id,extra={})=>({id,kind:'audio',title:id,speaker:'',duration:60,file:id+'.mp3',...extra});
 const program=normalizeProgram({version:1,firstDay:'2026-01-01',episodes:[ep('talk'),ep('b',{hall:'lecture2'}),ep('ami1',{hall:'dais',chant:'amitabha',duration:100}),ep('ami2',{hall:'dais',chant:'amitabha',duration:50})]});
 const P=Object.fromEntries(lecturePlaces(buildWorld()).map(p=>[p.id,p]));
 assert.equal(P.dais.main,false);assert.equal(P.dais.chant,true);assert.equal(P.lecture1.main,true);
 assert.deepEqual(programFor(program,P.lecture1).episodes.map(e=>e.id),['talk'],'主堂照旧，不放佛号');
 assert.deepEqual(programFor(program,P.lecture2).episodes.map(e=>e.id),['b']);
 assert.deepEqual(programFor(program,P.dais).episodes.map(e=>e.id),['ami1','ami2'],'没给设定照默认 1 = 阿弥陀佛');
 assert.deepEqual(programFor(program,P.dais,{'lecture.dais':0}).episodes,[],'0 关闭');
 assert.deepEqual(programFor(program,P.dais,{'lecture.dais':2}).episodes,[],'楞严咒没有素材：不拿别的顶替');
 assert.equal(hallSign(program,P.dais,{'lecture.dais':2}).ready,false,'没有素材：筹备中');
 assert.equal(hallSign(program,P.dais,{'lecture.dais':1}).ready,true);
 // 整天循环：不看 hourUtc、mode；从 firstDay 00:00 UTC 一段接一段，一轮 150 秒
 const t0=Date.parse('2026-01-01T00:00:00Z'), d=programFor(program,P.dais,{'lecture.dais':1});
 const at=(sec,cfg={})=>playingAt(t0+sec*1000,d,cfg);
 assert.equal(at(-1).state,'waiting');
 assert.equal(at(10).episode.id,'ami1');assert.equal(at(10).position,10);
 assert.equal(at(120).episode.id,'ami2');assert.equal(at(120).position,20);assert.equal(at(120).nextAt,t0+150000);
 assert.equal(at(160).episode.id,'ami1');assert.equal(at(160).cycle,1);assert.ok(Math.abs(at(160).position-10)<1e-9);
 const late=at(86400*3+7,{'lecture.hourUtc':23,'lecture.mode':0});assert.equal(late.state,'playing','每天开播时间、排播方式不管佛号');
 assert.equal(late.episode.id,'ami1');assert.ok(Math.abs(late.position-((86400*3+7)%150))<1e-6);
 assert.equal(at(10,{'lecture.enabled':0}).state,'disabled','讲经总开关照样关得掉');
 // 素材检查：chant 只能是那两种、只能在 dais
 assert.throws(()=>normalizeProgram({version:1,episodes:[ep('x',{chant:'amitabha'})]}),/佛号/);
 assert.throws(()=>normalizeProgram({version:1,episodes:[ep('x',{hall:'dais',chant:'om'})]}),/佛号/);
 assert.deepEqual(DAIS_CHANTS,['','amitabha','shurangama']);
 const st=chantStatus(program);assert.equal(st.amitabha.count,2);assert.equal(st.amitabha.seconds,150);assert.equal(st.shurangama.count,0);
 // 后台设定：马上生效、浏览器也拿到、范围 0–2
 const row=SETTINGS.find(r=>r.key==='lecture.dais');assert.ok(row.live&&row.browser);assert.equal(row.def,1);
 assert.equal(validate({'lecture.dais':2}).ok,true);assert.equal(validate({'lecture.dais':3}).ok,false);
 assert.equal(browserCfg(effective({'lecture.dais':2}).values)['lecture.dais'],2);
});
