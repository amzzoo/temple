import {workshop} from '../kit.js';
export const views={front:[0,24,71,0,17,-6,47],eye:[0,1.18,23,0,13,-8,69],side:[51,32,48,0,14,-6,52],detail:[-9,22,18,-8,20,0,58]};
export function build(T){
  const {put,rod,leaf,batch,shadow,finish,rand,A,sin,cos,gold,lite,blue,jade,ivory,silver}=workshop(T);
  const escarp=x=>-6+1.9*sin(x*.38)+.64*cos(x*1.24);
  function grid(w,h,fn,c){
    const v=[],ix=[];
    for(let j=0;j<=h;j++)for(let i=0;i<=w;i++){
      v.push(...fn(i/w,j/h));
      const n=j*(w+1)+i;
      if(i*j)ix.push(n-w-2,n-w-1,n,n,n-1,n-w-2)
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.setIndex(ix);g.computeVertexNormals();put(g,c,0,0,0)
  }
  grid(95,38,(u,v)=>{
    const x=u*60-30,y=v*39;
    return [x,y,escarp(x)-v*1.5+(1-v)*(sin(x*.84+y*.21)*.64+.26*rand())*sin(u*3.14159265)]
  },0x3b6078);
  // 剖段后缘收到 -30 米，另两侧保留切口供拼接。
  grid(95,14,(u,v)=>{
    const x=u*60-30;
    return [x,39+v*(1.2*cos(x*.41)+1.3*rand()),(escarp(x)-1.5)*(1-v)-30*v]
  },0x3b6078);
  for(const side of [-1,1])grid(9,16,(u,v)=>{
    const x=side*30;
    return [x,v*39,(escarp(x)-v*1.5)*(1-u)-30*u]
  },0x324e64);
  // 节理成束，保留折面，底部较深。
  for(let j=0;j<47;j++){
    const x=-28+j*1.22,z=escarp(x),r=.83+1.17*rand(),h=13+rand()*25;
    grid(7,7,(u,v)=>{
      const f=(.91+.14*rand())*(1-.38*v)*r;
      return [Math.max(-30,Math.min(30,x+f*sin(u*A))),h*v+.4*rand(),z+f*cos(u*A)+.64*sin(v*4)]
    },[0x446b7f,0x35627a,0x527789,0x4c7986][j%4]);
  }
  for(let i=0;i<128;i++){
    const x=rand()*56-28,r=rand()*1.35+.44;
    put(new T.DodecahedronGeometry(r).scale(1,rand()*2+.49,1),0x426576,x,1.4,escarp(x)+rand()*5,.4,x)
  }
  batch('rock',.18,.68);
  const beach=x=>4+.93*cos(x*.45)+1.36*sin(x*.23);
  grid(65,12,(u,v)=>{const x=60*u-30;return [x,.1+2.5*v+.065*rand(),beach(x)-18*v]},0xeac065);
  for(let i=0;i<42;i++){
    const x=rand()*55-27.5,z=escarp(x)+2,h=3.8+rand()*3;
    rod([x,1,z],[x,h,z],.18,.11,gold,6);
    for(let j=0;j<3;j++)leaf(x+cos(j*2)*.73,h+.46*j,z+sin(j*2)*.73,1.05,.66,1,0x598974,.15,x)
  }
  batch('strand',.22,.53);
  grid(72,42,(u,v)=>{const x=u*60-30,z=v*30;return [x,.29+.052*sin(z*4+x*.46)+.065*cos(1.5*z+sin(x)),z]},0x067994);
  for(let j=0;j<5;j++)
    grid(100,1,(u,v)=>{const x=u*60-30,z=beach(x)+j*1.19+.29*sin(x+j)+v*(.14+.13*sin(x*2));return [x,.443+.022*v,z]},j%2?0x60c7c9:silver);
  batch('sea',.34,.2);
  // 三层交错的云带。用预生成透明度代替球壳，保留山体穿插和正确的深度测试。
  const root=finish(),p=[],u=[],indices=[];
  for(let j=0;j<3;j++)for(let i=0;i<16;i++){
    const x=(i-7.5)*3.12+rand(),z=escarp(x)+4+2.5*j,y=19+2.4*sin(.16*x+.48*j)+.09*x+rand()*3.6;
    const r=2.7+3.2*rand(),h=.94+rand()*3.68,k=p.length/3;
    for(const [a,b] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
      p.push(x+a*r,y+b*h,z+b*h*.37+a*r*.29*sin(i+j));
      u.push(.5+.5*a*(i%2?1:-1),.5+.5*b);
    }
    indices.push(k,k+1,k+2,k,k+2,k+3)
  }
  const size=128,pix=new Uint8Array(4*size*size);
  const lobes=Array.from({length:26},()=>[rand()*1.22-.61,rand()*.76-.38,.15+.24*rand()]);
  for(let j=0;j<size;j++)for(let i=0;i<size;i++){
    const x=i/64-1,y=j/64-1;
    let rho=0;
    for(const [a,b,r] of lobes)rho+=Math.exp(-2*((x-a)**2+(y-b)**2)/(r*r));
    const edge=Math.max(0,1-x*x-y*y);
    pix.set([255,255,255,Math.min(182,138*Math.sqrt(rho)*edge**.66)],4*(i+j*size))
  }
  const tex=new T.DataTexture(pix,size,size);tex.magFilter=T.LinearFilter;
  tex.minFilter=T.LinearMipmapLinearFilter;tex.generateMipmaps=true;tex.needsUpdate=true;
  const g=new T.BufferGeometry();g.setIndex(indices);
  g.setAttribute('position',new T.Float32BufferAttribute(p,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(u,2));
  const m=new T.MeshBasicMaterial({map:tex,transparent:true,opacity:.49,depthWrite:false,side:T.DoubleSide,color:0xfff7f0});
  m.forceSinglePass=true;m.addEventListener('dispose',()=>tex.dispose());
  const clouds=new T.Mesh(g,m);clouds.name='cloud';root.add(clouds);
  return root
}
