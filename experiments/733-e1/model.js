// #733 E1 · 统一对照版，米、Y 朝上、北为 -Z。内部标高从海床算起。
import {workshop} from './kit.js';
export const views={
  stair:[0,-19.5,-18,0,-34,-200,50],
  gate:[0,-45.5,-92,0,-32,-200,50],
  hall:[0,-44,-140,0,-30,-200,50],
  quarter:[70,-34,-148,0,-32,-200,50],
  air:[110,-12,-80,0,-44,-215,50]
};
export function light(T,scene,renderer){
  scene.background=new T.Color(0x072342);scene.fog=new T.FogExp2(0x0a355c,.0043);
  const l=new T.DirectionalLight(0xd8f6ff,2.63);
  l.position.set(-125,145,-68);l.target.position.set(0,-48,-200);scene.add(l.target);scene.add(l,new T.HemisphereLight(0xd1edff,0x506587,1.12));
  if(renderer){
    renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;
    l.castShadow=true;l.shadow.mapSize.set(2048,2048);
    Object.assign(l.shadow.camera,{left:-207,right:207,bottom:-177,top:207,near:1,far:620});
    l.shadow.bias=-.00028;l.shadow.normalBias=.16;
  }
}
export function build(T){
  const {box:slab,put,lathe,batch,finish,sin,cos,A}=workshop(T);
  const pale=0xc6dce6,white=0xecf2f4,mid=0x85a8bf,deep=0x355273,road=0xabcad6;
  const gold=0xffbd54,blue=0x104895;
  const lamps=[];
  // 附殿远景门面。暗色券心、金色券框共面拼接，避免深度闪烁。
  function portal(x,y,z,r,h,facing){
    const p=[],q=[];
    const tri=(a,b,c)=>q.push(...a,...b,...c);
    const t=.15*r;
    slab(x,y+h/2,z,2*r,h,.08,0x07182d);
    for(const f of [-1,1])slab(x+f*(r+t/2),y+h/2,z,t,h,.08,gold);
    for(let i=0;i<12;i++){
      const point=(j,d)=>[cos(j*A/24)*d,sin(j*A/24)*d,.04*facing];
      const a=point(i,r),b=point(i+1,r),c=point(i+1,r+t),d=point(i,r+t);
      p.push(0,0,.04*facing,...a,...b);tri(a,d,c);tri(c,b,a)
    }
    for(const [points,color] of [[p,0x07182d],[q,gold]]){
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(points,3));g.computeVertexNormals();
      put(g,color,x,y+h,z)
    }
  }
  function post(x,y,z,r,h,c){
    lathe(x,y,z,[[r*1.3,0],[r*1.3,.08*h],[r*.73,.14*h],[r*.72,.85*h],[r*1.45,h]],c,8)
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
    put(g,shade,x,y,z);slab(x,y-.31,z,1.98*w,.67,d*1.98,gold);
    slab(x,y+h,z,w*1.06,.48,d*.155,gold)
  }
  function pavilion(x,z,w,h,d,tiers){
    slab(x,h*.057,z,w,h*.117,d,white,.46);
    slab(x,h*.12,z,w*1.02,h*.036,d*1.02,gold);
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
          post(x+u*.423*(2*j/count-1),baseY,z+f*v*.427,u*.0158,step*.67,blue)
        }
        for(const a of [-.24,0,.24])post(x+f*u*.42,baseY,z+a*v,u*.014,step*.67,blue);
        const r=Math.min(.091*u,.25*step);
        portal(x,baseY,z+f*(v*.36+.06),r,.57*step-r,f);
      }
      roof(x,baseY+.68*step,z,.55*u,.55*v,.32*step,blue)
    }
  }
  function turret(x,z,k,y=0){
    lathe(x,y,z,[[8,0],[8,1],[6,2],[5.4,13],[7,14],[7,15],[4.7,17],[4.2,21],[6,21.8],[2,25],[0,31]].map(([r,h])=>[r*k,h*k]),pale,12)
  }

  // 圆拱沿局部 X 轴展开，正面和侧面共用同一截面。
  function arch(x,y,z,r,t,d,yaw=0){
    const shape=new T.Shape();
    shape.absarc(0,0,r+t,0,Math.PI,false);
    shape.absarc(0,0,r,Math.PI,0,true);
    shape.closePath();
    put(new T.ExtrudeGeometry(shape,{depth:d,curveSegments:12,bevelEnabled:false})
      .translate(0,0,-d/2),gold,x,y,z,0,yaw)
  }
  slab(0,-1.1,-196,200,2,220,mid);
  slab(0,-.1,-196,20,.2,220,road);
  for(const z of [-120,-156,-236,-280])slab(0,-.1,z,194,.16,10,pale);
  for(const s of [-1,1]){
    slab(s*9,.01,-131,.28,.02,90,gold);
    for(let j=0;j<6;j++){
      const z=-104-11*j;
      post(s*12,0,z,.67,5.2,blue);
      lathe(s*12,5.04,z,[[1,0],[.78,.28],[.47,.43]],gold,12);
      lamps.push([s*12,6.03,z,.77])
    }
    for(const z of [-88,-304]){
      slab(s*54,5,z,92,10,4,mid);
      slab(s*54,10,z,92,.55,4.7,pale);
      turret(s*96,z,.77);
      turret(s*12,z,.68);
    }
    slab(s*98,5,-196,4,10,212,mid);
    slab(s*98,10,-196,4.6,.55,212,pale);
    for(let i=1;i<12;i++){
      slab(s*98,5,-88-18*i,5,10,1.6,pale);
      for(const z of [-88,-304])slab(s*8*i,5,z,1.6,10,5,pale)
    }
  }
  for(const z of [-88,-304])arch(0,9,z,8,1.5,4);
  // 三道并列宝阶，两段各 64 米，共用半路平台。
  for(const [z0,y0,drop] of [[50,48,22],[-22,26,26]]){
    for(let i=0;i<128;i++){
      const z=z0-(i+.5)*.5,y=y0-drop*(i+1)/128;
      for(const s of [-1,0,1])slab(s*5,y-.55,z,5,1.1,.5,s===0?pale:road);
      for(const x of [-7.35,-2.5,2.5,7.35])slab(x,y-.1,z,.24,.42,.5,gold)
    }
  }
  slab(0,25.5,-18,24,1,8,pale);
  batch('city',.06,.81);

  // 空心主殿。外缘 60 × 44，五开间，三进深。正面中轴留空。
  slab(0,2,-200,60,4,44,white,.36);
  slab(0,4,-200,60,.5,44,gold);
  for(let i=0;i<24;i++){
    const h=4.25*(i+1)/24;
    slab(0,h/2,-166.25-i*.5,21,h,.5,pale)
  }
  for(const s of [-1,1]){
    for(let i=-5;i<=5;i+=2)post(i*5.5,4.25,-200+18*s,1.15,14,blue);
    for(let i=-5;i<=5;i+=2){
      const x=i*5.5,z=-200+18*s;
      lathe(x,4.24,z,[[1.6,0],[1.6,.29],[1.15,.62],[1,.87]],gold,12);
      lathe(x,11.54,z,[[.93,0],[1.12,.28],[1.12,.68],[.94,.86]],gold,12);
      lamps.push([x,13.47,z+s*1.04,.42])
    }
    for(let i=-2;i<=2;i++)arch(i*11,12,-200+18*s,4.65,.92,1.55);
    for(const dz of [-6,6])post(s*27.5,4.25,-200+dz,1.15,14,blue);
    for(const dz of [-12,0,12])arch(s*27.5,12,-200+dz,5.1,.93,1.55,Math.PI/2);
    slab(s*25,10.8,-201,.6,13.1,30,blue);
  }
  slab(0,10.8,-215,50,13.1,.6,blue);
  // 师子座只留空座体量。
  slab(0,4.9,-204,10,1.3,6,gold,.3);
  slab(0,5.95,-204,8,.8,5,pale,.2);
  slab(0,8,-206,8,4,.7,gold,.22);
  slab(0,18.25,-200,60,1,44,gold);
  roof(0,19,-200,30,22,7,blue);
  lathe(0,20,-200,[[16,0],[16,5],[16.5,5.4],[16,6],[15,6.3],[15,7],[0,7]],gold,48);
  lathe(0,27,-200,[[15,0],[14.5,1.8],[13.4,3.6],[11,5.5],[8,7],[4,8],[0,8.4]],blue,48);
  lathe(0,35,-200,[[3,0],[3,.6],[1.4,1],[1,2],[1.5,2.6],[0,4.7]],gold,32);
  for(const s of [-1,1]){
    for(const [x,z,w,h,d] of [[63,-115,29,16,24],[82,-172,21,15,24],[66,-214,34,24,32],[47,-263,41,23,32],[81,-274,17,14,18]])
      pavilion(s*x,z,w,h,d,2);
    for(let j=0;j<4;j++)pavilion(s*(15+20*j),-293,15,12+j%2*3,12,1);
    for(const z of [-127,-201,-258])turret(93*s,z,.56);
  }
  batch('palaces',.16,.56);
  for(let i=0;i<3;i++)for(let j=0;j<16;j++){
    const a=(j+.35*i)*A/16;
    if(cos(a)>.72)continue;
    const r=[198,293,397][i]+12*sin(j*8),x=r*sin(a),z=-200+r*cos(a),k=.65+.1*i+.09*cos(3*j);
    lathe(x,-36,z,[[40*k,0],[33*k,28],[32*k,36],[0,36]],deep,12);
    pavilion(x,z,38*k,39*k,31*k,2);
    for(const s of [-1,1])turret(x+s*25*k,z,k)
  }
  batch('horizon',0,.75);
  for(const z of [-88,-304])for(const x of [-12,12])
    lamps.push([x,21.57,z,.8]);
  for(const [x,y,z,r] of lamps)put(new T.SphereGeometry(r,12,8),white,x,y,z);
  batch('pearls',0,.28);
  const root=finish();root.position.y=-48;
  const pearls=root.getObjectByName('pearls');
  pearls.material.emissive.setHex(0xffdd8c);
  pearls.material.emissiveIntensity=2.3;
  pearls.castShadow=false;
  // 同批相机朝向光晕，不需全屏泛光或逐灯阴影。
  const P=[],offset=[];
  for(const [x,y,z,r] of lamps){
    for(const [u,v] of [[-1,-1],[1,-1],[1,1],[-1,-1],[1,1],[-1,1]]){
      P.push(x,y,z);offset.push(u,v,4.2*r)
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(P,3));
  g.setAttribute('offset',new T.Float32BufferAttribute(offset,3));
  const glow=new T.Mesh(g,new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`attribute vec3 offset;varying vec2 uvGlow;varying float fade;
      void main(){vec4 p=modelViewMatrix*vec4(position,1.);
        uvGlow=offset.xy;p.xy+=uvGlow*offset.z;
        fade=exp(-.00001849*p.z*p.z);gl_Position=projectionMatrix*p;}`,
    fragmentShader:`varying vec2 uvGlow;varying float fade;
      void main(){float r=length(uvGlow);
        gl_FragColor=vec4(1.,.78,.34,fade*.72*pow(max(0.,1.-r),3.));}`
  }));
  glow.name='glow';root.add(glow);
  return root
}

