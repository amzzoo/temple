import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import './_browser-paths.js';
import { Room, walkable, findPath, clearPath } from '../shared/room.js';
import { STOPS, elevation } from '../shared/land.js';
import { setWorld, WALK_SPEED } from '../shared/rules.js';
setWorld({map:'mountain'});
const { walkingArea, guides, surface }=await import('../public/scene3d/sutra-path.js');
const { route, routines }=await import('../public/scene3d/daily.js');
const { unpack, trailHit }=await import('../public/scene3d/landscape.js');
const { titles,orders,detail,sources,sequence }=await import('../public/scene3d/sutra.js');

test('每一段山路都可双向步行，所有直达点均可由服务器校验',()=>{
  let clock=0;
  const room=new Room({now:()=>clock});
  const {id}=room.join('landscapevisitor000').person;
  for (const a of STOPS) {
    assert.ok(walkable(a.x,a.z));
    for(const b of STOPS) {
      clock+=2000;
      const ev=room.move(id,999,999,false,a.key).events.at(-1);
      assert.equal(ev.a,'move');
      assert.equal(ev.visit,a.key);
      assert.deepEqual(room.where(id),{x:a.x,z:a.z});
      const path=findPath(a,b);
      assert.ok(path,a.key+' → '+b.key);
      for(const to of path){
        const p=room.where(id);
        assert.ok(clearPath(p,to));
        const r=room.move(id,to.x,to.z);
        assert.equal(r.events.at(-1)?.a,'move',a.key+' → '+b.key);
        clock+=Math.ceil(1000*Math.hypot(p.x-to.x,p.z-to.z)/WALK_SPEED)+40;
      }
      assert.deepEqual(room.where(id),{x:b.x,z:b.z});
    }
  }
  for(const bad of ['__proto__','bogus',null,{},0]) {
    clock+=1500;
    assert.equal(room.move(id,0,14,false,bad).reply[0].reason,'blocked');
  }
});

test('石阶和坡面拾取符合实际标高',()=>{
  assert.equal(elevation(0,14),0);
  assert.equal(elevation(-24,13),4);
  assert.equal(elevation(-44,13),8);
  assert.equal(elevation(-80,3),15);
  assert.equal(elevation(88,-4),4);
  assert.equal(elevation(147,11),5);
  assert.deepEqual(trailHit({x:-14,y:8,z:13},{x:-1,y:-.4,z:0}),{x:-24,z:13});
});

test('NPC 绕行、托钵及劳作不穿过障碍，绕行时佛塔始终在右侧',()=>{
  for(const [role,x,z,yaw] of routines) {
    if (role==='teach') continue; // 讲席在树台上
    for(let i=0;i<680;i++){
      const p=route(role,x,z,yaw,i*.1);
      assert.ok(walkable(p.x,p.z),role+' '+JSON.stringify(p));
      if (role==='circle'||role==='kora') {
        const rightX=-Math.cos(p.yaw),rightZ=Math.sin(p.yaw);
        assert.ok((x-p.x)*rightX+(z-p.z)*rightZ>0);
      }
    }
  }
});

const asset=name=>readFileSync(new URL('../public/models/'+name,import.meta.url));
test('Blender 导出完整，所有经景均包含人物，两个色界次序分别可用',()=>{
  const layouts=JSON.parse(asset('sutra.json'));
  assert.equal(titles.length,32);
  assert.equal(layouts.length,titles.length);
  assert.deepEqual(orders.map(o=>new Set(o).size),[17,18]);
  assert.deepEqual(orders[0].slice(-3),[20,21,22]);
  assert.deepEqual(orders[1].slice(-3),[21,20,22]);
  assert.equal(new Set([...orders.flat()]).size,19);
  const parts=unpack(asset('../../art/sutra.bin').buffer);
  for (const [j,group] of layouts.entries()) {
    assert.ok(group.some(([name])=>['seated','king','indra','celestial','brahma','naga','maitreya','attendant','lord','prince'].includes(name)),titles[j]);
    for(const [key] of group) assert.ok(parts.has(key),key);
  }
  const land=unpack(asset('../../art/jingshan.bin').buffer);
  for (const name of ['wheels','garden','bell','burner','lampstand','wrap','stupa','ascent','pass','lake','robe','head']) assert.ok(land.has(name),name);
  for (const {geometry} of [...parts.values(),...land.values()]){
    assert.ok(geometry.index.count>0);
    assert.ok(geometry.index.array.every(i=>i<geometry.attributes.position.count));
  }
});

