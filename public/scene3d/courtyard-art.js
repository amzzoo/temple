// 新院落（temple-front#143）：两间讲堂的立面、大殿的山墙和室内、山门、林荫树和花草、远山、花粉。
// 占地照 shared/world.js（林荫树 shadeTree… 是障碍）；这里只管画面。第一帧画出来以后一帧建一件，全部建好才一起换上。
import {PLANTED} from './vihara-yard.js'
import {foothills} from './ridges.js'
import * as T from '../vendor/three.module.min.js'

import {pollen} from './morning.js'
import {createGlowPoints} from './lamp-glow.js'
import {hall,hallLamps,outerLamps,lectureLamps,lampPools,daylight} from './interior.js'
const TAU = 2 * Math.PI
// 夜里殿里、讲堂里的灯光再加多少（temple-front#146 维护者「晚上灯光亮一些」）；白天不受影响
const HALL_NIGHT = 14, SUNWASH_NIGHT = 9
const EDGE_SOUTH = 69           // 四座院落时寺的南边界；院落更多、更少，寺外的树和远山跟着往南、往北移
const {sin,cos} = Math
function randomSequence(seed) {
  return () => (seed = seed * 16807 % 2147483647) / 2147483647
}

function shadowTexture(){
  const canvas=document.createElement('canvas');canvas.width=canvas.height=64
  const c=canvas.getContext('2d'),g=c.createRadialGradient(32,32,0,32,32,32)
  g.addColorStop(0,'#fff9');g.addColorStop(.5,'#fff6');g.addColorStop(1,'#fff0')
  c.fillStyle=g;c.fillRect(0,0,64,64)
  return new T.CanvasTexture(canvas)
}
// Folded, tapered leaves with a lit midrib. Local +Y follows the stem.
function blade(){
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute([
    0,0,0, -.5,.51,.06, 0,.54,.17, .5,.51,.06, 0,1,.39
  ],3))
  g.setIndex([0,2,1,0,3,2,1,2,4,2,3,4])
  g.setAttribute('color',new T.Float32BufferAttribute([.4,.44,.31,.84,.83,.73,1,1,1,.71,.74,.66,1.1,1.1,.89],3))
  g.computeVertexNormals()
  return g
}
function litSides(geometry){
  const vs=geometry.attributes.position
  const rgb=[]
  for(let i=0;i<vs.count;i++){
    let t=.82+.36*vs.getY(i)
    rgb.push(t,t,t)
  }
  geometry.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
  return geometry
}
// region：讲堂（院落少的时候可能没有）；grove：东边的林下精舍，连山门一起画；另一边连大殿、林荫树、寺外的树一起画。
function* court(scene,region,grove,effects,world,lights){
  const {x,z,nx}=region?.door??{x:0,z:0,nx:1}
  const env=new T.Group();scene.add(env)
  const depth=region?Math.max(...region.poly.map(([a])=>(x-a)*nx)):8,extra=depth-8
  env.position.set(x,0,z)
  env.rotation.y=nx*Math.PI/2
  const rand=randomSequence(grove?714:393)
  const pick=a=>a[Math.floor(rand()*a.length)]
  const red=()=>pick([0xaf5538,0xbb6243,0xc36b4a,0xac5039,0xbd6140,0xba5738])
  const green=()=>pick([0x566f36,0x788f3c,0x9dad48,0x43613a,0x567843])
  const sand=0xe2a768, wood=0x804226, shade=0x532b20, ochre=0xc37d47
  const aoMap=shadowTexture()
  const solid=new T.MeshLambertMaterial()
  const mat={
    leaf:new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}),
    lantern:new T.MeshBasicMaterial(),  // 灯笼、火焰自己会亮，不靠太阳照（temple-front#146）
    clay:new T.MeshLambertMaterial({vertexColors:true}),
    shadow:new T.MeshBasicMaterial({map:aoMap,transparent:true,depthWrite:false,color:0x44240e})
  }
  const geo={

    shadow:new T.PlaneGeometry().rotateX(-Math.PI/2),
    box:new T.BoxGeometry(),clay:litSides(new T.BoxGeometry()),
    rock:new T.DodecahedronGeometry(.5),bud:new T.IcosahedronGeometry(.5),
    post:new T.CylinderGeometry(.42,.5,1,9),ring:new T.CylinderGeometry(.5,.5,1,16),
    dome:new T.SphereGeometry(.5,16,7,0,TAU,0,Math.PI/2),
    cone:new T.CylinderGeometry(.035,.5,1,10),leaf:blade()
  }
  mat.ember=mat.flame=mat.lantern
  geo.lantern=geo.post;geo.ember=geo.bud;geo.flame=geo.cone
  let baseY=0,batch={},flames=[]
  const glows=[]
  const ob=new T.Object3D()
  function put(shape,c,x,y,z,w,h,d,rx=0,ry=0,rz=0){
    ob.position.set(x,y+baseY,z);ob.rotation.set(rx,ry,rz,'YXZ');ob.scale.set(w,h,d);ob.updateMatrix()
    const m=ob.matrix.clone()
    ;(batch[shape]??=[]).push([m,new T.Color(c).multiplyScalar(.9+rand()*.17)])
  }
  const box=(...a)=>put('box',...a),clay=(...a)=>put('clay',...a)
  const rod=(...a)=>put('post',...a),rock=(...a)=>put('rock',...a)
  const bud=(...a)=>put('bud',...a),leaf=(...a)=>put('leaf',...a)
  const ring=(c,x,y,z,w,h)=>put('ring',c,x,y,z,w,h,w)
  const ao=(x,z,w,d=w,y=.019)=>put('shadow',0xffffff,x,y,z,w,1,d)
  function grass(x,y,z,size,count){
    for(let i=0;i<count;i++){
      let a=i*2.4,h=(.46+rand()*.74)*size
      leaf(green(),x+.06*size*sin(a),y,z+.06*size*cos(a),.27*h,h,.46*h,.17+rand()*.95,a)
    }
  }
  function pot(x,z,r){
    ao(x,z,2.25*r)
    ring(0x8e4428,x,r*.07,z,.77*r,.14*r)
    rod(0xb15d32,x,r*.33,z,.99*r,.47*r,.99*r,Math.PI)
    rod(0xd38047,x,r*.64,z,r,.28*r,r)
    ring(0x914229,x,r*.82,z,.89*r,.095*r)
    ring(0x542c13,x,r*.879,z,.73*r,.025*r)
  }
  function plant(x,z,s){
    const y=s*.49
    {
      ao(x,z,2.1*s)
      clay(0x8b3725,x,.2*s,z,s,.40*s,s)
      clay(0xce7846,x,.42*s,z,1.14*s,.11*s,1.14*s)
      box(0x694129,x,.48*s,z,.94*s,.04*s,.94*s)
    }
    grass(x,y,z,.93*s,14)
    for(let j=0;j<5;j++){
      const a=j*2.4,u=x+.28*s*sin(a),w=z+.28*s*cos(a),h=(.59+rand()*.37)*s
      rod(0x738639,u,y+h*.5,w,.012,h,.012)
      bud(j%2?0xfabe36:0xef691c,u,y+h,w,s*.26,s*.21,s*.26)
      bud(0xffcd54,u,y+h+s*.077,w,s*.13,s*.075,s*.13)
    }
  }
  function lamp(x,z,s=1){
    ao(x,z,.76*s)
    for(const [y,w,h,c] of [[.06,.36,.12,0x834328],[.14,.29,.05,ochre],[.29,.17,.26,wood],[.435,.24,.056,sand],[.485,.33,.06,0x8c4527],[.528,.22,.034,shade]])
      ring(c,x,y*s,z,w*s,h*s)
    fire(x,.602*s,z,s)
  }
  function fire(x,y,z,s){
    put('ember',0xff8d14,x,y,z,.087*s,.174*s,.087*s)
    put('flame',0xffe068,x,y+.058*s,z,.059*s,.122*s,.059*s,.09)
    flames.push({x,y:y+.058*s+baseY,z})
  }
  function lantern(c,x,y,z,...size){put('lantern',c,x,y,z,...size);flames.push({x,y:y+baseY,z})}
  function stupa(x,z,s){
    const base=(h,w,d,c)=>ring(c,x,h*s,z,w*s,d*s)

    for(const [i,y,w] of [[0,.10,2.78],[1,.26,2.63],[2,.41,2.48],[3,.56,2.29],[4,1.05,2.24],[5,1.17,2.34],[6,1.28,2.18]])
      clay(i===4?ochre:red(),x,y*s,z,w*s,(i===0?.2:.155)*s,w*s)
    clay(0x8c402a,x,.8*s,z,2.14*s,.51*s,2.14*s)
    for(let side=0;side<4;side++){
      let a=side*Math.PI/2
      const face=(u,y,f,w,h,d,col)=>clay(col,x+(u*cos(a)+f*sin(a))*s,y*s,z+(f*cos(a)-u*sin(a))*s,w*s,h*s,d*s,0,a)
      for(let j=-3;j<=3;j++){
        face(j*.319,.81,1.088,.071,.385,.074,ochre)
        face(j*.319,.94,1.095,.12,.068,.09,sand)
        if(j!==3)face(j*.319+.159,.78,1.076,.193,.262,.045,0x672f21)
      }
    }
    base(1.405,2.04,.123,ochre);base(1.56,1.79,.22,0x974428)
    base(1.69,1.88,.075,sand);base(1.77,1.75,.096,0xaa5435)
    put('dome',0xf5cd8d,x,1.804*s,z,1.695*s,1.87*s,1.695*s)
    for(let i=0;i<24;i++){
      let a=i*TAU/24
      leaf(0xd4853c,x+.86*s*sin(a),1.8*s,z+.86*s*cos(a),s*.18,s*.24,s*.06,-.10,a)
    }
    clay(wood,x,2.76*s,z,.54*s,.18*s,.54*s)
    clay(sand,x,2.88*s,z,.65*s,.078*s,.65*s)
    base(3.33,.087,.94,wood)
    for(let i=0;i<3;i++)base(3.04+i*.227,.86-i*.18,.065,0xd59040)
    bud(0xedb757,x,3.82*s,z,.129*s,.25*s,.129*s)
  }
  function emit(parent){
    for(const [k,list] of Object.entries(batch)){
      const mesh=new T.InstancedMesh(geo[k],mat[k]||solid,list.length)
      list.forEach(([matrix,c],i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,c)})
      mesh.receiveShadow=k!=='shadow'
      mesh.castShadow=!['shadow','leaf','bud','ring','cone','rock','lantern','ember','flame'].includes(k)
      mesh.userData.canCast=mesh.castShadow
      mesh.userData.shape=k
      parent.add(mesh)
    }
    batch={}
    if(flames.length)glows.push(createGlowPoints(parent,flames))
    flames=[]
  }

  const tools={box,rod,ring,lantern,fire},pools=[]
  if(region){
  // Local +Z faces the open courtyard. Preserve the full 5 m opening.
  // 墙、门窗、廊、砖地、平顶在 vihara.js（#788）；这里只摆花木、灯、讲座后面的屏风
  for(let side of [-1,1]){
    plant(side*4.5,.62,.6)
    plant(side*9.7,.62,.55)
    pot(side*7.03,.62,.5)
    grass(side*7.03,.43,.62,.6,21)
    lamp(side*3.35,.75,1.39)
  }
  // Recessed timber screen behind the existing lecture seat.
  for(let i=-3;i<=3;i++){
    const u=i*2.1
    clay(grove?0x9a552b:0x8b3926,u,1.38,-extra-7.645,2.08,2.69,.102)
    clay(wood,u,1.49,-extra-7.566,1.84,2.08,.081)
    clay(grove?0xd19556:0xb65432,u,1.49,-extra-7.515,1.7,1.94,.046)
    for(let j=-2;j<=2;j++)box(ochre,u+j*.314,1.49,-extra-7.483,.036,1.91,.049)
    for(let j of [-1,1])box(sand,u,1.49+j*.85,-extra-7.471,1.62,.04,.053)
  }
  for(let i=0;i<3;i++)clay(i===1?ochre:wood,0,2.69+i*.085,-extra-7.562,14.88,.082,.275)
  for(let s of [-1,1])plant(s*2.14,-extra-7.496,.82)
  pools.push(lampPools(env,aoMap,[...lectureLamps(tools,depth,-extra-7.43),...outerLamps(tools,world,region,l=>[(z-l.z)*nx,(l.x-x)*nx,0,1])]))
  emit(env)
  yield
  }
  const accent=new T.Group()
  scene.add(accent)
  baseY=0
  if(!grove){
    // Hall front: retain the full entrance, burner and original ritual props.
    const hz=world.regions.hall.door.z
    hall(box,rod,lantern,ring,lamp,hz)
    pools.push(lampPools(accent,aoMap,[...hallLamps(tools,hz),...outerLamps(tools,world,world.regions.hall)]))
    for(let t of [-1,1]){
      for(let i=0;i<4;i++){
        clay(i===1?sand:red(),t*6.52,.13+i*.16,hz+.38,.93-i*.114,.17,.44)
        clay(i===1?sand:wood,t*6.52,4.52-i*.157,hz+.43,1.08-i*.16,.169,.52)
      }
      clay(wood,t*6.52,2.27,hz+.389,.49,3.57,.29)
      clay(ochre,t*6.52,2.27,hz+.548,.114,3.32,.045)
      for(let k=-2;k<=2;k++)clay(ochre,t*6.52,2.27+k*.482,hz+.589,.218,.218,.07,0,0,.785)
      for(let i=0;i<4;i++)plant(t*(7.72+i*1.17),hz+.49,.72+i%2*.24)
    }
    for(let i=0;i<4;i++)clay(i===1?ochre:wood,0,4.71+i*.175,hz+.57,14.47+i*.61,.176,.69+i*.32)
    for(let i=-14;i<=14;i++)clay(i%2?sand:ochre,i*.479,4.997,hz+1.212,.205,.205,.152,0,0,.785)
  }else{
    const gz=world.spawn.z+3.4
    for(let side of [-1,1]){
      for(let k=0;k<5;k++){
        box(k%2?ochre:wood,side*4.8,.36+k*.14,gz,.93-.068*k,.138,.93-.068*k)
        box(k%2?sand:wood,side*4.8,6.74-k*.14,gz,.94-.064*k,.139,.94-.064*k)
      }
      for(let i=0;i<6;i++)plant(side*(5.75+.94*i),gz-.14,.64+rand()*.39)
      for(let k=0;k<12;k++)grass(side*(5.26+.71*k),0,gz-.13,.47+rand()*.53,11)
    }
    for(let i=-11;i<=11;i++)clay(ochre,i*.444,6.806,gz-.18,.126,.213,.45)
    // Distant silhouettes and a tapering earth road, beyond the playable boundary.
    for(let j=0;j<27;j++)box(0x758446,0,-.205,gz+1.78+j*2,85,.4,2.003)
    for(let i=-5;i<=5;i++)if(Math.abs(i)>1)rock(pick([0x6e875e,0x8a9574,0x666f5b]),i*12,-2,gz+52+rand()*25,38,21+rand()*15,32)
    for(let i=0;i<28;i++){
      box(0xc09462,0,-.003,gz+1.8+2*i,5.8+rand()*.33,.019,2.01)
      for(let t of [-1,1])grass(t*(3.14+rand()),-.02,gz+1.8+2*i,.7+rand()*.56,9)
    }
  }
  emit(accent)
  yield
  const gardens=[]
  if(!grove)for(let segment=0;segment<3;segment++){
    const chunk=new T.Group()
    scene.add(chunk)
    const trees=Object.entries(world.blocks).filter(([k,poly])=>{
      if(!k.startsWith('shadeTree'))return false
      const z=poly[0][1]
      return (z< -27?0:z< -10?1:2)===segment
    })
    for(const [k,poly] of trees){
      const x=(poly[0][0]+poly[2][0])/2,z=(poly[0][1]+poly[2][1])/2
      const tree=!!PLANTED[k.slice(9)] // 树、小佛塔在 vihara-yard.js；这里只画脚下的影子和落叶
      baseY=effects.heightAt(x,z)
      ao(x,z,tree?7:3.4,tree?6.4:3.4,.041)
      if(tree)for(let i=0;i<40;i++){
        const a=i*2.4,r=1.2+rand()*3.4
        leaf(pick([0xa87a3a,0x8f6a34,0x86803c]),x+r*Math.cos(a),.036,z+r*Math.sin(a),.09,.16,.03,1.59,a)
      }
    }
    baseY=0
    // Keep canopy silhouettes. Sample small leaf blades and flower heads only.
    for(const k of ['leaf','bud'])if(batch[k])batch[k]=batch[k].filter((v,i)=>i%3===0)
    emit(chunk)
    gardens.push(chunk)
    yield
  }
  // 灯直接挂在最外层、一直算在内（远了只把亮度调成 0）：挂在会藏起来的组里，走近时灯的盏数一变，所有材质都要重新编译、画面卡一下
  const {sunwash,inner}=lights
  if(sunwash){sunwash.position.set(x-nx*depth*.40,3.35,z)}
  if(inner){inner.position.set(0,6.3,world.regions.hall.door.z-20)}
  const windows=region?daylight(env,depth):null,shrine=grove?null:daylight(accent,28,true)
  // look：{on 新院落开着, distance 小东西（花草、落叶、接地的影子）画到几米}。关掉只剩林荫树：它们是障碍，一定要看得见
  return (p,sky,look)=>{
    const day=sky.day,near=look.distance
    for(let j=0;j<gardens.length;j++){
      const d=Math.hypot(p.x,p.z+34-18*j)
      for(const item of gardens[j].children){
        const k=item.userData.shape
        item.visible=look.on&&d<near*.8
        item.castShadow=false
      }
    }
    // 大殿、讲堂不看距离：一进山门就要看得到（amzzoo/temple#638），看不见的由视锥剔除；山门走远了才收
    accent.visible=look.on&&(!grove||p.z>world.spawn.z-92)
    env.visible=look.on&&!!region
    if(sunwash)sunwash.intensity=env.visible?.5+day*1.5+sky.glow*SUNWASH_NIGHT*(sky.power??1):0
    if(inner)inner.intensity=accent.visible?1.2+day*6+sky.glow*HALL_NIGHT*(sky.power??1):0
    mat.lantern.color.setScalar(.72+.5*sky.glow)
    for(const g of glows)g.update(look.on?sky.glow:0,sky.halo,sky.focal,sky.tms)
    if(!look.on)return
    windows?.(sky);shrine?.(sky);for(const p of pools)p(sky)
    const range=Math.hypot(p.x-x,p.z-z)
    for(const group of [env,accent]){
      const d=group===accent?Math.hypot(p.x,p.z-(grove?world.spawn.z:world.regions.hall.door.z-9)):range
      for(const o of group.children){
        const k=o.userData.shape
        if(!k)continue
        o.castShadow=o.userData.canCast&&d<(group===accent&&!grove?41:33)
        if(k==='leaf'||k==='bud'||k==='shadow'||k==='cone'||k==='ring')o.visible=d<near
      }
    }
  }
}

