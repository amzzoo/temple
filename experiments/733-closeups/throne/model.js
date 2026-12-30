import {workshop} from '../kit.js';
export const views={front:[0,7,35,0,9,0,49],eye:[0,1.18,15,0,5,0,58],side:[17,10,18,0,5,0,49],detail:[5.46,1.15,2.5,5,.26,1.27,52]};
export function build(T){
  const {put,box,lathe,rod,gem,leaf,lotus,batch,shadow,finish,A,sin,cos,gold,lite,blue,jade,red,ivory,silver}=workshop(T);
  const column=-3.67;
  lathe(0,0,column,[[2.1,0],[2.1,.52],[1.4,1.2],[1,2.1],[.96,25.5],[1.32,27],[2.31,28],[2.31,29],[.8,30.2],[0,30.2]],blue,32);
  for(let i=0;i<16;i++){
    const a=A*i/16;
    rod([sin(a),1.47,column+cos(a)],[sin(a),26,column+cos(a)],.095,.062,jade);
  }
  for(const h of [2,9.6,10.4,16,22,25.6]){
    lathe(0,h,column,[[.94,-.35],[1.18,-.21],[1.23,0],[1.18,.21],[.94,.35]],gold,24);
    for(let j=0;j<12;j++)gem(1.21*sin(j*A/12),h,column+1.21*cos(j*A/12),.18,silver)
  }
  for(let j=0;j<20;j++){
    const a=j*A/20;
    leaf(1.88*sin(a),27.7,column+1.88*cos(a),.38,1.68,.24,lite,.68,a)
  }
  // 座背独立金轮，后移中柱以免遮住轮廓。
  for(const [r,c] of [[3.24,gold],[3.02,red],[2.88,lite],[2.32,gold]])
    put(new T.TorusGeometry(r,.099,6,48),c,0,5.04,-1.76);
  put(new T.CylinderGeometry(2.94,2.94,.29,48),red,0,5.04,-1.84,Math.PI/2);
  for(let i=0;i<32;i++){
    const a=i*A/32;
    put(new T.SphereGeometry(1,7,4).scale(.21,.68,.13),i%2?gold:lite,1.57*sin(a),5.04+1.57*cos(a),-1.63,0,0,-a);
    gem(2.61*sin(a),5.04+2.61*cos(a),-1.56,.196,i%2?jade:ivory);
    leaf(2.66*sin(a),1.01,2.66*cos(a),.26,.78,.18,i%2?lite:gold,.46,a)
  }
  gem(0,5.04,-1.31,.95,jade);
  lathe(0,0,0,[[3.25,0],[3.25,.28],[2.65,.46],[2.58,1.23],[3,1.68],[3,1.89],[0,1.89]],blue,40);
  for(const y of [.27,1.8])lathe(0,y,0,[[2.5,-.09],[3.21,-.08],[3.25,0],[3.21,.08],[2.5,.1]],lite,40);
  for(const s of [-1,1]){
    box(2.35*s,2.5,0,.53,1.35,3.12,gold,.11);box(2.35*s,3.21,0,.66,.24,3.25,jade,.09);
    lotus(2.35*s,3.32,1.38,.53,lite,8)
  }
  batch('metal',.48,.33);
  const seats=[[0,1.89,0,2.51]];
  for(const x of [-8.5,-5,5,8.5])seats.push([x,0,.65,1.38]);
  for(const [x,y,z,r] of seats){
    const k=y?.52:.28;
    lathe(x,y,z,[[0,0],[r*.87,0],[r*.98,k*.21],[r,k*.5],[r*.98,k*.79],[r*.9,k],[r*.56,k*1.12],[0,k*1.04]],y?red:0xab5948,32);
    put(new T.TorusGeometry(r,.036,6,36),lite,x,y+k*.49,z,Math.PI/2);
  }
  batch('silk',.13,.61);
  for(const [x,y,z,r] of seats)shadow(x,z,y?4.8:2.1,y?4.8:2.1);
  shadow(0,column,2.6,2.6);return finish()
}
