// 静山寺 · 嵩岳寺塔的远景版（#763）。Codex 作的样件 E3，搬自 experiments/733-e3/model.js，提交 f5f76b6f0b5f79fb8ac986c710123234bba98abe；只改了引用的档名。
// 材质由 songyue-look.js 换成和近景同一套；换哪一个由 songyue-scene.js 每格照镜头的远近算。以下是原档。
// E3 · 与 E2 共用十二边形内切半径、标高、檐口收分。仅远景时无需创建近景网格。
import {H,R,base,courses} from './songyue-tower.js';

function atlas(T){
  // 依次为纯色、檐间窗、正门、壁龛及两种叠涩。用线性灰度乘顶点色。
  const data=new Uint8Array(128*1024*4).fill(255);
  for(let i=1;i<6;i++)for(let y=0;y<128;y++)for(let x=0;x<128;x++){
    const u=Math.abs((x+.5)/64-1),v=(y+.5)/128;
    let k=1;
    if(i===1){
      if((u<.205 && v<.61+.34*Math.sqrt(1-(u/.205)**2)) ||
        (Math.abs(u-.59)<.102 && v<.87 && v>.055))k=.1;
    }else if(i>=4){
      const row=v*(i===4?8:15);
      k=v>.9?1.19:(row%1<.35?.56:1.03);
    }else{
      const door=i===2,w=door?.558:.275,b=door?0:.639,h=door?.669:.784;
      const d=Math.hypot(u/w,Math.max(0,v-h)*(door?9.7:19.4));
      if(v>b&&d<1)k=.048;
      else if(v>b&&d<1.31)k=1.32;
      if(v>.87&&v<.95)k=1.28;
      if(v>.59&&v<.98&&u>.86)k=1.32;
      if(v<.59)k*=.91+.08*Math.sin(41*u+v*9)*Math.cos(v*18);
      if(!door&&v>.605&&v<.642)k=1.31;
    }
    const p=4*((128*i+y)*128+x);
    data.fill(Math.round(190*k),p,p+3)
  }
  const map=new T.DataTexture(data,128,1024);
  map.generateMipmaps=true;map.minFilter=T.LinearMipmapLinearFilter;
  map.anisotropy=4;map.magFilter=T.LinearFilter;map.needsUpdate=true;
  return map
}

export function build(T){
  const P=[],C=[],U=[],stone=0x977b60,trim=0xc49a70;
  function band(r,y,b,t,color,tile=0,n=12){
    const c=new T.Color(color).multiplyScalar(.91*255/190);
    const step=2*Math.PI/n,h=Math.tan(step/2);
    for(let j=0;j<n;j++){
      const a=j*step,s=Math.sin(a),f=Math.cos(a),row=tile===2&&j%3?3:tile;
      function vertex(x,v){
        const d=v?b:r;
        P.push(d*(s+x*h*f),v?t:y,d*(f-x*h*s));
        C.push(c.r,c.g,c.b);
        U.push(.5+.48*x,(row+.035+.93*v)/8)
      }
      vertex(-1,0);vertex(1,0);vertex(1,1);
      if(b){vertex(-1,0);vertex(1,1);vertex(-1,1)}
    }
  }
  band(6.28,0,6.28,.69,stone);
  band(6.28,.69,6.17,base,trim);
  band(6.17,base,R,base,stone);
  band(R,base,R,8.53,0xa8825d,2);
  let y=8.53,r=R;
  for(const [i,{wall,edge,lip}] of courses.entries()){
    const top=y+(lip-y)*(i?.35:.11);
    band(r,y,wall,top,0x745845,i?1:0);
    band(wall,top,edge,lip+.113,0xb48a65,i?4:5);
    band(edge,lip+.113,wall-.036,lip+.23,0x796550);
    y=lip+.23;r=wall-.036
  }
  band(r,y,0,y,stone);
  // 八边塔刹：缩减各层相轮内缘，保留七道外缘。
  let last=[1.54,0];
  function tip(radius,height,c){
    const scale=(H-y)/4.3;
    band(last[0],y+last[1]*scale,radius,y+height*scale,c,0,8);
    last=[radius,height]
  }
  tip(.62,1.28,stone);tip(.9,1.73,stone);
  for(let j=0;j<7;j++){
    tip(1.04-.09*j,1.99+.256*j,trim);
    tip(.23,2.10+.256*j,stone)
  }
  tip(.38,3.93,stone);tip(0,4.3,stone);
  const g=new T.BufferGeometry();
  for(const [k,a,n] of [['position',P,3],['color',C,3],['uv',U,2]])
    g.setAttribute(k,new T.Float32BufferAttribute(a,n));
  g.computeVertexNormals();
  const map=atlas(T),m=new T.MeshStandardMaterial({map,vertexColors:true,side:T.DoubleSide,roughness:.91});
  const root=new T.Group(),tower=new T.Mesh(g,m);
  tower.name='songyue-far';tower.castShadow=tower.receiveShadow=true;root.add(tower);
  root.userData.dispose=()=>{root.removeFromParent();map.dispose();g.dispose();m.dispose()};
  return root
}

// 可选过渡。near 与 far 必须是本塔独占的、尚未接入场景的实例。
export function pair(T,near,far=build(T)){
  const root=new T.Group(),fade={value:0};
  root.add(near,far);
  for(const obj of [near,far])for(const mesh of obj.children){
    const m=mesh.material,compile=m.onBeforeCompile,key=m.customProgramCacheKey();
    const test=obj===near?'noise < towerFade':'noise >= towerFade';
    m.customProgramCacheKey=()=>key+'-songyue-'+test;
    m.onBeforeCompile=(shader,renderer)=>{
      compile.call(m,shader,renderer);
      shader.uniforms.towerFade=fade;
      shader.fragmentShader='uniform float towerFade;\n'+shader.fragmentShader.replace(
        '#include <clipping_planes_fragment>',
        `#include <clipping_planes_fragment>
         float noise=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))));
         if(${test}) discard;`
      )
    };
    m.needsUpdate=true
  }
  // 静山寺改：过了 80 米（退回时 76 米）就在 0.3 秒里换完，不停在一半；meters 是 null：只画近塔（画影子的那一格）
  let want=0,t=null;
  const put=k=>{fade.value=k*k*(3-2*k);near.visible=k<1;far.visible=k>0;far.children[0].castShadow=!near.visible};
  root.userData.setDistance=(meters,dt=9)=>{
    if(meters===null)return put(0);
    want=meters>80?1:meters<76?0:want;
    const step=Math.max(0,dt)/.3;t=t===null?want:t+Math.max(-step,Math.min(step,want-t));put(t)
  };
  put(0);
  root.userData.dispose=()=>{root.removeFromParent();near.userData.dispose();far.userData.dispose()};
  return root
}
