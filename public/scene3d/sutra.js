// Each layout in sutra.json is a Blender collection. A visit here is local to
// this viewer. It cannot move or address people in the shared courtyard.
import * as T from '../vendor/three.module.min.js';
import { faceDetail } from './lens.js';
import { unpack } from './landscape.js';
import { clamp, orbit } from './geom.js';

import { guides, walkingControls, districts } from './sutra-path.js';

export const titles = '四天王天 三十三天 夜摩天 兜率天 乐变化天 他化自在天 梵众天 梵辅天 大梵天 少光天 无量光天 极光净天 少净天 无量净天 遍净天 无云天 福生天 广果天 无烦天 无热天 善现天 善见天 色究竟天 海底龙宫 七宝池 见宝塔 福爱天 无想天 三阶入海 阿修罗宫 善法堂 云处游行地'.split(' ');
const namesEn = ['Four Great Kings','Thirty-three','Yāma','Tuṣita','Delighting in creation','Mastering others’ creations','Brahmā’s retinue','Brahmā’s ministers','Great Brahmā','Limited radiance','Boundless radiance','Radiant purity','Limited purity','Boundless purity','All-pervading purity','Cloudless','Born of merit','Great fruit','Untroubled','Unheated','Well-manifest','Clear-sighted','Highest form','Ocean dragon palace','Lotus pools','The jeweled stupa','Love of merit','Non-percipient beings','Descent into the sea','Asura palace','Hall of Good Counsel','Cloud grove'];
const range=(start,end)=>Array.from({length:end-start+1},(_,i)=>i+start);
export const orders = [
  range(6,22),
  [...range(6,14),16,26,17,27,18,19,21,20,22],
];
const spans=[.5,1,1.5,2,4,8,16,32,64,125,250,500,1000,2000,4000,8000,16000];
export const sources = [
  ['俱舍论 · 八','阿毘達磨俱舍論/卷008'],['俱舍论 · 十一','阿毘達磨俱舍論/卷011'],
  ['楞严经 · 九','楞嚴經/卷09'],['长阿含经 · 十二','長阿含經_(分卷)/卷十二'],['长阿含经 · 十八','長阿含經_(分卷)/卷十八'],
  ['正法念处经 · 四十','正法念處經/卷40'],['观弥勒菩萨上生兜率天经','佛說觀彌勒菩薩上生兜率天經'],
  ['长阿含经 · 二十二','長阿含經_(分卷)/卷二十二'],['起世经 · 九','起世經/09'],
  ['海龙王经 · 请佛品','佛說海龍王經/卷03'],['阿弥陀经','佛说阿弥陀经'],['法华经 · 见宝塔品','妙法蓮華經/11'],
  ['长阿含经 · 二十','長阿含經_(分卷)/卷二十'],['俱舍论记 · 八','俱舍論記/卷008'],
  ['观无量寿佛经','佛說觀無量壽佛經'],['起世经 · 六','起世經/06'],
  ['起世经 · 五','起世經/05'],['起世经 · 七','起世經/07'],
  ['长阿含经 · 典尊经','https://buddhaspace.org/agama3/3.html'],
  ['北京市文物局 · 四大天王','https://wwj.beijing.gov.cn/bjww/wwjzzcslm/1731063/1731066/djs/1731072/1731325/index.html'],
  ['华严经 · 十地品','大方廣佛華嚴經八十卷/34'],
  ['法华经文句纂要 · 一','https://cbetaonline.dila.edu.tw/X0599'],
  ['正法念处经 · 三十七','正法念處經/卷37'],
  ['正法念处经 · 三十九','正法念處經/卷39'],
];
export const detail=[
  ['四方六城，北方独有三城。东持国、南增长、西广目、北多闻。殿侧为水生花池。琵琶、剑、蛇、伞取自汉地造像。',12,3,17,19],
  ['帝释居善见城。四方各八城，合三十三。选「三十三城」看全图，选分城后可从城门入境步行。',1,15,17,21],
  ['一切观察山的爱见池中，牟修楼陀天王临七重栏角峰。另选「云处游行地」看树铃、莲鬘与金银地色。',5,22],
  ['弥勒居摩尼殿，戴宝冠，坐莲华师子座。四角生莲，帐悬宝铃，天众坐花座听法。',6,1],
  ['天众受用自己变化的妙境。莲华与宝阁在各自身前显现，花与阁的形制为示意。',1],
  ['天众受用他者所化的妙境。前庭演示他化，后殿取《华严经·十地品》的摩尼宝藏殿法会。',1,20],
  ['梵众相伴而住。梵众、梵辅、大梵同属初静虑。',0,2],
  ['随顺律仪，辅佐梵王。画面将天众列于高台四周。',0,2],
  ['大梵王统摄梵众。以高台和围绕的天众表现主从关系。',0,2,7],
  ['二静虑之初，心澄寂而生光。以身旁初起的微光表现。',2],
  ['光明交映，照向十方。环形光幕取自琉璃映照的意象。',2],
  ['《楞严经》称光音天。参照《起世经》和《长阿含经》，天众自身发光，乘空而行。',2,7,8],
  ['三静虑之初。以渐次展开的光环表现圆光成音。',2],
  ['清净之境延展无际，身心轻安。远处台阁与天际相接。',2],
  ['身心与世界皆趋圆净。天众与周围景物同沐一色清光。',2,12],
  ['依《俱舍论》卷八，这是第四静虑的第一处。此处采用无云天幕示意。',0,1],
  ['舍离苦乐，净福现前。画面以平稳的光与天众表现。',2],
  ['净光与福德圆明。此处依天名组织光轮与台阁。',2],
  ['五净居之一。以相向静立的天众表现不再争竞。',0,2],
  ['五净居之一。天众远离热恼。冷色为本景的表现手法。',0,2],
  ['五净居之一。以层层清光表现妙见显现，无所障碍。',2],
  ['五净居之一。以开阔视野表现十方澄明、没有尘翳。',2],
  ['色界最高处。以层层向外扩展的光轮表现色法的边际。',0,2],
  ['大殿以绀琉璃和紫磨金交饰。佛与大众就座，海龙王亲自行供。下海行列另见「三阶入海」。',9],
  ['池底铺金沙，四边有阶道。青、黄、赤、白四种莲华各放同色光，白鹤立于岸边。',10,14],
  ['七宝塔涌出，住在空中。塔户开启，释迦牟尼佛与多宝如来分座，宝树下诸佛来集。',11],
  ['《楞严经》卷九列于福生天之后。以和缓交融的光环表现舍心圆融。',2],
  ['《楞严经》在此另列无想天。以静止的天众表现经文所说的心虑止息。',2],
  ['三道宝阶从海边通到龙宫。佛行中阶，菩萨居右，声闻居左，梵天在空中持盖。',9],
  ['须弥山东，大海之下。设摩婆帝宫城有七重城壁，中心是七头会处，柱下王座左右各十六席。',16],
  ['善见城内，诸天在此集会议法。青琉璃地中央立宝柱，帝释座两边各十六小天王座。四王入会与梵童子另据《典尊经》。',15,18],
  ['夜摩天 · 云处游行地。新生天子见林中天女戴莲鬘、着彩衣，来至身旁围绕。金色与银玻璃色的地面分布在林间和池畔。',22],
];
export function sequence(edition) {
  const form=orders[edition];
  return [range(0,5),[31],form.slice(0,3),form.slice(3,6),form.slice(6,9),form.slice(9),[28,23,29,30,24,25]];
}
const hues = [0x355886,0xb25831,0x59508c,0x90485b,0x31797e,0x733d87,0xa16f44,0x966438,0x8c4f2f,0x3c5081,0x376da5,0x378598,0x466890,0x57828d,0x609196,0x477da2,0x91724c,0x987157,0x6879a2,0x437f99,0x667499,0x438697,0x8879a0,0x03445c,0x15827d,0x68467c,0x6c718e,0x51678b,0x376c88,0x06263c,0x434a89,0x45778c];

