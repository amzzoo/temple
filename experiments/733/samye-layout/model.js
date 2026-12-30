import {workshop} from '../kit.js';
// 相机 XYZ、注视点 XYZ、垂直视角。俯视图北在上。
export const views={
  plan:[0,175,.01,0,0,0,48],front:[59,5,0,0,11,0,49],
  eye:[39,1.18,-4,12,9,0,60],side:[74,51,79,0,5,0,57],
  detail:[46,7,30,29,8,28,54],
};
export const towers=[
  {key:'NE',x:30,z:-29,color:0x256758},
  {key:'SE',x:30,z:29,color:0xfbf5db},
  {key:'SW',x:-30,z:29,color:0xb44b37},
  {key:'NW',x:-30,z:-29,color:0x343038},
];
export function build(T,low=false){
  const {box,put,rod,lathe,gem,shadow,finish,batch,rand,A,sin,cos,gold,lite}=workshop(T);
  const lime=0xf1e4cc,earth=0xb69d7b,red=0x932e22,wood=0x502522,dark=0x28212a,trim=0x205255;
  // 局部坐标在完成时整体旋转，沿 +z 看出东门。
  const plate=(x,y,z,w,d,h,c)=>box(x,y,z,w,h,d,c,.055);
  put(new T.CylinderGeometry(1,1,.18,96).scale(59,1,69),earth,0,.09,0);
  put(new T.CylinderGeometry(1,1,.14,96).scale(65,1,74),0xb99b64,0,.07,0);
  for(let i=-8;i<=8;i++){
    for(let j=-8;j<=8;j++){
      const x=i*5.8,z=j*6.6;
      if((x/54)**2+(z/62)**2<1)
        box(x,.191,z,5.78,.024,6.58,[0xcdb794,0xc7af8c,0xd2bfa4][Math.floor(rand()*3)]);
    }
  }
  for(let i=-10;i<=10;i++){
    box(0,.214,i*6.08,7.8,.02,6.03,lime);
    box(i*5.24,.231,0,5.19,.02,7.8,lime);
  }
  for(const s of [-1,1]){
    box(0,.225,s*29,90,.03,4,0xd8c5a6);box(30*s,.246,0,4,.03,98,0xd8c5a6)
  }
  const arc=t=>[56*sin(t),65*cos(t)];
  for(let i=0;i<120;i++){
    if(i%30===0||i%30===29)continue;
    const [x,z]=arc(i*A/120),[u,v]=arc((i+1)*A/120),a=Math.atan2(z-v,u-x),w=Math.hypot(x-u,z-v);
    box((x+u)/2,1.52,(v+z)/2,w+.05,2.72,1,lime,0,a);
    box((x+u)/2,2.92,(v+z)/2,w+.04,.28,1.22,red,0,a);
    lathe(x,3,z,[[.49,0],[.51,.44],[.26,.75],[.12,.8],[0,1.41]],lime,low?5:8);
  }
  for(let j=0;j<4;j++){
    const a=j*A/4,[x,z]=arc(a);
    for(const k of [-1,1])box(x+k*3.22*cos(a),2.47,z-k*3.22*sin(a),1.41,4.55,2.8,red,.08,a);
    box(x,4.88,z,8.8,.64,3.56,dark,.09,a);
    box(x,5.46,z,7.9,.64,2.86,lime,.06,a)
  }
  batch('enclosure',.015,.88);
  function facade(w,d,y,h,n,c){
    plate(0,y+h/2,0,w,d,h,c);
    for(const [off,height,b,shade]of [[.52,.8,.39,red],[.98,.19,.7,dark],[.06,.14,.92,gold]])
      plate(0,y+h-off,0,w+b,d+b,height,shade);
    for(let side=0;side<4;side++){
      const a=side*A/4,l=side%2?d:w,v=(side%2?w:d)/2;
      const wall=(x,u,f,W,H,D,col)=>box(x*cos(a)+(v+f)*sin(a),y+u,(v+f)*cos(a)-x*sin(a),W,H,D,col,0,a);
      for(let j=0;j<n;j++){
        const x=l*((j+.5)/n-.5);
        if(!side&&!x&&y<3)continue;
        wall(x,h*.46,.08,2.27,2.84,.19,dark);
        wall(x,h*.46,.19,1.65,2.36,.09,wood);
        wall(x,h*.46,.25,1.32,1.92,.06,0x162435);
        wall(x,h*.46+1.49,.18,2.61,.23,.61,red);
        wall(x,h*.46-1.44,.16,2.48,.21,.44,lime);
        if(!low){
          wall(x,h*.46,.3,.078,1.93,.05,lite);
          wall(x,h*.46+.39,.3,1.34,.081,.05,lite);
          wall(x,h-.54,.32,.52,.4,.28,gold)
        }
      }
    }
  }
  plate(0,.64,0,39,35,.89,0x937962);
  facade(36,32,1.08,6.5,9,lime);facade(31,26,7.58,6.2,7,red);facade(23,19,13.78,5.7,5,lime);
  for(let j=0;j<6;j++)plate(0,.61-.07*j,17.7+j*.63,10,.65,.94-.14*j,0xd6bc93);
  box(0,3.51,16.28,6.5,4.86,.73,wood,.14);
  for(const s of [-1,1]){
    box(s*1.44,3.38,16.7,2.84,4.44,.15,red,.055);
    for(let k=0;k<4;k++)box(s*1.44,1.69+k*1.13,16.8,2.81,.09,.1,gold)
  }
  for(const x of [-7,-4,4,7]){
    rod([x,.24,19],[x,6.25,19],.33,.29,red,12);
    for(const y of [.68,5.49,5.86])box(x,y,19,1.17,.36,1.15,y<1?earth:trim,.07)
  }
  plate(0,6.31,18.95,17,6.08,.58,wood);
  plate(0,6.67,18.95,17.4,6.48,.24,gold);
  lathe(0,4.66,19,[[.62,0],[.46,.21],[.38,.92],[.15,1.08],[.08,1.42]],0x9c7137,16);
  batch('utse',.07,.73);
  function roof(x,y,z,w,d,h){
    // 曲面屋顶。逐层收分并提升翼角，脊线与瓦面分离。
    const pt=(t,k)=>{
      const i=Math.floor(t)%4,f=t-Math.floor(t),u=[-1,1,1,-1,-1],v=[-1,-1,1,1,-1];
      const a=u[i]+f*(u[i+1]-u[i]),b=v[i]+f*(v[i+1]-v[i]);
      return [x+a*w*(1-.58*k),y+h*(k*k*.56+k*.44)+.1*w*(1-k)*(a*b)**4,z+b*d*(1-.97*k)]
    };
    for(let i=0;i<4;i++)for(let j=0;j<16;j++){
      const t=i+j/16;
      for(let l=0;l<5;l++){
        const a=pt(t,l/5),b=pt(t+1/16,l/5),c=pt(t+1/16,(l+1)/5),e=pt(t,(l+1)/5);
        const g=new T.BufferGeometry();
        g.setAttribute('position',new T.Float32BufferAttribute([a,e,c,a,c,b].flat(),3));g.computeVertexNormals();
        put(g,j%2?gold:0xeaba58,0,0,0);
        if(j===0)rod(a,e,.108,.108,lite,6)
      }
      rod(pt(t,0),pt(t+1/16,0),.118,.118,wood,5)
    }
    rod([x-w*.47,y+h,z],[x+w*.47,y+h,z],.22,.22,gold,10);
    lathe(x,y+h,z,[[.44,0],[.56,.51],[.24,.89],[.32,1.16],[0,2.27]],lite,12)
  }
  roof(0,19.45,0,9.24,7.4,3.84);
  for(const s of [-1,1])roof(s*12.85,13.8,0,2.64,4.23,2.36);
  batch('gilt',.48,.27);
  for(const {x:z,z:s,key,color} of towers){
    const x=-s;
    for(let j=0;j<4;j++)plate(x,.61+j*.71,z,11-j*1.11,11-j*1.11,.75,j%2?color:lime);
    const k=key==='SW'?1.26:key==='NW'?.88:1;
    const spin=(points,c)=>lathe(x,3.02,z,points.map(([r,y])=>[r,y*k]),c,low?16:32);
    spin([[3.9,0],[3.9,.42],[3.35,.53],[3.3,1],[2.65,1.24],[3.22,2.61],[3.25,3.76],[2.99,4.53],[2.29,5.39],[1.31,5.96],[1.31,6.48],[0,6.48]],color);
    for(let i=0;i<13;i++){
      const r=1.33-i*.074,h=6.48+i*.303;
      spin([[r,h],[r+.12,h+.092],[r-.09,h+.28],[r-.08,h+.32]],i%2?gold:lite)
    }
    spin([[.37,10.36],[1.49,10.5],[.84,10.89],[.31,11.1],[.48,11.64],[0,12.62]],gold);
    for(const h of [.61,1.12,5.96])spin([[h>5?1.39:3.41,h],[h>5?1.39:3.41,h+.12]],gold);
    if(!low)for(let i=0;i<24;i++){
      const a=i*A/24;gem(x+3.18*sin(a),3.02+3.18*k,z+3.18*cos(a),.173,lite)
    }
  }
  batch('stupas',.13,.59);
  for(const {x,z} of towers)shadow(-z,x,10,10,.275,.65);
  for(let j=-3;j<=3;j++)shadow(j*5,0,10,25,.265,.46);
  const root=finish();root.rotation.y=A/4;return root
}