test('每套经景目录均可返回同一组胜境，近景、说明与原典相互对应',()=>{
  const all=new Set();
  for(const edition of [0,1]) {
    const ids=sequence(edition).flat();
    assert.equal(ids.length,30+edition);
    assert.equal(new Set(ids).size,ids.length);
    assert.deepEqual(ids.slice(-6),[28,23,29,30,24,25]);
    ids.forEach(id=>all.add(id));
  }
  assert.equal(all.size,titles.length);
  assert.equal(Object.keys(guides).length,all.size);
  function check(refs){
    assert.ok(refs.length>0);
    for (const id of refs) assert.ok(sources[id]?.[1], 'source '+id);
  }
  for(const i of all) {
    assert.ok(detail[i][0].length);
    check(detail[i].slice(1));
    assert.ok(guides[i].length>0);
    for(const [name,en,aim,eye,desc,refs] of guides[i]){
      assert.ok(name&&en&&desc);
      assert.ok([...aim,...eye].every(Number.isFinite));
      assert.notDeepEqual(aim,eye);
      check(refs);
    }
  }
});

test('经景步行起点可通行，不能越出边缘、穿越宝池或从三阶侧面坠下',()=>{
  const groups=JSON.parse(asset('sutra.json'));
  for(const [i,layout] of groups.entries()) {
    const w=walkingArea(i,layout);
    const {x,z}=w.pos;
    assert.ok(w.free(x,z),titles[i]);
    w.move(0,-1.25);
    assert.ok(w.pos.z<z-1.18,titles[i]);
    for(const [dx,dz] of [[0,-25],[22,1],[-35,0],[2,33]]){
      w.move(dx,dz);
      assert.ok(w.free(w.pos.x,w.pos.z),titles[i]);
    }
  }
  const pond=walkingArea(24,groups[24]);
  pond.move(0,-15);
  assert.ok(pond.pos.z>5.6);
  const stairs=walkingArea(28,groups[28]);
  assert.ok(stairs.ground>2);
  stairs.move(6,0);
  assert.ok(stairs.pos.x<3.71);
  stairs.move(0,-6.74);
  assert.ok(stairs.ground<.11);
  assert.ok(surface(28,1,2.92)>surface(28,1,1));
});

test('龙宫入海与行供分景、两佛并坐、宝柱左右各十六席',()=>{
  const groups=JSON.parse(asset('sutra.json'));
  const named=(i,k)=>groups[i].filter(([name])=>k===name);
  assert.equal(named(23,'server').length,1);
  assert.equal(named(23,'teacher').length,0);
  assert.equal(named(28,'teacher')[0][1],0);
  assert.equal(named(28,'disciple').filter(([,x])=>x<0).length,3);
  assert.equal(named(28,'attendant').filter(([,x])=>x>0).length,3);
  assert.equal(named(25,'seated').filter(([,,y])=>y>4).length,2);
  assert.equal(named(3,'sunlotus').length,4);
  assert.equal(named(2,'summitRails').length,1);
  assert.equal(named(30,'brahmaYouth').length,1);
  assert.equal(named(30,'guardianSeat').length,4);
  for(const [,x,,z,,angle] of named(30,'guardianSeat')) {
    assert.ok(Math.abs(x*Math.cos(angle)-z*Math.sin(angle))<.005);
    assert.ok(x*Math.sin(angle)+z*Math.cos(angle)<0);
  }
  assert.equal(named(29,'guardianSeat').length,0);
  for(const i of [29,30]){
    for (const side of [-1,1]) assert.equal(named(i,'cushion').filter(([,x])=>x*side>0).length,16);
    assert.equal(named(i,'gemPillar').filter(([,x,,z])=>x===0&&z===0).length,1);
  }
});

