// E1 龙宫体量对照稿。仅设计体量，尺寸尚待双方确认。以城心为原点，Y 向上，入口 +Z。
import {workshop} from './kit.js';
export const base={city:280,avenue:32,wall:20,gate:28,hall:69,stairRun:145,stairRise:72};
export function cameras(params={}){
  const {city,gate,hall,stairRun,stairRise}=Object.assign({},base,params),s=city/base.city,b=city/2;
  return {
    stair:[0,stairRise*.5+1.18,b+stairRun*.5,0,gate*.45,46*s,64],
    gate:[0,1.18,b-3*s,0,14,-45*s,67],
    hall:[0,1.18,26*s,0,hall*.39,-48*s,69],
    quarter:[54*s,23,11*s,0,hall*.47,-48*s,73],
    air:[126*s,327*s,346*s,0,4,0,53],
  }
}
export const views=cameras();
export function light(T,scene,renderer){
  scene.background=new T.Color(0x072342);scene.fog=new T.FogExp2(0x0a355c,.00176);
  const l=new T.DirectionalLight(0xd8f6ff,2.63);
  l.position.set(-125,187,132);scene.add(l,new T.HemisphereLight(0xd1edff,0x506587,1.12));
  if(renderer){
    renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;
    l.castShadow=true;l.shadow.mapSize.set(2048,2048);
    Object.assign(l.shadow.camera,{left:-207,right:207,bottom:-177,top:207,near:1,far:620});
    l.shadow.bias=-.00028;l.shadow.normalBias=.16;
  }
}
export function build(T,params={}){
  const {city,avenue,wall,gate,hall,stairRun,stairRise}=Object.assign({},base,params);
  const scale=city/base.city,half=avenue/(2*scale);
  const {box,put,lathe,rod,batch,finish,sin,cos,A}=workshop(T);
  const pale=0xc6dce6,white=0xecf2f4,mid=0x85a8bf,deep=0x486984,road=0xb6cbd5;
  function slab(x,y,z,w,h,d,c,b=0,a=0){box(x,y,z,w,h,d,c,b,a)}
  function post(x,y,z,r,h,c){
    lathe(x,y,z,[[r*1.3,0],[r*1.3,.08*h],[r*.73,.14*h],[r*.72,.85*h],[r*1.45,h]],c,8)
  }
  // 外城中轴分成三段。南段引入、中央放开、北端主殿收束，侧殿错开天际线。
  slab(0,-3.16,0,280,6,280,mid,1.1);
  slab(0,-.18,0,2*half,.36,280,road);
  for(const z of [75,8,-98])slab(0,-.088,z,266,.16,14,pale);
  for(const s of [-1,1]){
    slab(s*(half-1),.032,58,.46,.064,164,white);
    slab(74*s,-.14,-8,13,.16,234,road);
    for(let j=0;j<8;j++){
      const x=(half+3)*s,z=18+14*j;
      slab(x,.42,z,3.6,1,3.6,deep,.2);
      post(x,.92,z,.81,7.4,white);
      put(new T.OctahedronGeometry(1.46),pale,x,9.27,z)
    }
  }
  // 立面与前廊共用的折面长檐，向两翼翘起。
  function roof(x,y,z,w,d,h,shade){
    const points=[],faces=[];
    for(let k=0;k<5;k++)for(let j=0;j<16;j++){
      const t=k/4,q=j%4/4,i=Math.floor(j/4);
      const u=[-1,1,1,-1,-1],v=[-1,-1,1,1,-1];
      const dx=u[i]+q*(u[i+1]-u[i]),dz=v[i]+q*(v[i+1]-v[i]);
      points.push(dx*w*(1-.52*t),h*(.28*t+.72*t*t+(1-t)*.29*(dx*dz)**4),dz*d*(1-.94*t));
      if(k){const a=(k-1)*16+j,b=(k-1)*16+(j+1)%16;faces.push(a,a+16,b,b,a+16,b+16)}
    }
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(points,3));g.setIndex(faces);g.computeVertexNormals();
    put(g,shade,x,y,z);slab(x,y-.31,z,1.98*w,.67,d*1.98,deep);
    slab(x,y+h,z,w*1.06,.48,d*.155,white)
  }
  function pavilion(x,z,w,h,d,tiers){
    slab(x,h*.057,z,w,h*.117,d,deep,.46);
    slab(x,h*.12,z,w*1.02,h*.036,d*1.02,pale);
    for(let k=0;k<tiers;k++){
      const step=(h*.86)/tiers,baseY=h*.138+k*step,s=1-.19*k,u=w*s,v=d*s;
      if(k){
        slab(x,baseY-step*.16,z,u*.92,step*.32,v*.92,deep);
        slab(x,baseY,z,u,.63,v,pale)
      }
      slab(x,baseY+.34*step,z,u*.72,.68*step,v*.72,mid,.47);
      for(const f of [-1,1]){
        for(let j=0;j<=(tiers===3?7:3);j++){
          const count=tiers===3?7:3;
          post(x+u*.423*(2*j/count-1),baseY,z+f*v*.427,u*.0158,step*.67,pale)
        }
        for(const a of [-.24,0,.24])post(x+f*u*.42,baseY,z+a*v,u*.014,step*.67,white);
        slab(x,baseY+step*.29,z+f*v*.362,.21*u,.57*step,.36,deep);
      }
      roof(x,baseY+.68*step,z,.55*u,.55*v,.32*step,k===tiers-1?white:pale)
    }
  }
  function turret(x,z,k,y=0){
    lathe(x,y,z,[[8,0],[8,1],[6,2],[5.4,13],[7,14],[7,15],[4.7,17],[4.2,21],[6,21.8],[2,25],[0,31]].map(([r,h])=>[r*k,h*k]),pale,12)
  }
  // 门与四方城壁。门洞贯通，不在视轴铺背板。
  for(let j=0;j<4;j++){
    const a=j*A/4,u=cos(a),v=sin(a);
    function span(x,y,d,w,h,t,c){slab(x*u+d*v,y,d*u-x*v,w,h,t,c,0,a)}
    for(const s of [-1,1]){
      const l=140-half;
      span(s*(half+l*.5),wall*.5,137,l,wall,6,mid);
      for(const q of [.08,.89,1])span(s*(half+l*.5),wall*q,137,l,.69,7.5,pale);
      for(let i=0;i<8;i++)span(s*(half+7+l*i/8),wall*.43,140,2.18,wall*.9,2.6,pale);
      span(s*(half+3),gate*.52,137,6,gate*1.04,10,white);
      turret((half+3)*s*u+137*v,137*u-(half+3)*s*v,.57,gate)
    }
    span(0,gate+2,137,half*2+12,4,11,pale);
    span(0,gate+5,137,half*2+14,2,13,white);
    turret(136*(u+v),136*(u-v),1.5)
  }
  batch('outer',0,.92);
  pavilion(0,-49,72,hall,51,3);
  for(let i=0;i<48;i++){
    const h=(i+1)*hall*.138/48;
    slab(0,h*.5,-4-i*.421,28,h,.44,pale)
  }
  for(const s of [-1,1]){
    for(const [x,z,w,h,d]of [[91,86,32,23,28],[64,40,41,32,32],[97,-29,42,39,46],[67,-86,31,27,24],[105,-102,24,20,21]]){
      pavilion(x*s,z,w,h,d,2)
    }
    for(let i=0;i<6;i++)pavilion(s*(23+i*18),-119,14,14+4*(i%2),11,1);
    for(const z of [-80,-8,66])turret(119*s,z,.88)
  }
  batch('palaces',0,.86);
  // 诸海宫分三圈，用雾衰减，保留宝阶入口方向。
  for(let i=0;i<3;i++)for(let j=0;j<16;j++){
    const a=(j+.35*i)*A/16;
    if(cos(a)>.72)continue;
    const r=(245+152*i)*(1+.056*sin(j*8)),x=r*sin(a),z=r*cos(a),k=.82+i*.44+.21*cos(3*j);
    lathe(x,-36,z,[[40*k,0],[33*k,28],[32*k,36],[0,36]],deep,12);
    pavilion(x,z,38*k,39*k,31*k,2);
    for(const s of [-1,1])turret(x+s*25*k,z,k)
  }
  const n=240;
  for(let i=0;i<n;i++){
    const z=140+stairRun/scale*(i+.5)/n,y=stairRise*i/n;
    slab(0,y-.77,z,avenue/scale,1.54,stairRun/scale/n+.005,road);
    if(i%12===0)for(const s of [-1,1])post((half-.8)*s,y,z,.53,3,white);
  }
  batch('horizon',0,.93);
  const root=finish();root.scale.set(scale,1,scale);return root
}
