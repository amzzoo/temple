// #729 金城银门。T 为调用方的 THREE，米，Y 向上，原点在门洞中心地面。无需外部资源。
export function makeGate(T) {
  const root = new T.Group(), tau = Math.PI*2;
  const gold=0xe7ae51, light=0xffdc87, bronze=0x98602b, silver=0xe6f3fc, blue=0x19456a, jade=0x087d81, red=0xa33443;
  const pos=[], norm=[], col=[], uv=[];
  function put(g, color, x,y,z, rx=0,ry=0,rz=0) {
    g.rotateX(rx); g.rotateZ(rz); g.rotateY(ry); g.translate(x,y,z);
    const {position:p,normal:n,uv:u}=g.attributes, c=new T.Color(color);
    for(let j=0;j<(g.index?.count ?? p.count);j++){
      const i=g.index?g.index.getX(j):j;
      pos.push(p.getX(i),p.getY(i),p.getZ(i)); norm.push(n.getX(i),n.getY(i),n.getZ(i));
      col.push(c.r,c.g,c.b); uv.push(u?.getX(i)||0,u?.getY(i)||0);
    }
    g.dispose();
  }
  function flush(material){
    const g=new T.BufferGeometry();
    for(const [k,a,n] of [['position',pos,3],['normal',norm,3],['color',col,3],['uv',uv,2]]){
      g.setAttribute(k,new T.Float32BufferAttribute(a,n)); a.length=0;
    }
    const m=new T.Mesh(g,material); m.castShadow=m.receiveShadow=true; root.add(m);
  }
  function box(x,y,z,w,h,d,c,b=0) {
    if(!b)return put(new T.BoxGeometry(w,h,d),c,x,y,z);
    b=Math.min(b,w*.24,h*.24,d*.24);
    const a=w/2-b,t=h/2-b, s=new T.Shape();
    s.moveTo(-a,-t);s.lineTo(a,-t);s.lineTo(a,t);s.lineTo(-a,t);s.closePath();
    put(new T.ExtrudeGeometry(s,{depth:d-2*b,bevelSize:b,bevelThickness:b,bevelSegments:1}),c,x,y,z-d/2+b);
  }
  const turn=(x,y,z,p,c,n=12)=>put(new T.LatheGeometry(p.map(([r,h])=>new T.Vector2(r,h)),n),c,x,y,z);
  function jewel(x,y,z,r,c){ put(new T.OctahedronGeometry(r),c,x,y,z); }
  // 一幅嵌金莲花纹板，边缘烘入压暗；UV 只贴墙板和门楣。
  function panel(){
    const a=document.createElement('canvas');a.width=768;a.height=1536;
    const ctx=a.getContext('2d');ctx.translate(384,768);
    const grad=ctx.createLinearGradient(-384,0,384,0);
    ['#733d20','#d39845','#ffe09a','#d39845','#733d20'].forEach((c,i)=>grad.addColorStop(i/4,c));
    ctx.fillStyle=grad;ctx.fillRect(-384,-768,768,1536);
    function paint(fill,stroke='#ffdb87',w=7){ctx.fillStyle=fill;ctx.fill();ctx.lineWidth=w;ctx.strokeStyle=stroke;ctx.stroke()}
    for(let i=0;i<3;i++){
      ctx.save();ctx.scale(1-.062*i,1-.035*i);ctx.beginPath();ctx.moveTo(-324,670);ctx.lineTo(-324,-313);
      ctx.bezierCurveTo(-324,-527,-112,-482,0,-713);ctx.bezierCurveTo(112,-482,324,-527,324,-313);
      ctx.lineTo(324,670);ctx.closePath();paint(['#88441e','#df9c40','#064e61'][i]);ctx.restore();
    }
    ctx.save();ctx.clip(new Path2D('M-275 590V-330Q-275 -420 0 -594Q275 -420 275 -330V590Z'));
    for(let i=-19;i<20;i++){ctx.beginPath();ctx.moveTo(-300,i*77-300);ctx.lineTo(300,i*77+300);ctx.moveTo(-300,i*77+300);ctx.lineTo(300,i*77-300);ctx.strokeStyle='#328283';ctx.lineWidth=2;ctx.stroke()}
    ctx.restore();
    function flower(y,r,n){
      ctx.save();ctx.translate(0,y);ctx.scale(r,r);
      for(let k=0;k<3;k++){
        for(let j=0;j<n;j++){ctx.rotate(tau/n);ctx.beginPath();ctx.moveTo(0,-30);ctx.bezierCurveTo(-67,-100,-29,-175,0,-242);ctx.bezierCurveTo(29,-175,67,-100,0,-30);paint(['#268e92','#ecb487','#fff4cb'][k],'#f9d678',4)}
        ctx.rotate(Math.PI/n);ctx.scale(.68,.68);
      }
      ctx.beginPath();ctx.arc(0,0,120,0,tau);paint('#bf3945','#ffde83',22);ctx.restore()
    }
    for(const y of [-385,0,385])flower(y,y ? .49 : 1,12);
    const tex=new T.CanvasTexture(a);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;return tex;
  }
  const tex=panel();
  for(const s of [-1,1])for(const f of [-1,1])for(let j=0;j<4;j++){
    const x=s*(14.825+j*6.05);
    put(new T.PlaneGeometry(5.78,20.5),0xffffff,x,14.4,3.025*f,0,f<0?Math.PI:0);
  }
  for(const s of [-1,1])
    put(new T.PlaneGeometry(5.42,21.5),0xffffff,s*6.35,12.7,0,0,-s*Math.PI/2);
  flush(new T.MeshStandardMaterial({map:tex,bumpMap:tex,bumpScale:.21,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1,vertexColors:true,roughness:.48,metalness:.16}));
  for(const s of [-1,1]){
    for(const f of [-1,1])for(let j=0;j<4;j++){
      const u=s*(14.825+j*6.05);
      for(let i=0;i<22;i++){
        const a=Math.PI*i/22,b=Math.PI*(i+1)/22;
        const X=t=>2.7*Math.cos(t),Y=t=>20.3+3.95*Math.sin(t);
        const l=Math.hypot(X(b)-X(a),Y(b)-Y(a));
        put(new T.BoxGeometry(l+.026,.128,.23),light,u+(X(a)+X(b))/2,(Y(a)+Y(b))/2,3.085*f,0,0,Math.atan2(Y(b)-Y(a),X(b)-X(a)));
      }
      for(let k=-1;k<=1;k++){
        const y=14.42+5.14*k;
        put(new T.SphereGeometry(.32,12,8).scale(1,1.28,.65),j%2?jade:red,u,y,f*3.06);
        put(new T.TorusGeometry(.4,.074,6,16).scale(1,1.28,1),light,u,y,f*3.09);
      }
    }
    const x=21.35*s;
    box(x,15,0,30,30,6,gold,.12);
    for(const [y,h,d,c] of [[.36,.72,6.9,blue],[.94,.44,7,light],[2.1,1.9,6.25,bronze],[3.2,.42,6.7,gold],[3.55,.22,6.4,light],[25,.6,6.55,bronze],[25.5,.45,6.95,light],[27.7,.5,6.65,jade],[28.2,.47,7,light],[29.7,.55,6.9,gold]])
      box(x,y,0,30,h,d,c,.065);
    for(const f of [-1,1]){
      for(let i=0;i<5;i++)box(s*(11.8+i*6.05),14.35,f*3.12,.26,21,.28,light,.055);
      for(let i=0;i<12;i++){
        const u=s*(12.5+i*2);
        put(new T.BoxGeometry(.8,.8,.19),i%2?jade:blue,u,26.56,3.06*f,0,0,Math.PI/4);
        jewel(u,26.56,3.18*f,.28,light);
      }
      // 银门柱。束柱与莲瓣柱础留在净宽以外。
      for(const [off,r] of [[1.52,1.32],[3.89,.58]]){
        const u=s*(6.35+off),z=3*f;
        turn(u,0,z,[[r,0],[r,.55],[.86*r,.65],[r,1.1],[.76*r,1.7],[.7*r,3],[.7*r,21],[.86*r,23],[r,24.6],[r,25.5]],silver,20);
        for(const y of [1.55,3.25,21.25,23.25]){
          turn(u,y,z,[[r*.69,-.36],[r*.98,-.24],[r*1.04,0],[r*.98,.24],[r*.69,.36]],gold);
          turn(u,y,z,[[r*1.04,-.11],[r*1.08,0],[r*1.04,.11]],jade);
        }
        for(const y of [2.24,22.24]){
          for(let j=-5;j<=5;j++){
            const t=j*.3;
            put(new T.SphereGeometry(1,6,4).scale(.135*r,.53,.16*r),j%2?light:jade,u+.86*r*Math.sin(t),y,z+f*.86*r*Math.cos(t),0,f*t);
          }
        }
        for(let j=-3;j<=3;j++){
          const t=j*.44;
          put(new T.CylinderGeometry(.05,.065,17.4,6),light,u+.7*r*Math.sin(t),12.25,z+f*.7*r*Math.cos(t));
        }
      }
      for(let i=0;i<14;i++){
        const u=s*(7.6+i*2.14);
        box(u,30.89,2.66*f,.25,1.85,.25,gold);
        jewel(u,31.96,2.66*f,.31,silver)
      }
      for(const y of [30.4,31.36])box(x,y,2.66*f,30,.16,.17,silver);
    }
    // 墙顶楼阁
    for(const u of [s*10,s*31]){
      box(u,30.25,0,6,.5,6,blue,.1);
      for(let i=0;i<8;i++)turn(u+2.18*Math.sin(i*tau/8),30.5,2.18*Math.cos(i*tau/8),[[.21,0],[.15,.5],[.15,3.1],[.3,3.4]],silver,8);
      turn(u,33.9,0,[[0,0],[3.15,0],[3.3,.23],[3.22,.36],[0,.4]],gold,24);
      turn(u,34.25,0,[[3.18,0],[2.8,.38],[2,1.6],[.62,2.35],[0,2.5]],jade,24);
      turn(u,36.48,0,[[.82,0],[.61,.52],[.2,.61],[.4,1],[0,2.15]],light,16);
    }
  }
  box(0,27.74,0,12.71,4.52,6,silver,.09);
  for(const f of [-1,1]){
    box(0,27.7,f*3.12,13.1,3.8,.48,blue,.1);
    for(const y of [25.8,29.6])box(0,y,3.25*f,13.8,.32,.58,light,.07);
    for(let j=-5;j<=5;j++){
      const x=j*1.15;
      put(new T.BoxGeometry(.74,.74,.2),silver,x,27.7,3.42*f,0,0,Math.PI/4);
      jewel(x,27.7,3.62*f,.4,j?jade:red);
    }
    // 连续菱形网与珠串
    for(let j=0;j<30;j++)for(let k=0;k<2;k++)for(const q of [-1,1]){
      put(new T.BoxGeometry(.595,.034,.046),light,-6.09+j*.42,26.1+k*.42,3.77*f,0,0,q*Math.PI/4);
    }
    // 宝网和垂铃
    for(let j=0;j<6;j++)for(let i=0;i<=12;i++){
      const t=i/12,x=-6.3+2.1*(j+t),y=27.18-1.32*Math.sin(Math.PI*t);
      jewel(x,y,3.8*f,.105,i%2?light:silver);
      if(i===6)turn(x,y,3.8*f,[[.18,-.42],[.13,-.34],[.09,-.12],[0,0]],gold,8);
    }
    if(f>0){
      box(0,25.505,0,12.68,.09,5.9,blue);
      for(let i=-4;i<=4;i++)for(let j=-1;j<=1;j++){
        const x=1.4*i,z=1.8*j;
        put(new T.BoxGeometry(.94,.03,.94),light,x,25.445,z,0,Math.PI/4);
        put(new T.BoxGeometry(.7,.02,.7),jade,x,25.417,z,0,Math.PI/4);
      }
    }
  }
  // 留出天光的门顶莲冠
  turn(0,30,0,[[0,0],[5.7,0],[5.6,.4],[4.5,.68],[3.35,1.7],[0,1.8]],blue,32);
  for(let j=0;j<24;j++){
    const t=j*tau/24;
    put(new T.SphereGeometry(1,8,5).scale(.57,2.5,.51),j%2?light:silver,3.32*Math.sin(t),32.15,3.32*Math.cos(t),.73,t);
  }
  turn(0,31.45,0,[[2.1,0],[2.6,1.9],[2.38,3.2],[1.5,4.3],[0,4.9]],jade,32);
  turn(0,35.5,0,[[1.98,0],[1.6,.36],[.82,.73],[.52,1.3],[.94,1.58],[.7,2.05],[0,4.3]],light,24);
  const metal=new T.MeshStandardMaterial({vertexColors:true,roughness:.31,metalness:.38});
  metal.onBeforeCompile=s=>{
    s.vertexShader='varying vec3 gp;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ngp=position;');
    s.fragmentShader='varying vec3 gp;\n'+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      float ao=1.-.35*exp(-max(gp.y,0.)*.88)-.22*exp(-abs(gp.y-24.95));
      float silk=sin(17.*gp.y+sin(3.*gp.x)+sin(gp.z*9.))*sin(8.*gp.x+gp.z);
      diffuseColor.rgb*=ao*(.87+.085*silk+.16*sin(.8*gp.y+.2*gp.x))*(1.-.35*exp(-abs(gp.y-3.01)*3.));
    `);
  };
  flush(metal);
  // 两面墙共用一张透明软影，落在地坪上；方向光开启时仍可另投实时影。
  const shade=new T.ShaderMaterial({transparent:true,depthWrite:false,
    vertexShader:'varying vec2 p; void main(){p=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec2 p;
    void main(){
      vec2 q=abs(p);
      float d=length(max(vec2(abs(q.x-21.35)-15.,q.y-3.34),0.));
      float c=max(length(q-vec2(7.87,3.))-1.27,0.);
      float a=.39*exp(-min(c,d)*2.4)+.23*exp(-min(c,d)*.55);
      a+=.12*smoothstep(0.,5.,q.x)*exp(-d*.3);
      gl_FragColor=vec4(.12,.12,.22,a*smoothstep(0.,1.,min(46.-q.x,13.-q.y)));
    }`});
  const shadow=new T.Mesh(new T.PlaneGeometry(92,26).rotateX(-Math.PI/2),shade);
  shadow.position.y=.012;shadow.renderOrder=1;root.add(shadow);
  root.userData.dispose=()=>{tex.dispose();for(const m of root.children){m.material.dispose();m.geometry.dispose()}root.removeFromParent()};
  return root;
}
