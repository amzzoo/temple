import {decorate} from './detail.js';
// 小样共用几何批处理。米、Y 轴向上，+Z 为正面。无需下载纹理。
export function workshop(T,seed=733){
  const root=new T.Group(),P=[],N=[],C=[],U=[],V=new T.Vector3(),up=new T.Vector3(0,1,0);
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const {sin,cos,PI}=Math,A=PI*2;
  const gold=0xe8a63b,lite=0xffdf8e,blue=0x183764,jade=0x087478,red=0xb52c41,ivory=0xf7e3bc,silver=0xd0ebf6;
  function put(g,c,x,y,z,tilt=0,yaw=0,roll=0){
    const local=g.attributes.position,pattern=[];
    if(g.userData.design){
      const [w,h]=g.userData.design;
      for(let i=0;i<local.count;i++)pattern.push(local.getX(i)/w,h?local.getY(i)/h*.5+.5:local.getZ(i)/w,1);
    }
    if(tilt)g.rotateX(tilt);if(roll)g.rotateZ(roll);if(yaw)g.rotateY(yaw);
    const {position:p,normal:n}=g.attributes,col=new T.Color(c);
    for(let i=0;i<(g.index?.count??p.count);i++){
      const j=g.index?g.index.getX(i):i;
      const X=x+p.getX(j),Y=y+p.getY(j),Z=z+p.getZ(j);
      const k=(.92+.08*n.getY(j)+.045*sin(6*X+5*Z+2*Y))*(1-.28*Math.exp(-Math.abs(Y)*4));
      U.push(pattern[3*j]??0,pattern[3*j+1]??0,pattern[3*j+2]??0);
      P.push(X,Y,Z);N.push(n.getX(j),n.getY(j),n.getZ(j));C.push(col.r*k,col.g*k,col.b*k);
    }
    g.dispose()
  }
  function batch(name,metal=.28,rough=.38){
    if(!P.length)return;
    const g=new T.BufferGeometry();
    for(const [k,a] of [['position',P],['normal',N],['color',C]]){g.setAttribute(k,new T.Float32BufferAttribute(a,3));a.length=0}
    const m=new T.MeshStandardMaterial({vertexColors:true,metalness:metal,roughness:rough,side:T.DoubleSide});
    if(['silver','lotus','silk'].includes(name)){
      g.setAttribute('pattern',new T.Float32BufferAttribute(U,3));decorate(m,name)
    }
    U.length=0;
    const obj=new T.Mesh(g,m);obj.name=name;obj.receiveShadow=obj.castShadow=true;root.add(obj);
  }
  function box(x,y,z,w,h,d,c,b=0,a=0){
    if(!b)return put(new T.BoxGeometry(w,h,d),c,x,y,z,0,a);
    b=Math.min(b,w*.24,h*.24,d*.24);
    const u=w/2-b,v=h/2-b,s=new T.Shape();
    s.moveTo(-u,-v);s.lineTo(u,-v);s.lineTo(u,v);s.lineTo(-u,v);s.closePath();
    put(new T.ExtrudeGeometry(s,{depth:d-2*b,bevelSize:b,bevelThickness:b,bevelSegments:1}).translate(0,0,b-d/2),c,x,y,z,0,a)
  }
  function lathe(x,y,z,p,c,n=16){const g=new T.LatheGeometry(p.map(([a,b])=>new T.Vector2(a,b)),n);g.userData.design=[Math.max(...p.map(q=>q[0])),0];put(g,c,x,y,z)}
  function rod(a,b,r,t,c,n=8){
    V.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]);
    const g=new T.CylinderGeometry(t,r,V.length(),n,1,true);
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(up,V.normalize()));
    put(g,c,...a.map((q,i)=>(q+b[i])*.5))
  }
  function gem(x,y,z,r,c){put(new T.OctahedronGeometry(r),c,x,y,z)}
  function leaf(x,y,z,w,h,d,c,t,a,n=6){
    const g=new T.SphereGeometry(1,n,4).scale(w,h,d);
    if(n===5){
      g.userData.design=[w,h];
      const p=g.attributes.position;
      for(let i=0;i<p.count;i++){
        const y=p.getY(i)/h;
        p.setX(i,p.getX(i)*(1-.32*y));p.setZ(i,p.getZ(i)+d*(.4*y*y+.42*(p.getX(i)/w)**2));
      }
      g.computeVertexNormals();
    }
    put(g,c,x,y,z,t,a)
  }
  function lotus(x,y,z,r,c,n=10){
    for(let k=0;k<2;k++)for(let j=0;j<n;j++){
      const a=(j+.5*k)*A/n,q=(.51-.24*k)*r;
      leaf(x+q*sin(a),y+r*(.24+.19*k),z+q*cos(a),r*.194,r*.51,r*.081,c,1.11-.56*k,a,5);
    }
    gem(x,y+r*.49,z,r*.29,lite)
  }
  // 同一批次合并接触影。避免改写宿主的 shadowMap 配置。
  function shadow(x,z,w,d,y=.014,opacity=.52){
    const a=[x,y,z],b=[];
    for(let i=0;i<=20;i++)b.push([x+w*sin(i*A/20),y,z+d*cos(i*A/20)]);
    for(let i=0;i<20;i++){P.push(...a,...b[i],...b[i+1]);C.push(opacity,0,0)}
  }
  function finish(){
    if(P.length){
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('weight',new T.Float32BufferAttribute(C,1));
      const m=new T.ShaderMaterial({side:T.DoubleSide,transparent:true,depthWrite:false,
        vertexShader:'attribute float weight; varying float v; void main(){v=weight; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader:'varying float v;void main(){gl_FragColor=vec4(.09,.05,.11,v*v*1.6);}'});
      root.add(new T.Mesh(g,m))
    }
    root.userData.dispose=()=>{root.removeFromParent();for(const m of root.children){m.geometry.dispose();m.material.dispose()}};
    return root
  }
  return {put,box,lathe,rod,gem,leaf,lotus,batch,shadow,finish,rand,A,sin,cos,gold,lite,blue,jade,red,ivory,silver};
}