// 只有那烂陀寺有（竹林精舍没有大殿、香炉）：别的地图回 null。
export function createCourtyards(scene,world,effects){
  if(!world.regions.hall||!world.objects.burner||!world.objects.bell)return null
  let root,steps,parts,mountains,dust,relief
  // 灯一开始就挂在场景里，不跟着整组出现：灯的盏数一变，所有受光的材质都要重新编译，停一两秒（#758）
  const lamp=(color,far,decay)=>{const o=new T.PointLight(color,0,far,decay);scene.add(o);return o}
  const lamps=Object.fromEntries([['lecture1',false],['lecture2',true]].map(([key,grove])=>[key,{sunwash:world.regions[key]?lamp(0xffe2b8,17,1.1):null,inner:grove?null:lamp(0xffdfb4,29,1.06)}]))
  function* build(){
    mountains=foothills(root,scene.fog.color,Math.max(...world.walk.map(p=>p[1]))-EDGE_SOUTH)
    dust=pollen(root)
    yield
    for(const [key,grove] of [['lecture1',false],['lecture2',true]])parts.push(yield* court(root,world.regions[key],grove,effects,world,lamps[key]))
  }
  function clear(){
    root.traverse(o=>{
      o.geometry?.dispose();o.material?.map?.dispose();o.material?.dispose()
      if(o.isInstancedMesh)o.dispose()
    })
    scene.remove(root)
  }
  function start(){
    relief=effects.relief;parts=[];root=new T.Group();root.visible=false;scene.add(root);steps=build()
  }
  start()
  return {
    get ready(){return !steps},
    // 每一帧叫一次：还没建完就建下一件；地势改了，树和花草的高度跟着变，重建一次
    step(){
      if(relief!==effects.relief){clear();start()}
      if(steps?.next().done)steps=null
      root.visible=!steps
    },
    // look：{on, distance, ridges 远山, pollen 花粉多少（0 = 关）}；sky：{dir 太阳方向, day 白天的程度, clear 晴天, glow 夜里亮度, halo 光晕设定, lampLight 灯火照明设定, power 后台的灯光倍数, focal、tms 给光晕用}
    update(p,sky,look){
      if(steps)return
      mountains(sky.day,look.ridges);dust(p,sky,look.pollen)
      for(const part of parts)part(p,sky,look)
    },
    debug:()=>({ready:!steps,parts:parts.length}),
    dispose(){clear();for(const o of Object.values(lamps).flatMap(Object.values))if(o){scene.remove(o);o.dispose()}},
  }
}
