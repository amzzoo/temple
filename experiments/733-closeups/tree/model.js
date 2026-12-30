import {workshop} from '../kit.js';
export const views={front:[0,5,17,0,5,0,44],eye:[0,1.18,9,0,5,0,67],side:[11,7,12,0,5,0,44],detail:[2,5.9,6.2,1,6.4,1,37]};
export function build(T,far=false){
  const {put,lathe,rod,gem,batch,shadow,finish,rand,A,sin,cos,gold,lite,jade,silver}=workshop(T);
  lathe(0,0,0,far?[[.66,0],[.22,4],[.02,9]]:[[.9,0],[.53,.66],[.36,2.3],[.29,4.1],[.16,7.6],[.03,10.2]],gold,far?5:16);
  if(!far)for(let j=0;j<9;j++){
    const a=j*A/9;rod([0,1.65,0],[1.45*sin(a),.04,1.45*cos(a)],.35,.038,gold,7)
  }
  const sprays=[];
  for(let i=0;i<(far?10:18);i++){
    const t=i/(far?10:18),a=i*2.4,r=4.2*(1-t**2),y=4.7+5.5*t;
    const p=[r*.66*sin(a),y-.91,r*.66*cos(a)],q=[r*sin(a),y,r*cos(a)];
    if(far){
      rod([0,y-2,0],q,.19,.08,gold,3);
      put(new T.IcosahedronGeometry(1).scale(2.05,1.01,1.97),i%2?silver:0x89bece,...q);
      continue
    }
    rod([0,y-2.04,0],p,.21*(1-.7*t),.107,lite,7);rod(p,q,.114,.046,gold,6);
    for(let j=0;j<6;j++){
      const b=A*j/6+a,tip=[q[0]+sin(b)*1.04,q[1]+.6*rand(),q[2]+cos(b)*1.04];
      rod(q,tip,.048,.017,gold,4);sprays.push(tip);
      if(j%3===0){
        rod(tip,[tip[0],tip[1]-.57,tip[2]],.019,.011,gold,4);
        put(new T.OctahedronGeometry(1).scale(.162,.28,.162),jade,tip[0],tip[1]-.65,tip[2]);
      }
    }
  }
  batch('gold',.55,.29);
  for(const [x,y,z] of sprays){
    for(let i=0;i<11;i++){
      const flower=i>7,a=i*2.4,w=flower?.14:.23,h=flower?.39:.71+rand()*.39;
      const p=[0,0,0],l=[-w,.06,h*.44],r=[w,.06,h*.44],v=[0,.17,h*.45],t=[0,-.075,h];
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute([p,l,v,p,v,r,v,l,t,v,t,r].flat(),3));
      g.computeVertexNormals();g.userData.design=[w,h];g.rotateX(-Math.PI/2);
      put(g,flower?0x1386af:[silver,0x8bc2cb,0xf8fcff][i%3],x,y,z,Math.PI/2+(flower?-1.05:rand()-.63),a)
    }
  }
  batch('silver',.41,.28);
  if(!far){shadow(0,0,2.2,2.2);shadow(.7,0,5.7,4,.012,.34)}
  return finish()
}
