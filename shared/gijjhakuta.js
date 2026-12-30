// #730 灵鹫山草图，北为 -Z。米数、折返点与平台位置均属设计。
export const GIJJHAKUTA_ID='gijjhakuta';
// [x,z,高度,半宽]，第 7 至 8 点之间穿过石室。末段放宽为脊顶。
export const path=[
  [-32,52,0,2.4],[-19,40,4,2.1],[25,32,10,2.1],[34,22,13,2.5],
  [26,12,16,2.2],[-25,4,23,2.1],[-34,-7,26,2.5],[-24,-19,29,2.1],
  [19,-27,35,2.1],[30,-38,38,2.3],[18,-49,41,2.4],[11,-49,41,5],[-15,-49,41,5],
];
const unit=(x,z)=>{const d=Math.hypot(x,z);return [x/d,z/d]};
const dirs=path.slice(1).map(([x,z],i)=>unit(x-path[i][0],z-path[i][1]));
export const edges=path.map(([x,z,y,w],i)=>{
  const a=dirs[i-1]||dirs[0],b=dirs[i]||a;
  const [u,v]=unit(a[0]+b[0],a[1]+b[1]),m=1/(u*a[0]+v*a[1]);
  return [x,z,y,w,-v*m,u*m];
});
export function at(i,t,s=0){
  const a=edges[i],b=edges[i+1];
  return [0,1].map(k=>(1-t)*(a[k]+s*a[3]*a[4+k])+t*(b[k]+s*b[3]*b[4+k]));
}
export const steps=path.slice(1).map((p,i)=>Math.round((p[2]-path[i][2])/.16));
// 横截面共用斜接角。反解所在梯段的进度，避免内弯错台。
export function station(x,z){
  let best=Infinity,seg=0,u=0;
  for(let i=0;i<dirs.length;i++){
    const [a,b]=path[i],dx=path[i+1][0]-a,dz=path[i+1][1]-b;
    const t=Math.max(0,Math.min(1,((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz)));
    const d=Math.hypot(x-a-dx*t,z-b-dz*t);
    if(d<best){best=d;seg=i;u=t}
  }
  return {seg,u,d:best,y:path[seg][2]+u*(path[seg+1][2]-path[seg][2])};
}
export function elevation(x,z){
  for(let i=0;i<steps.length;i++){
    const a=edges[i],b=edges[i+1],cross=p=>(x-p[0])*p[5]-(z-p[1])*p[4];
    if(cross(a)<-1e-7||cross(b)>1e-7)continue;
    const [dx,dz]=dirs[i];
    if(Math.abs((x-a[0])*dz-(z-a[1])*dx)>Math.max(a[3],b[3])+.1)continue;
    const n=steps[i]; if(!n)return a[2];
    let l=0,r=n;
    while(l+1<r){
      const j=(l+r)>>1,t=j/n,[px,pz]=at(i,t);
      if((x-px)*(a[5]*a[3]*(1-t)+b[5]*b[3]*t)-(z-pz)*(a[4]*a[3]*(1-t)+b[4]*b[3]*t)>=0)l=j;
      else r=j;
    }
    return a[2]+(l+.5)*(b[2]-a[2])/n;
  }
  return station(x,z).y;
}
export function buildGijjhakuta(){
  const side=s=>edges.map(([x,z,,w,u,v])=>[x+s*(w-.18)*u,z+s*(w-.18)*v]);
  return {map:GIJJHAKUTA_ID,walk:[...side(1),...side(-1).reverse()],spawn:{x:-27.6,z:47.9,r:.65},
    // 山脚尽头回竹林精舍，没有牌子；yaw：刚到时朝着上山的路看
    objects:{toBamboo:{x:-31.8,z:51.8,hw:1.6,hd:1.6,to:'bamboo',edge:true,yaw:-.83}},arrive:{bamboo:{x:-27.6,z:47.9,r:.65}},blocks:{},regions:{},courts:0,zones:{}};
}
