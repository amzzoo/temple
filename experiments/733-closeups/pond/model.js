import {workshop} from '../kit.js';
export const views={front:[0,6.5,14,0,.45,0,39],eye:[-1.6,1.18,5,0,.64,-3,57],side:[9,7,9,0,0,0,47],detail:[1.5,1.8,3,.65,.16,.22,42]};
export function build(T){
  const {put,box,lathe,rod,gem,leaf,lotus,batch,shadow,finish,rand,A,sin,cos,gold,lite,blue,jade,red,ivory,silver}=workshop(T);
  // 北岸阶陛与西岸转角。
  box(0,.58,-4,10,1.16,2,ivory,.065);box(-4.3,.58,1,1.4,1.16,8,ivory,.065);
  for(const [h,c] of [[.43,blue],[.56,gold],[.91,jade],[1.09,gold]]){
    box(0,h,-3.01,10,.093,.13,c,.02);box(-3.61,h,1,.13,.093,8,c,.02)
  }
  for(let i=0;i<6;i++){
    const z=-3.04+i*.42,y=1.12-.156*i;
    box(.4,y/2,z,3.6,y,.49,ivory,.038);box(.4,y-.061,z+.24,3.57,.052,.036,gold)
  }
  const rail=(x,z,d)=>{
    for(let i=0;i<=4;i++){
      const u=x+(d?0:i*1.91),v=z+(d?i*1.91:0);
      if(d||i===4||i===1||i===3){
        lathe(u,1.16,v,[[.22,0],[.21,.1],[.12,.21],[.089,.86],[.16,1],[0,1.1]],gold,10);
        gem(u,2.31,v,.19,jade)
      }
      if(i===4||!d&&(i===1||i===2))continue;
      for(const y of [1.37,2.01])rod([u,y,v],[u+(d?0:1.91),y,v+(d?1.91:0)],.056,.056,silver);
      for(let k=1;k<7;k++){
        const a=u+(d?0:k*.278),b=v+(d?k*.278:0);
        rod([a,1.37,b],[a,2.01,b],.029,.029,gold,6);gem(a,1.69,b,.099,blue)
      }
    }
  };
  rail(-3.95,-3.52,true);rail(-3.95,-3.52,false);
  for(const x of [-1.45,2.25]){
    rod([x,1.92,-3.08],[x,.97,-.72],.068,.068,lite);
    for(let i=0;i<4;i++){
      const y=1.94-.31*i,z=-3.08+i*.79;
      rod([x,y-.95,z],[x,y,z],.07,.07,gold);gem(x,y+.09,z,.12,jade)
    }
  }
  batch('bank');
  const water=new T.PlaneGeometry(8.6,8,40,36).rotateX(-Math.PI/2);
  const p=water.attributes.position;
  for(let i=0;i<p.count;i++)p.setY(i,.016*sin(p.getX(i)*8+cos(p.getZ(i)*6))+.011*sin(15*p.getZ(i)+3*p.getX(i)));
  water.computeVertexNormals();put(water,0x228e9c,.7,.265,1);batch('water',.46,.17);
  for(let i=0;i<30;i++){
    const x=-3+7.3*rand(),z=.04+4.3*rand(),r=.13+rand()*.29;
    leaf(x,.308,z,r,.021,r*.84,i%2?jade:0x508e68,0,i,9);
  }
  const blooms=[[-2,.26],[-.76,1.74],[.77,.52],[2.86,1.95],[3.81,-1.27],[-2.51,3.38],[1.1,3.74],[3.64,3.65]];
  blooms.forEach(([x,z],i)=>{
    const y=.43+.19*(i%3);
    rod([x,.25,z],[x,y,z],.025,.02,jade);
    lotus(x,y,z,i<4?.56:.41,[0x4878ed,0xffbd30,0xe22c53,0xfffaf2][i%4],12);
    for(const r of [.5,.63])put(new T.TorusGeometry(r,.008,3,28),silver,x,.291,z,Math.PI/2)
  });
  batch('lotus',.1,.42);
  blooms.forEach(([x,z])=>shadow(x,z,.88,.72,.294));
  return finish()
}