function haloTexture() {
  const c=document.createElement('canvas');
  c.width=c.height=128;
  const ctx=c.getContext('2d'), ramp=ctx.createRadialGradient(64,64,0,64,64,64);
  ramp.addColorStop(0,'#fff'); ramp.addColorStop(.21,'#ffffff6a'); ramp.addColorStop(1,'#ffffff00');
  ctx.fillStyle=ramp; ctx.fillRect(0,0,128,128);
  return new T.CanvasTexture(c);
}

// 落花的景；远处用简化模型的构件（人脸近了才换细的，见 lens.js）
const PETALS=[3,23,24,25,28];
const FAR=new Set(['attendant','celestial','indra','naga','brahma','singer0','singer1','singer2']);
export function partsOf(layout,i){
  const need=new Set(PETALS.includes(i)?['petal']:[]);
  for(const [name] of layout){need.add(name);if(FAR.has(name))need.add(name+'Far');}
  return [...need];
}
export function scripture(cv,renderer,on) {
  const scene=new T.Scene(), camera=new T.PerspectiveCamera(49,1,.055,490);
  const ambient=new T.HemisphereLight(0xfff9ec,0xadc8de,1.96);
  const key=new T.DirectionalLight(0xffefc5,2.22);
  key.position.set(-9,19,11);
  const fill=new T.DirectionalLight(0x80ecff,1.2);
  fill.position.set(7,6,-7);
  const display=new T.Group();
  key.castShadow=true;
  key.shadow.mapSize.set(1536,1536);
  Object.assign(key.shadow.camera,{left:-15,right:15,top:15,bottom:-15,near:.5,far:53});
  key.shadow.camera.updateProjectionMatrix();
  key.shadow.bias=-.00054;
  key.shadow.normalBias=.018;
  const held=new Set(), walk=walkingControls(cv,camera,held,on);
  let closeUp=false, rain;
  const petalPose=new T.Object3D();
  scene.add(display,ambient,key,fill);
  const fabric=new T.MeshPhongMaterial({vertexColors:true,flatShading:true,side:T.DoubleSide,shininess:23,specular:0x39342e});
  // Light moving across the seafloor, fine surface grain and glints on the ponds.
  const clock={value:0},waterLight={value:0};
  fabric.onBeforeCompile=s=>{
    Object.assign(s.uniforms,{clock,waterLight});
    s.vertexShader='varying vec3 worldPoint; varying vec3 localPoint;\n'+s.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\nvec4 atWorld=vec4(position,1.);\n#ifdef USE_INSTANCING\natWorld=instanceMatrix*atWorld;\n#endif\nworldPoint=(modelMatrix*atWorld).xyz;localPoint=position;');
    s.fragmentShader='uniform float clock,waterLight; varying vec3 worldPoint; varying vec3 localPoint;\n'+s.fragmentShader.replace(
      '#include <color_fragment>',`#include <color_fragment>
        vec3 p=worldPoint;
        vec2 q=p.xz+.33*p.y;
        float vein=sin(5.*q.y+.72*sin(7.*q.x))*.5+.5*sin(6.*q.x+.42*sin(4.*q.y));
        diffuseColor.rgb*=.962+.038*vein;
        if (waterLight>.0){
          vec2 v=q*1.38+vec2(sin(q.y*1.7+clock*.42),cos(q.x*1.3-clock*.28));
          float caustic=abs(sin(v.x*2.75+.33*clock)+cos(v.y*3.26-.415*clock));
          diffuseColor.rgb*=vec3(.89,1.,1.04)+vec3(.21,.49,.59)*pow(1.-min(caustic,1.),6.)*waterLight;
        }
        if (abs(localPoint.y+.0045)<.001 && vColor.g>.38 && vColor.b>.36 && vColor.r<.12){
          float w=.5+.5*sin(q.y*21.+2.2*sin(6.7*q.x-clock)+sin(q.x*13.+q.y*9.+clock));
          w*=.52+.48*sin(q.y*14.+sin(q.x*5.)+clock*1.03);
          diffuseColor.rgb=mix(vec3(.018,.26,.29),vec3(.12,.64,.64),.38+.26*vein+.25*w);
          diffuseColor.rgb+=vec3(.29,.54,.5)*pow(w,6.);
        }`);
  };
  const glow=haloTexture();
  const faces=faceDetail(12);
  const skin=fabric.clone();skin.flatShading=false;
  const lightMaterials=new Map();
  function shine(parent,color,x,y,z,size) {
    if (!lightMaterials.has(color)) lightMaterials.set(color,new T.SpriteMaterial({map:glow,color,transparent:true,opacity:.61,blending:T.AdditiveBlending,depthWrite:false}));
    const m=new T.Sprite(lightMaterials.get(color));
    m.position.set(x,y,z);
    m.scale.setScalar(size);
    parent.add(m);
  }
  const points=new Float32Array(650*3);
  for (let j=0;j<points.length;j+=3) {
    points[j]=Math.sin(j*79.345)*24;
    points[j+1]=(j*1.517)%29-8;
    points[j+2]=Math.cos(j*98.88)*24;
  }
  const specks=new T.BufferGeometry();
  specks.setAttribute('position',new T.BufferAttribute(points,3));
  const dust=new T.Points(specks,new T.PointsMaterial({map:glow,color:0xffedb7,size:.236,transparent:true,depthWrite:false,blending:T.AdditiveBlending}));
  scene.add(dust);
  const color={value:new T.Color()};
  const sea={value:0}, animationTime={value:0};
  const sky=new T.Mesh(new T.SphereGeometry(360,48,24),new T.ShaderMaterial({
    uniforms:{color,sea,animationTime},side:T.BackSide,depthWrite:false,
    vertexShader:`varying vec3 dir;
      void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`uniform vec3 color; uniform float sea,animationTime; varying vec3 dir;
      void main(){
        vec3 d=normalize(dir);
        float r=pow(max(0.,1.-abs(d.y-.062)),6.);
        float shaft=pow(max(0.,sin(31.*d.x+13.*d.z+sin(36.*d.z))),6.)*.084;
        vec3 base=mix(color*.14,color*1.92,smoothstep(-.9,0.,d.y));
        base*=1.-.84*smoothstep(0.,.73,d.y);
        base+=vec3(.86,.89,.91)*r*.48+shaft*color;
        if(sea>.5){
          float light=smoothstep(-.52,.78,d.y);
          vec2 uv=vec2(atan(d.x,d.z),d.y);
          float streak=sin(uv.x*33.+.28*animationTime+2.*sin(uv.x*11.+.2*animationTime)+uv.y*1.6);
          base=mix(vec3(.001,.009,.038),vec3(.018,.47,.57),light*light);
          base+=pow(streak*.5+.5,7.)*vec3(.07,.45,.61)*(.028+.34*light);
        }
        gl_FragColor=vec4(base,1.);
        #include <colorspace_fragment>
      }`,
  }));
  scene.add(sky);
  let active=false,index=0,layouts,request,move=[],drag,generation=0;
  // Fit the model in the remaining space between the controls and the reading pane.
  let atlasView=null;
  const observe=new ResizeObserver(()=>{atlasView=null;});
  for(const el of [cv,document.querySelector('#navigation'),document.querySelector('#scriptNote')])observe.observe(el);
  const center=new T.Vector3();
  const view={yaw:0,pitch:.32,dist:21};
  // 一个构件一个档（#676）：只下载这一景用到、还没有的；下载失败的下次再试
  const kit=new Map(), pending=new Map();
  async function get(file){
    const r=await fetch(new URL('../models/'+file,import.meta.url).href);
    if(!r.ok) throw new Error('Sutra HTTP '+r.status);
    return r;
  }
  function part(name){
    if(!pending.has(name)) pending.set(name,get('sutra-'+name+'.bin').then(r=>r.arrayBuffer()).then(b=>{
      if(gone) return;
      for(const [k,v] of unpack(b)) kit.set(k,v);
    }).catch(e=>{pending.delete(name);throw e;}));
    return pending.get(name);
  }
  let gone=false;
  async function load(i) {
    layouts ||= await (request ||= get('sutra.json').then(r=>r.json()).catch(e=>{request=null;throw e;}));
    await Promise.all(partsOf(layouts[i],i).map(part));
  }
  async function open(i) {
    const run=++generation;
    await load(i);
    if (run!==generation) return;
    index=i;
    color.value.setHex(hues[i]);
    const ocean=i===23||i===29;
    waterLight.value=ocean?.87:0;
    sea.value=ocean?1:0;
    scene.fog=new T.FogExp2(hues[i],ocean?.022:i===1?.004:.016);
    const form=(i>=6 && i<=22) || i===26 || i===27;
    dust.visible=i!==21;
    ambient.intensity=ocean?1.73:form?1.91+Math.min(i-6,16)*.032:1.88;
    const span=i===1?62:15;
    key.position.set(-9,19,11).multiplyScalar(i===1?4:1);
    Object.assign(key.shadow.camera,{left:-span,right:span,top:span,bottom:-span,far:i===1?186:53});
    key.shadow.camera.updateProjectionMatrix();
    key.color.setHex(ocean?0xc8fbff:0xffe5ae);
    walk.stop();drag=null;
    rain=null;
    faces.clear();
    for (const o of display.children)if(o.isInstancedMesh)o.dispose();
    display.clear(); move=[];
    renderer.shadowMap.needsUpdate=true;
    if(PETALS.includes(i)){
      rain=new T.InstancedMesh(kit.get('petal').geometry,fabric,142);
      rain.frustumCulled=false;
      display.add(rain);
    }
    // Repeated static scenery shares vertex buffers and a draw per component.
    const batches=new Map();
    for(const row of layouts[i]) {
      const [name,x,y,z,k,angle]=row;
      if((i===1 && /^(citadel|residence|palm|mandapa|banner|plinthGarden|pool|sunlotus|aqua|groveTree|divineTree|gemPillar|garland|wall|gatehouse|gardenSeat)/.test(name)) ||
          (i>=23 && ['bellNet','branchBells','palm','groveTree','rail','garland'].includes(name))){
        if(!batches.has(name)) batches.set(name,[]);
        batches.get(name).push(row);
        continue;
      }
      const soft=/^(singer|vajra|dragonQueen|parrot|peacock|king|indra|seated|maitreya|brahma|celestial|naga|attendant|prince|lord|hearer|guardianSeat|whiskBearer|teacher|disciple|server|lotus|lily|sunlotus|aqua|groveTree|divineTree|gemPillar|bloom|fountain)/.test(name);
      const mesh=new T.Mesh(kit.get(name).geometry,soft?skin:fabric);
      if (kit.has(name+'Far'))faces.watch(mesh,kit.get(name+'Far').geometry,k*.404,1.74);
      mesh.position.set(x,y,z);
      mesh.scale.setScalar(k); mesh.rotation.y=angle;
      display.add(mesh);
      mesh.receiveShadow=!soft;
      mesh.castShadow=!['base','gemfloor','disc','terrace','asuraWall','meru','islet'].includes(name) && Math.hypot(x,z)<13;
      if (['indra','seated','maitreya','brahma','celestial','naga','attendant'].includes(name)) {
        shine(mesh,i===11?0x87efff:0xffd77c,0,1.86,-.22,i===10 || i===11?3.4:1.67);
      }
      const lotus={aqua:0x45e8ff,lily:0xfff8f1,sunlotus:0xffbd32,lotus:0xff567f}[name];
      if (lotus) shine(mesh,lotus,0,.28,0,1.93);
      if(name==='brahmaYouth') shine(mesh,0xffec95,0,.79,-.13,2.63);
      if (name==='teacher') shine(mesh,0xfff3b5,0,1.77,-.23,2.83);
      if (name==='maitreya') shine(mesh,0xffffff,0,1.976,.319,.34);
      if (name==='gemPillar') shine(mesh,0x68ebff,0,8.3,0,2.32);
      if (/^(bloom|singer|dragonQueen|aroma|crane|parrot|peacock|server)/.test(name)) move.push({name,mesh,x,y,z,k,angle});
      if (name==='jewel') shine(mesh,0x72ffff,0,0,0,3.6);
      if (name==='pavilion' && i!==0) shine(mesh,0xffcf75,0,4.08,-1.16,4.5);
      if (['jewel','lily','lotus','brahma','disc'].includes(name)) move.push({name,mesh,x,y,z,k,angle});
    }
    for(const [name,rows] of batches){
      const mesh=new T.InstancedMesh(kit.get(name).geometry,fabric,rows.length);
      rows.forEach(([,x,y,z,k,angle],n)=>{
        petalPose.position.set(x,y,z);
        petalPose.rotation.set(0,angle,0);
        petalPose.scale.setScalar(k);petalPose.updateMatrix();
        mesh.setMatrixAt(n,petalPose.matrix);
      });
      mesh.castShadow=mesh.receiveShadow=true;display.add(mesh);
    }
    choose();
    active=true;
  }
  function choose(shot) {
    walk.stop();drag=null;
    closeUp=!!shot;
    camera.fov=49;camera.updateProjectionMatrix();
    if (shot) {
      center.fromArray(shot[2]);
      const offset=new T.Vector3().fromArray(shot[3]).sub(center);
      view.dist=offset.length();
      view.yaw=Math.atan2(offset.x,offset.z);
      view.pitch=Math.asin(offset.y/view.dist);
      return;
    }
    const i=index;
    center.set(0,i===25?4.85:i===0?1.52:2.49,0);
    Object.assign(view,{yaw:i===0?.66:i===1?-.61:i===23?.61:.37,pitch:i<2?.55:i===24?.46:i===23?.547:i===25?.17:.25,dist:i<2?30:i===25?26:i===23?24:21});
    if(i===1)Object.assign(view,{yaw:-.274,pitch:.573,dist:37.2});
    if(i===4)Object.assign(view,{yaw:.489,pitch:.354,dist:20.86});
    if(i===5){center.set(0,2.89,-2.919);Object.assign(view,{yaw:.151,pitch:.245,dist:19.745});}
    if(i===23) Object.assign(view,{yaw:.41,pitch:.447,dist:20});
    if(i===25) Object.assign(view,{yaw:.114,pitch:.136,dist:20});
    if(i===28) {center.set(0,2.44,3.24);Object.assign(view,{yaw:2.166,pitch:.31,dist:13.67});}
    if(i===29||i===30) Object.assign(view,{yaw:i===29?.52:-.57,pitch:i===29?.635:.512,dist:i===29?30:25});
    if(i===30)center.y=3.29;
    if(i===31){center.y=1.21;Object.assign(view,{yaw:0,pitch:.705,dist:10.36});}
  }
  function travel(entry){
    camera.fov=71;camera.updateProjectionMatrix();
    drag=null;
    walk.enable(index,layouts[index],entry);
  }
  function frame(t) {
    const time=index===27?0:t*.001;
    animationTime.value=clock.value=time;
    if(rain) {
      for(let i=0;i<rain.count;i++){
        const phase=i*2.39996, r=1+((i*13)%83)*.11;
        const y=11-((i*.716+time*(.316+.033*(i%7)))%11);
        petalPose.position.set(Math.sin(phase)*r+.32*Math.sin(time+y),y,Math.cos(phase)*r+.28*Math.cos(.84*time+y));
        petalPose.rotation.set(phase+time*.6,y*.8,phase*.6+time*.37);
        petalPose.scale.setScalar(Math.min(y,1)*(.45+i%6*.123));
        petalPose.updateMatrix();
        rain.setMatrixAt(i,petalPose.matrix);
      }
      rain.instanceMatrix.needsUpdate=true;
    }
    dust.rotation.y=time*.025;
    dust.position.y=1.9*Math.sin(time*.32);
    for (const {name,mesh,x,y,z,k,angle} of move) {
      if (['crane','parrot','peacock'].includes(name)) mesh.rotation.y=angle+.23*Math.sin(time*.58+x);
      if (name.startsWith('singer')) mesh.rotation.y=angle+.095*Math.sin(time*1.38+x);
      if (name==='dragonQueen') mesh.position.y=y+.096*Math.sin(time*.84+x);
      if (name==='aroma') {
        const u=(time*.122+Math.abs(x)*.075)%1;
        const r=index===5?.78+.41*u:1;
        mesh.position.set(x*r,y+.64*u,z*r);
        mesh.scale.setScalar(k*Math.sin(Math.PI*u));
        mesh.rotation.y=angle+time*.61;
      }
      if (name==='server') mesh.rotation.x=.117+.124*Math.sin(time*.83);
      if (name==='brahma' && index===11) mesh.position.y=y+.76+.43*Math.sin(time+x);
      if (name.startsWith('bloom')) {
        const u=(time*.122+Math.abs(x)*.075)%1, v=Math.sin(Math.PI*u);
        mesh.scale.setScalar(k*(.12+.99*v));
        mesh.rotation.y=angle+time*.45;
        const f=index===5?.78+.41*u:1;
        mesh.position.set(x*f,y+.131+.257*v,z*f);
      }
      if (name==='jewel') {
        const u=(time*.27+1)%1;
        mesh.rotation.y=time*.43;
        if (index===4 || index===5) {
          mesh.scale.setScalar(k*Math.sin(u*Math.PI));
          const f=index===5?.68+u*.54:1;
          mesh.position.set(x*f,y+.23*Math.sin(u*Math.PI),z*f);
        }
      }
      if (index===2 && (name==='lily'||name==='lotus')) {
        const v=.71+.29*Math.sin(time*.87);
        mesh.scale.set(k*v,k*(1.39-v*.42),k*v);
      }
      if (name==='disc' && index>=9 && index<=12) {
        mesh.rotation.z=time*.14;
        if(index===12)mesh.scale.setScalar(k*(1+.123*Math.sin(time*1.4)));
      }
      if(name==='disc' && index===22)mesh.scale.setScalar(k*(1+.045*Math.sin(time*.49)));
      if(name==='disc' && index===26)mesh.rotation.z=time*.077+angle;
      if(name==='brahma' && index===9) mesh.children[0].scale.setScalar(1.38+.43*Math.sin(time*.99));
    }
    const aspect=cv.clientWidth/cv.clientHeight;
    // Portrait close-ups widen the lens without backing through a wall.
    const fit=Math.max(.58,Math.min(1,Math.sqrt(aspect)));
    const wide=index===1 && closeUp && view.dist>72 && !walk.active;
    if (wide && !atlasView) {
      const height=cv.clientHeight;
      const top=document.querySelector('#navigation').getBoundingClientRect().bottom;
      const bottom=document.querySelector('#scriptNote').getBoundingClientRect().top;
      atlasView={fit:Math.min(aspect*.94,Math.max(.2,(bottom-top)/height*1.16)),offset:(height-top-bottom)*.5};
    }
    const fov=walk.active?71:closeUp?2*Math.atan(Math.tan(49*Math.PI/360)/(wide?atlasView.fit:fit))*180/Math.PI:49;
    if (camera.aspect!==aspect || camera.fov!==fov || wide!==!!camera.view?.enabled || (wide && camera.view?.offsetY!==atlasView.offset)) {
      camera.aspect=aspect; camera.fov=fov;
      if (wide)camera.setViewOffset(cv.clientWidth,cv.clientHeight,0,atlasView.offset,cv.clientWidth,cv.clientHeight);
      else camera.clearViewOffset();
    }
    if(walk.active) walk.frame(t);
    else {
      const scale=closeUp ? 1 : fit;
      const pos=orbit(center,view.yaw,view.pitch,view.dist/scale);
      camera.position.copy(pos); camera.lookAt(center);
    }
    camera.updateMatrixWorld();faces.update(camera,cv.clientHeight,t);
    sky.position.copy(camera.position);
    renderer.render(scene,camera);
  }
  on(cv,'pointerdown',e=>{
    if(!active)return;
    if(walk.active) walk.down(e);
    else drag={id:e.pointerId,x:e.clientX,y:e.clientY};
    cv.setPointerCapture(e.pointerId);
  });
  on(cv,'pointermove',e=>{
    if(active&&walk.active) return walk.pan(e);
    if (!active || drag?.id!==e.pointerId) return;
    view.yaw-=(e.clientX-drag.x)*.007;
    view.pitch=clamp(view.pitch+(e.clientY-drag.y)*.004,-.08,1.42);
    drag.x=e.clientX; drag.y=e.clientY;
  });
  on(cv,'lostpointercapture',()=>{drag=null;});
  function zoom(factor) { if(!walk.active)view.dist=clamp(view.dist*factor,closeUp?.71:4.8,index===1?181:53); }
  on(cv,'wheel',e=>{if(active)zoom(Math.exp(e.deltaY*.001));},{passive:true});
  return {open,zoom,frame,choose,travel,held,on, cities:()=>districts(layouts[1]),
    dispose(release){
      observe.disconnect();this.close();release(scene);
      gone=true;kit.forEach(({geometry})=>geometry.dispose());
      lightMaterials.forEach(m=>m.dispose());
      glow.dispose();fabric.dispose();skin.dispose();
    },press:walk.press,get position(){return walk.position;},
    close(){generation++;active=false;drag=null;walk.stop();renderer.shadowMap.needsUpdate=true;},
    get active(){return active;}};

}

export function bindScripture(viewer, chinese, onOpen, onClose) {
  const $=s=>document.querySelector(s);
  const on=viewer.on;
  const bar=$('#sutra'), picker=$('#realm'), edition=$('#edition');
  let current=0, selection=[], serial=0;
  const title=i=>chinese() ? (i===11 && edition.selectedIndex===1?'光音天':titles[i]) : namesEn[i];
  function groups(){
    const zh=chinese(), alt=edition.selectedIndex;
    const categories=sequence(alt);
    const labels=zh?['欲界六天','夜摩天 · 分地','色界 · 初禅','色界 · 二禅','色界 · 三禅','色界 · 四禅','经中胜境']:['Desire','Yāma · places','Form I','Form II','Form III','Form IV','Sutra scenes'];
    selection=categories.flat();
    picker.replaceChildren();
    categories.forEach((ids,j)=>{
      const group=document.createElement('optgroup');
      group.label=labels[j];
      for (const id of ids) group.append(new Option(title(id),id));
      picker.append(group);
    });
  }
  const stroll=$('#walkSutra'), pad=$('#footpad'), views=$('#focusViews');
  function walking(on){
    pad.hidden=!on;
    $('#zoom').hidden=on;
    $('#scope').hidden=on;
    $('#footHelp').hidden=!on;
    $('#footHelp').textContent=chinese()?'拖动环视 · 点地面或用方向键行走':'Drag to look · tap ground or use arrows';
    stroll.setAttribute('aria-pressed',String(on));
    stroll.textContent=chinese()?(on?'返回全景':'入境步行'):(on?'Overview':'Walk');
  }
  function explain(shot){
    const i=current,zh=chinese(),alt=edition.selectedIndex===1;
    const form=orders[+alt].includes(i);
    const [desc,...links]=detail[i];
    const measure=form&&!alt ? (zh?' 论载身量 '+spans[i-6]+' 踰缮那。':' Body measure in the Kośa: '+spans[i-6]+' yojanas.'):'';
    $('#verse').textContent=shot?shot[zh?4:1]:(zh?desc:'Sutra study · '+title(i))+measure;
    $('#citations').replaceChildren();
    const refs=shot?shot[5]:form?[alt?2:0,...links,...(alt?[]:[1])]:links;
    for(const ref of new Set(refs)){
      const [label,path]=sources[ref];
      const a=document.createElement('a');
      a.href=path.startsWith('https://')?path:'https://zh.wikisource.org/wiki/'+path; a.target='_blank'; a.rel='noopener noreferrer'; a.textContent=label+' ↗';
      $('#citations').append(a);
    }
  }
  const city=$('#city');
  let entry=null;
  function focus(idx){
    entry=null;city.value='';
    const shot=guides[current]?.[idx-1];
    viewer.choose(shot);
    walking(false);
    explain(shot);
    Array.from(views.children).forEach((b,j)=>b.setAttribute('aria-pressed',String(j===idx)));
  }
  function addViews(){
    const shots=guides[current]||[];
    if(!shots.length)return;
    [null,...shots].forEach((shot,j)=>{
      const b=document.createElement('button');
      b.textContent=shot?shot[chinese()?0:1]:(chinese()?'全景':'Overview');
      b.setAttribute('aria-pressed',String(j===0));
      b.onclick=()=>focus(j);
      views.append(b);
    });
  }
  function cityMenu(){
    city.hidden=current!==1;
    if(city.hidden)return;
    city.replaceChildren(new Option(chinese()?'善见城与分城':'City gates',''));
    const list=viewer.cities();
    list.forEach(({shot},i)=>city.add(new Option(shot[chinese()?0:1],String(i))));
    city.onchange=()=>{
      if(!city.value)return focus(0);
      entry=list[+city.value];viewer.choose(entry.shot);walking(false);explain(entry.shot);
      for(const b of views.children)b.setAttribute('aria-pressed','false');
    };
  }
  async function show(i){
    entry=null;city.hidden=true;
    $('#edition').hidden=i<6||i===31;
    const id=++serial;
    current=i;
    picker.value=String(i);
    const order=selection.indexOf(i)+1;
    $('#counter').textContent=String(order).padStart(2,'0')+' / '+selection.length;
    walkOff();
    views.replaceChildren();explain();
    bar.hidden=false;
    document.body.classList.add('vision');
    onOpen();
    try {
      await viewer.open(i);
      if (serial!==id) return;
      addViews();cityMenu();
      stroll.disabled=false;
    } catch(e) {
      if(serial!==id)return;
      console.error(e);
      $('#verse').textContent=chinese()?'场景载入失败，请重试。':'Load failed. Please retry.';
      bar.hidden=false;
    }
  }
  function walkOff(){
    walking(false);
    stroll.disabled=true;
    if(viewer) viewer.held.clear();
  }
  stroll.onclick=()=>{
    if(!pad.hidden) return focus(0);
    viewer.travel(entry);
    walking(true);
    explain(entry?.shot);
    for(const b of views.children)b.setAttribute('aria-pressed','false');
    stroll.blur();
  };
  for(const b of pad.children){
    b.onpointerdown=e=>{
      e.preventDefault();
      b.setPointerCapture(e.pointerId);
      viewer.press(b.dataset.key);
    };
    b.onlostpointercapture=()=>viewer.held.delete(b.dataset.key);
  }
  const direction=e=>({arrowup:'w',arrowdown:'s',arrowleft:'a',arrowright:'d',w:'w',a:'a',s:'s',d:'d'})[e.key.toLowerCase()];
  on(window,'keyup',e=>viewer?.held.delete(direction(e)));
  const step=d=>show(selection[(selection.indexOf(current)+d+selection.length)%selection.length]);
  function close(){
    serial++; walkOff(); viewer.close(); bar.hidden=true;
    document.body.classList.remove('vision');
    onClose();
  }
  $('#return').onclick=close;
  $('#near').onclick=()=>viewer.zoom(.78);
  $('#far').onclick=()=>viewer.zoom(1.28);
  $('#prev').onclick=()=>step(-1);
  $('#next').onclick=()=>step(1);
  picker.onchange=()=>show(+picker.value);
  edition.onchange=()=>{
    groups();
    // The fourth dhyāna starts at a different place in each list.
    show(selection.includes(current) ? current : orders[edition.selectedIndex][9]);
  };
  on(window,'keydown',e=>{
    if (bar.hidden) return;
    if (e.key==='Escape') close();
    else if (!pad.hidden && direction(e) && !e.altKey && !e.metaKey && !e.ctrlKey && e.target.tagName!=='SELECT'){
      e.preventDefault();
      viewer.press(direction(e));
    }
    else if (e.target.tagName!=='SELECT') {
      if (e.key==='ArrowLeft') step(-1);
      if (e.key==='ArrowRight') step(1);
    }
  });
  return i=>{
    if (i>=26 && i<=27) edition.selectedIndex=1;
    if (i===15) edition.selectedIndex=0;
    groups();show(i);
  };
}