test('经景近景的中心视线前段不被屋檐、门楼或树木挡住', async()=>{
  const T=await import('../public/vendor/three.module.min.js');
  const groups=JSON.parse(asset('sutra.json'));
  const kit=unpack(asset('../../art/sutra.bin').buffer);
  const mat=new T.MeshBasicMaterial({side:T.DoubleSide});
  for(const [index,layout] of groups.entries()){
    const objects=layout.map(([key,x,y,z,k,yaw])=>{
      const mesh=new T.Mesh(kit.get(key).geometry,mat);
      mesh.name=key;
      mesh.position.set(x,y,z);
      mesh.rotation.y=yaw;
      mesh.scale.setScalar(k);
      mesh.updateMatrixWorld();
      return mesh;
    });
    for(const [label,,target,eye] of guides[index]){
      const start=new T.Vector3(...eye);
      const direction=new T.Vector3(...target).sub(start);
      const distance=direction.length();
      // The model being inspected may extend out in front of its own target.
      const ray=new T.Raycaster(start,direction.normalize(),.08,distance*.63);
      const hit=ray.intersectObjects(objects,false)[0];
      assert.equal(hit?.object.name,undefined,titles[index]+' · '+label);
    }
  }
});

test('四方八城各有殿、座和敞开的城门，主城南门经环道能进全部内院',async()=>{
  const { districts }=await import('../public/scene3d/sutra-path.js');
  const layout=JSON.parse(asset('sutra.json'))[1], cities=districts(layout);
  assert.equal(cities.length,32);
  assert.equal(layout.filter(([name])=>name==='indra').length,1);
  assert.equal(layout.filter(([name])=>/^residence\d$/.test(name)).length,32);
  assert.equal(layout.filter(([name])=>['lord','prince'].includes(name)).length,32);
  const unique=new Set(cities.map(c=>c.pos.join(',')));
  assert.equal(unique.size,32);
  for (let i=0;i<cities.length;i++){
    const city=cities[i], [x,z]=city.pos;
    const w=walkingArea(1,layout);
    function to(x,z){
      w.move(x-w.pos.x,z-w.pos.z);
      assert.ok(Math.hypot(w.pos.x-x,w.pos.z-z)<.005,city.shot[0]+' '+JSON.stringify(w.pos));
    }
    to(0,33.71);
    if (i>=8 && i<24) to(33.71,33.71);
    if (i>=16 && i<24) to(33.71,-33.71);
    if (i>=24) to(-33.71,33.71);
    to(x,z);
    const forward=[-Math.sin(city.yaw),-Math.cos(city.yaw)];
    assert.ok(x*forward[0]+z*forward[1]>33);
    to(x+4.82*forward[0],z+4.82*forward[1]);
    const start=walkingArea(1,layout,city);
    assert.ok(start.free(x,z));
    start.move(4.82*forward[0],4.82*forward[1]);
    assert.ok(Math.hypot(start.pos.x-w.pos.x,start.pos.z-w.pos.z)<.005);
    start.move(6*forward[0],6*forward[1]);
    assert.ok(Math.hypot(start.pos.x-w.pos.x,start.pos.z-w.pos.z)<1.55,'不能穿过分城宫殿');
  }
});

test('四王造像、六天景物与高低精度面部都已导出',()=>{
  const [kings,,yama,tusita,own,other]=JSON.parse(asset('sutra.json'));
  for(const k of ['king','kingEast','kingWest','kingNorth'])assert.ok(kings.some(([n])=>n===k));
  assert.equal(yama.filter(([n])=>n==='stream').length,6);
  assert.equal(tusita.filter(([n])=>n==='fountain').length,6);
  assert.ok(own.some(([n])=>n==='bloom1'));
  assert.ok(other.some(([n])=>n==='seated'));
  assert.ok(other.some(([n])=>n==='attendant'));
  for(const [file,name] of [['../../art/jingshan','head'],['../../art/sutra','indra']]){
    const parts=unpack(asset(file+'.bin').buffer);
    const g=parts.get(name).geometry;
    assert.ok(g.attributes.position.count>5000);
    assert.ok(g.attributes.normal.array.every(Number.isFinite));
    assert.ok(parts.get(name+'Far').geometry.index.count<g.index.count);
  }
});

