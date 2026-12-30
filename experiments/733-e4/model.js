import {workshop} from './kit.js';
export const views={
 entry:[0,-44.5,-180,0,-36,-214,50],seat:[0,-44.5,-200,0,-40,-214,50],
 back:[0,-40,-212,0,-42,-170,50],ceiling:[0,-44.5,-198,0,-21,-201,50]
};
export function light(T,s){
 s.background=new T.Color(0x0b4468);s.fog=new T.FogExp2(0x236287,.012);
 s.add(new T.HemisphereLight(0xe3faff,0xc6acbe,1.45));
 const sun=new T.DirectionalLight(0xffebc8,1.58);sun.position.set(6,12,14);s.add(sun);
 for(const [x,y,z,c,p] of [[0,12,-5,0xffd784,240],[0,16,3,0x8eedff,380],[-18,9,-4,0x36cbff,200],[18,9,-4,0x36cbff,200]]){
   const l=new T.PointLight(c,p,32);l.position.set(x,y-46.5,z-200);s.add(l)
 }
}
export function build(T){
 const {box,put,lathe,rod,gem,leaf,batch,finish,A,sin,cos}=workshop(T);
 const gold=0xffbd49,cream=0xffedb7,blue=0x12458f,ink=0x0a2046,jade=0x119692,red=0xbb3929;
 const pearls=[];
 function ring(x,y,z,r,t,c,n=32){
   put(new T.TorusGeometry(r,t,5,n),c,x,y,z,Math.PI/2)
 }
 function swag(a,b,drop,n){
   function pt(i){const t=i/n;return a.map((v,k)=>v+(b[k]-v)*t-(k===1?drop*4*t*(1-t):0))}
   for(let i=0;i<n;i++){
     rod(pt(i),pt(i+1),.05,.05,gold,5);
     gem(...pt(i),.145,i%2?cream:jade)
   }
   const [x,y,z]=pt(n/2);
   rod([x,y,z],[x,y-.69,z],.033,.033,gold,5);
   pearls.push([x,y-.82,z,.24])
 }
 box(0,-.21,0,52,.4,36,ink);
 for(let i=-6;i<=6;i++)for(let j=-4;j<=4;j++)
   box(4*i,-.055,4*j,3.98,.11,3.98,(i+j)%2?0x35668a:0x396b8e);
 for(const s of [-1,1]){
   for(const x of [4.7,5,20])box(s*x,.012,0,.085,.02,36,gold);
   box(25.95*s,3,0,.1,6,36,blue);box(25.95*s,15,0,.1,2,36,blue);
   for(let z=-17;z<=17;z+=2)box(25.86*s,10,z,.16,8,.13,gold)
 }
 box(0,11,-18.2,52,22,.4,ink);
 for(let i=-12;i<=12;i++)box(i*2,10,-17.91,.12,20,.13,blue);
 for(const r of [2.55,3.92,4.12])ring(0,.028,2,r,.037,gold);
 for(let i=0;i<16;i++){
   const a=i*A/16;
   leaf(3.24*sin(a),.025,2+3.24*cos(a),.39,.014,.63,jade,0,a,5)
 }
 batch('floor',.2,.36);
 for(const x of [-24,-12,12,24])for(const z of [-16,-6,6,16]){
   lathe(x,0,z,[[1.36,0],[1.36,.46],[1.04,.7],[.75,1.42],[.66,16.4],[1.38,18],[1.53,18.4]],blue,16);
   for(const [y,r] of [[.48,1.34],[1.25,.94],[15.85,.79],[17.8,1.42]])
     lathe(x,y,z,[[r,0],[r,.26]],gold,12);
   box(x,18.55,z,3.6,.59,3.6,gold);
   box(x,19.15,z,4.6,.66,4.6,blue);
   pearls.push([x,15.26,z+.79,.34])
 }
 for(const z of [-16,-6,6,16]){
   for(const [a,b] of [[-24,-12],[-12,0],[0,12],[12,24]]){
    if(Math.abs(z)===6 && (a===0||b===0))continue;
    box((a+b)/2,20,z,12,1.28,1.6,0x81402d);
   for(const y of [19.4,20.6])box((a+b)/2,y,z,12,.21,1.82,gold);
   swag([a,19.28,z],[b,19.28,z],2.7,12)
   }
 }
 for(const x of [-24,-12,12,24])box(x,20,0,1.5,1.62,36,gold);
 // 中央藻井留空，上下两道横梁在井口两边收住。
 box(0,26.2,0,52,.4,36,ink);
 for(const s of [-1,1]){
   box(18*s,21,0,16,.45,36,blue);
   box(0,21,14*s,20,.45,8,blue);
   for(let i=-4;i<=4;i++)box(18*s,20.74,i*4,16,.1,.13,gold)
 }
 // 柱间交叉金网，留出回望的中央开口。
 for(const s of [-1,1])for(const z of [-16,16]){
   for(let i=0;i<6;i++)for(let j=0;j<3;j++){
     const x=s*(12+2*i),y=13+2*j;
     for(const f of [-1,1])rod([x,y+1+f,z],[x+2*s,y+1-f,z],.046,.046,gold,5);
     gem(x+s,y+1,z,.18,jade)
   }
 }
 batch('structure',.28,.35);
 for(let k=0;k<5;k++){
   const r=10-k*1.34,y=20.94+k;
   lathe(0,y,0,[[r,0],[r,.78],[r-1.34,1]],k%2?blue:jade,16);
   ring(0,y,0,r,.14,gold,16);
   for(let j=0;j<16;j++){
     const a=j*A/16;
     rod([r*sin(a),y,r*cos(a)],[(r-1.34)*sin(a),y+.98,(r-1.34)*cos(a)],.12,.09,gold,6);
     gem(r*sin(a),y-.15,r*cos(a),.26,cream)
   }
 }
 for(let j=0;j<16;j++){
   const a=j*A/16;
   leaf(2*sin(a),25.41,2*cos(a),.49,.55,1.45,j%2?gold:cream,0,a,6);
   const point=t=>[8.85*sin(t),21,8.85*cos(t)];
   swag(point(a),point(a+A/16),.77,6)
 }
 pearls.push([0,24.6,0,1.16]);
 batch('canopy',.24,.44);
 function throne(x,y,z,k){
   const slab=(h,w,d,t,c,offset=0)=>box(x,y+h*k,z+offset*k,w*k,t*k,d*k,c,.075*k);
   slab(.24,4,3,.48,gold);
   slab(.74,3.54,2.74,.54,blue);
   slab(1.13,3.94,3,.25,gold);
   slab(1.4,3.62,2.79,.35,red);
   slab(1.64,3.55,2.67,.16,cream);
   slab(2.61,3.37,.36,2.4,gold,-1.25);
   slab(2.65,3.08,.08,2,blue,-1.46);
   for(let j=-2;j<=2;j++){
     const X=x+j*.54*k;
     for(const s of [-1,1]){
       rod([X,y+3.32*k,z-1.54*k],[X+s*.27*k,y+2.65*k,z-1.54*k],.039*k,.039*k,gold,5);
       rod([X,y+1.98*k,z-1.54*k],[X+s*.27*k,y+2.65*k,z-1.54*k],.039*k,.039*k,gold,5)
     }
     gem(X,y+2.65*k,z-1.56*k,.14*k,jade)
   }
   slab(2.62,3.08,.4,2.05,red,-1.19);
   for(const s of [-1,1]){
     box(x+s*1.64*k,y+1.92*k,z,.31*k,.49*k,2.56*k,gold,.075*k);
     gem(x+s*1.52*k,y+3.95*k,z-1.24*k,.25*k,jade)
   }
   for(const s of [-1,1]){
     const X=x+s*1.64*k;
     for(let j=-2;j<=2;j++)gem(X,y+1.94*k,z+j*.49*k,.125*k,jade);
     gem(X,y+1.92*k,z+1.3*k,.143*k,jade)
   }
   if(k>1.5){
     for(let i=-6;i<=6;i++){
       const X=x+i*.24*k;
       box(X,y+3.75*k,z-.97*k,.125*k,.125*k,.07*k,i%2?jade:blue);
       box(X,y+.83*k,z+1.39*k,.16*k,.21*k,.06*k,gold)
     }
     for(let i=0;i<16;i++){
       const a=A*i/16;
       put(new T.SphereGeometry(1,8,5).scale(.106*k,.36*k,.06*k),i%2?gold:cream,
         x-.45*k*sin(a),y+(2.8+.45*cos(a))*k,z-.93*k,0,0,a)
     }
     gem(x,y+2.8*k,z-.83*k,.22*k,jade);
     for(const s of [-1,1]){
       for(let j=0;j<5;j++)box(x+s*(.94+.12*j)*k,y+2.7*k,z-.96*k,.04*k,1.42*k,.04*k,gold);
       for(const t of [-1,1])box(x+s*1.19*k,y+(2.7+.71*t)*k,z-.96*k,.54*k,.04*k,.04*k,gold)
     }
   }
   for(let j=-3;j<=3;j++){
     const w=.27*k,h=(1.13-.04*Math.abs(j))*k,X=x+j*w;
     const cloth=new T.PlaneGeometry(w,h,6,5),p=cloth.attributes.position;
     for(let i=0;i<p.count;i++){
       const u=p.getX(i)/w,v=p.getY(i)/h;
       p.setZ(i,k*(.034*cos(u*A)+.05*(.5-v)));
       p.setY(i,p.getY(i)-k*.035*cos(u*3.14)*(.5-v))
     }
     cloth.computeVertexNormals();put(cloth,j%3?red:0xe09934,X,y+1.04*k,z+1.56*k);
     for(const level of [.61,1.4])box(X,y+level*k,z+1.64*k,w,.035*k,.027*k,cream);
     gem(X,y+1.04*k,z+1.65*k,.098*k,j%3?gold:jade)
     gem(X,y+.44*k,z+1.59*k,.09*k,cream);
     if(k>1.5)for(let l=-2;l<=2;l++){
       const a=X+l*.047*k;
       rod([a,y+.48*k,z+1.58*k],[a,y+.24*k,z+1.59*k],.013,.022,gold,5)
     }
   }
 }
 for(let i=0;i<16;i++){
   const h=(i+1)*.1875;
   box(0,h/2,-5.18-i*.36,8,h,.36,cream);
   box(0,h,-5.03-i*.36,8,.035,.085,gold)
 }
 // 南口外只延伸平台和灯列，供原机位回望。
 box(0,-.31,32,51,.57,28,blue);
 for(const s of [-1,1]){
   for(let i=0;i<5;i++){
     const z=20+i*5;
     lathe(s*8,0,z,[[.72,0],[.44,.38],[.29,3],[.67,3.44]],gold,10);
     pearls.push([s*8,3.82,z,.51])
   }
   for(const z of [-11.1,-17.2]){
     for(let i=0;i<6;i++){
       const x=s*(4.3+.85*i);
       box(x,3.81,z,.12,1.54,.12,gold);
       gem(x,4.63,z,.19,i%2?jade:red)
     }
     for(const y of [3.51,4.32])box(s*6.4,y,z,4.56,.14,.14,cream)
   }
 }
 box(0,1.5,-14.36,18,3,7.2,blue);
 box(0,3,-14.36,18,.15,7.2,gold);
 throne(0,3.075,-14.85,1.85);
 for(const s of [-1,1]){
   for(let k=0;k<2;k++){
     const x=s*(8.6+k*8.2),y=1.32-k*.68;
     box(x,y/2,.7,5.6,y,21,blue);
     box(x,y,.7,5.7,.11,21,gold);
     for(let j=0;j<4;j++)throne(x,y+.06,-7+j*5.08,1.02-.2*k);
     const b=x+s*2.65;
     for(const h of [.52,1.31])box(b,y+h,.7,.16,.17,21,gold);
     for(let i=0;i<=10;i++){
       box(b,y+.77,-9.8+i*2.1,.17,1.56,.17,cream);
       gem(b,y+1.64,-9.8+i*2.1,.23,[jade,red,blue,cream,gold,0xad7fc7,0xff945a][i%7])
     }
   }
   for(const x of [6,9])swag([s*x,17,-16],[s*(x-3),17,-16],1.24,8)
 }
 for(let j=-8;j<=8;j++){
   const x=.66*j;
   box(x,12.73,-17.45,.6,5.4-.21*Math.abs(j),.23,j%2?red:0x942236);
   gem(x,10.03+.105*Math.abs(j),-17.46,.32,gold)
 }
 box(0,15.5,-17.41,12,.26,.47,gold);
 batch('seats',.14,.49);
 for(const [x,y,z,r] of pearls)put(new T.SphereGeometry(r,8,5),cream,x,y,z);
 batch('pearls');
 const root=finish();root.position.set(0,-46.5,-200);
 const m=root.getObjectByName('pearls').material;
 m.emissive.setHex(0xffebae);m.emissiveIntensity=2;
 return root
}
