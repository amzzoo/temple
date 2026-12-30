import {workshop} from '../kit.js';
export const views={front:[0,8,40,0,9.6,0,39],eye:[0,1.18,18,0,6,0,61],side:[26,15,28,0,8.6,0,47],detail:[5,13,16,0,13.5,6,56]};
export function build(T){
  const {put,box,lathe,rod,gem,leaf,lotus,batch,shadow,finish,rand,A,sin,cos,gold,lite,blue,jade,red,ivory,silver}=workshop(T);
  // 给四面廊柱保留 5 米中轴，台基总宽 22 米。
  for(const [y,w,d,h,c]of [[.16,22,17,.32,blue],[.39,21.9,16.9,.14,gold],[.69,21.3,16.4,.48,ivory],[1.06,21.7,16.8,.28,lite]])
    box(0,y,0,w,h,d,c,.055);
  for(let j=0;j<7;j++){
    const h=1.2*(7-j)/7;box(0,h/2,8.57+.41*j,5.48,h,.47,ivory,.035);
    box(0,h-.08,8.81+.41*j,5.38,.048,.025,gold)
  }
  // 背墙、内侧门屏和高座。
  box(0,4.68,-6.8,17,7,.45,blue,.16);
  for(const s of [-1,1]){
    box(s*6.1,4.5,-2,5.8,6.6,9.4,jade,.1);
    for(let i=-1;i<=1;i++){
      const x=s*(6.1+1.73*i);
      box(x,4.62,2.73,1.58,5.7,.21,gold,.08);
      box(x,4.62,2.88,1.36,5.4,.14,blue,.05);
      for(let j=0;j<5;j++)put(new T.BoxGeometry(.55,.55,.14),j%2?silver:lite,x,2.69+j*.96,2.99,0,0,Math.PI/4)
    }
  }
  lathe(0,1.2,-3,[[2,0],[2,.33],[1.5,.65],[1.94,1.21],[1.92,1.5],[0,1.5]],gold,28);
  put(new T.CylinderGeometry(2.62,2.62,.24,32),red,0,5,-5.8,Math.PI/2);
  for(let i=0;i<24;i++){
    const a=i*A/24;put(new T.SphereGeometry(1,6,4).scale(.22,1,.15),lite,1.58*sin(a),5+1.58*cos(a),-5.6,0,0,-a)
  }
  function column(x,z){
    lathe(x,1.2,z,[[.67,0],[.67,.35],[.49,.54],[.51,.8],[.37,1.04],[.33,5.6],[.54,5.93],[.66,6.5],[.8,6.8]],silver,16);
    for(const y of [1.66,2.35,6.78,7.24]){
      lathe(x,y,z,[[.34,-.16],[.56,-.09],[.58,.08],[.34,.16]],gold,12);
    }
    for(let i=0;i<8;i++){
      const a=i*A/8;
      rod([x+.36*sin(a),2.4,z+.36*cos(a)],[x+.335*sin(a),6.74,z+.335*cos(a)],.032,.032,gold,4)
    }
    box(x,7.83,z,1.52,.36,1.52,blue,.08)
  }
  for(const s of [-1,1]){
    for(const x of [-9.27,-6.19,-3.12,3.12,6.19,9.27])column(x,6.84*s);
    for(const z of [-3.42,0,3.42])column(9.27*s,z);
  }
  batch('halls',.31,.36);
  // 层叠檐带与三座筒拱。
  for(const [y,w,d,c]of [[8.1,20.6,15.6,blue],[8.35,21,16,gold],[8.6,21.3,16.3,jade],[8.85,22,17,lite],[9.1,21.7,16.7,blue]])
    box(0,y,0,w,.25,d,c,.06);
  for(const s of [-1,1])for(let i=-15;i<=15;i++){
    const x=i*.67;
    rod([x,8.62,s*7.97],[x,7.6+.18*cos(i),s*7.97],.028,.028,gold,4);
    gem(x,7.56+.18*cos(i),s*7.97,.18,i%3?lite:jade)
  }
  // 设计：以印度支提堂的筒拱和肋条为形式参考，不把石窟复刻到天界。
  function vault(x,z,k,depth,n){
    const y=9.18, r=4.4*k, spring=y+2.16*k;
    box(x,y+1.08*k,z,r*2,2.16*k,depth,blue,.12*k);
    put(new T.CylinderGeometry(r,r,depth,36,1,false,Math.PI/2,Math.PI),0x116571,x,spring,z,Math.PI/2);
    for(let j=0;j<=n;j++){
      const f=z-depth/2+j*depth/n;
      put(new T.TorusGeometry(r,.104*k,6,28,Math.PI),j===n||!j?lite:gold,x,spring,f);
    }
    for(const s of [-1,1]){
      box(x+s*r,spring,z,.38*k,.35*k,depth+.27,lite,.06*k);
      const f=z+s*(depth/2+.06*k);
      for(const [radius,c] of [[3.97,gold],[3.45,blue],[3.17,lite]]){
        put(new T.TorusGeometry(radius*k,.145*k,6,30,Math.PI),c,x,spring,f);
      }
      for(let j=-4;j<=4;j++){
        const u=.67*j*k,h=Math.sqrt(9.4*k*k-u*u);
        box(x+u,spring+(h-1.66*k)/2,f,.093*k,h+1.66*k,.13*k,0x572c22)
      }
      for(const rr of [1.73,1.84])put(new T.TorusGeometry(rr*k,.063*k,6,32),lite,x,spring+.49*k,f+s*.16*k);
      for(let j=0;j<12;j++){
        const t=j*A/12;
        put(new T.SphereGeometry(1,6,4).scale(.21*k,.76*k,.11*k),j%2?gold:ivory,
          x+.89*k*sin(t),spring+k*(.49+.89*cos(t)),f+s*.17*k,0,0,-t)
      }
      gem(x,spring+.49*k,f+s*.28*k,.41*k,red);
      box(x,spring-1.67*k,f,8.65*k,.32*k,.47*k,lite,.04*k);
      for(let i=0;i<13;i++){
        const a=(i+.5)*Math.PI/13;
        gem(x+3.7*k*cos(a),spring+3.7*k*sin(a),f+s*.13*k,.17*k,red)
      }
    }
    box(x,spring+r+.1*k,z,.54*k,.36*k,depth+.45*k,lite,.06*k);
  }
  vault(0,0,1.16,13,12);
  for(const s of [-1,1])vault(7.96*s,0,.54,11,7);
  // 轮辐在正脊之上独立成形。
  put(new T.TorusGeometry(1.22,.14,8,40),gold,0,18.37,5.69);
  for(let j=0;j<8;j++){
    const a=j*A/8;
    rod([0,18.37,5.69],[1.21*cos(a),18.37+1.21*sin(a),5.69],.089,.06,lite)
  }
  gem(0,18.37,5.69,.37,red);
  box(0,16.99,5.69,2.08,.61,.81,gold,.11);
  batch('roof',.43,.32);
  shadow(0,0,15,12);for(const s of [-1,1])for(const x of [-9.27,-6.19,-3.12,3.12,6.19,9.27])shadow(x,6.84*s,1.43,1.43,1.21);
  return finish()
}