test('那烂陀寺不能以山寺直达绕过服务器，换图后可步行原路返回',async()=>{
  const { buildMountain }=await import('../shared/land.js');
  const { buildWorld }=await import('../shared/world.js');
  const { approachPoint }=await import('../shared/room.js');
  const nalanda=buildWorld(),mountain=buildMountain();
  let now=30000;
  const room=new Room({maps:{nalanda,mountain},now:()=>now});
  const {id}=room.join('mountaintraveller0001').person;
  assert.equal(room.move(id,0,0,false,'summit').reply[0].reason,'blocked');
  assert.equal(room.go(id,'mountain').reply[0].reason,'far');
  const gate=approachPoint('toMountain',room.where(id),nalanda);
  for(const {x,z} of findPath(room.where(id),gate,nalanda)){
    assert.ok(room.move(id,x,z).events.length);
    now+=15000;
  }
  assert.equal(room.go(id,'mountain').from,'nalanda');
  assert.equal(room.snapshot(id).map,'mountain');
  now+=4000;
  assert.equal(room.go(id,'nalanda').from,'mountain');
});

test('井屋檐下可通行，祇园经行者往返走完房前通道',()=>{
  const land=unpack(asset('../../art/jingshan.bin').buffer);
  const well=land.get('wellHouse'), lane=land.get('walkingLane');
  assert.ok(well && lane);
  const points=well.geometry.attributes.position;
  for(let i=0;i<points.count;i++){
    if (well.z+points.getZ(i)>=-9) assert.ok(points.getY(i)>2.25,'探出步行区的屋檐应高于行人');
  }
  for(const name of ['shoreReeds','zenMat0','zenMat1','zenMat2'])assert.ok(land.has(name));
  const [,x,z,yaw]=routines.find(([role])=>role==='pace');
  const a=route('pace',x,z,yaw,0), b=route('pace',x,z,yaw,Math.PI/.167);
  assert.ok(Math.sin(a.yaw)>.99&&Math.sin(b.yaw)<-.99);
  for(let j=0;j<400;j++){
    const p=route('pace',x,z,yaw,j*.1);
    assert.ok(lane.geometry.boundingBox.containsPoint({x:p.x-lane.x,y:0,z:p.z-lane.z}));
  }
});

test('六天与夜摩分地分列，六城、四对石垛和两处地色可定位',()=>{
  const layouts=JSON.parse(asset('sutra.json'));
  const rows=(id,key)=>layouts[id].filter(([k])=>k===key);
  for (const edition of [0,1]){
    const [six,extra]=sequence(edition);
    assert.deepEqual(six,[0,1,2,3,4,5]);
    assert.deepEqual(extra,[31]);
  }
  assert.equal(rows(0,'citadel').length,6);
  assert.equal(rows(0,'citadel').filter(([,,,z])=>z<-15).length,3);
  assert.equal(rows(1,'goldCourt').length,1);
  const city=walkingArea(1,layouts[1]);
  for(let j=0;j<4;j++){
    const pair=rows(1,'gardenSeat'+j);
    assert.equal(pair.length,2);
    for(const [,x,,z] of pair) assert.ok(!city.free(x,z));
  }
  assert.equal(rows(31,'summitRails').length,0);
  assert.equal(rows(2,'branchBells').length,0);
  assert.equal(rows(31,'branchBells').length,8);
  assert.equal(rows(31,'cloudEarth').length,1);
  assert.equal(rows(31,'pool').length,3);
  const grove=walkingArea(31,layouts[31]);
  grove.move(0,-6.5);
  assert.ok(grove.pos.z<1.7);
  for(const [,x,,z] of layouts[31].filter(([key])=>key.startsWith('singer')))assert.ok(!grove.free(x,z));
  assert.equal(rows(4,'aroma').length,6);
  assert.equal(rows(5,'aroma').length,3);
  assert.equal(rows(5,'vajra').length,1);
});

test('入海龙后与行供、两种琉璃地和池畔鸟群各在本景',()=>{
  const groups=JSON.parse(asset('sutra.json'));
  const count=(i,n)=>groups[i].filter(([k])=>k===n).length;
  for(const [i,key,n] of [[28,'dragonQueen',2],[23,'dragonQueen',0],[23,'silkLayers',1],
    [24,'peacock',1],[24,'parrot',3],[25,'bellNet',8],[29,'indigoCourt',1],[30,'lapisCourt',1]]){
    assert.equal(count(i,key),n,key);
  }
  for(const i of [29,30]){
    assert.equal(count(i,'palm'),56);
    assert.equal(count(i,'bellNet'),8);
  }
});
