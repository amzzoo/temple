import {workshop} from './kit.js';
export const views={
 front:[2.12,1.48,5.97,0,1.62,0,40],detail:[.53,1.35,1.51,0,1.29,.59,43],
 rim:[-.74,.39,1.55,0,1.06,.28,52]
};
export function light(T,s,r){
 s.background=new T.Color(0xc8d3d0);s.fog=new T.FogExp2(0xd2d6c6,.055);
 const floor=new T.Mesh(new T.PlaneGeometry(80,80),new T.MeshStandardMaterial({color:0xa89a80}));
 floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;s.add(floor);
 const sun=new T.DirectionalLight(0xffebc9,2.84);sun.position.set(-5,6,3);
 s.add(sun,new T.HemisphereLight(0xe2f1ff,0xffdbbf,1.42));
 if(r){
   r.shadowMap.enabled=true;r.shadowMap.type=T.PCFShadowMap;
   sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);
   Object.assign(sun.shadow.camera,{left:-3,right:3,top:4,bottom:-2,near:1,far:18});
   sun.shadow.normalBias=.004;sun.shadow.bias=-.00008
 }
}
export function build(T){
 const {put,box,lathe,rod,batch,finish,cos,sin,A}=workshop(T);
 const wood=0x68402b,dark=0x462d21,iron=0x514b45,edge=0x75665a;
 for(const s of [-1,1]){
   const x=s*1.14;
   box(x,.092,0,.55,.18,1.91,0x988b77,.035);
   box(x,.293,0,.32,.24,1.84,wood,.022);
   box(x,1.777,0,.266,2.89,.266,wood,.012);
   for(const f of [-1,1]){
     put(new T.BoxGeometry(.145,.164,1.02),wood,x,.751,f*.436,f*.87);
     rod([x,.712,f*.124],[x,.712,f*.154],.038,.038,dark,8)
   }
   box(x,2.92,0,.38,.162,.35,dark,.009);
   box(x,3.266,0,.162,.14,.17,wood,.008);
   put(new T.BoxGeometry(.167,.85,.165),wood,s*.846,2.65,0,0,0,s*.785)
 }
 box(0,3.114,0,3.03,.265,.288,wood,.015);
 batch('stand',0,.86);
 // 连续外壁、唇边和内腔。轮廓及壁厚均为设计。
 const shell=[[.691,.84],[.703,.851],[.703,.893],[.682,.912],[.657,1.02],
 [.638,1.17],[.606,1.67],[.592,1.98],[.581,2.111],[.554,2.21],[.496,2.285],
 [.39,2.348],[.234,2.39],[.106,2.403],[0,2.403]];
 lathe(0,0,0,shell.concat([[0,2.327],[.22,2.312],[.36,2.277],[.45,2.22],
 [.51,2.122],[.538,1.96],[.555,1.67],[.589,1.17],[.61,1],[.633,.84],[.691,.84]]),iron,48);
 for(const [y,r] of [[1.013,.664],[1.054,.658],[1.99,.598],[2.028,.596],[2.131,.582]]){
   put(new T.TorusGeometry(r,.008,5,48),edge,0,y,0,Math.PI/2)
 }
 for(const a of [.68,.68+Math.PI]){
   for(let i=1;i<shell.length-1;i++){
     const at=([r,y])=>[r*sin(a),y,r*cos(a)];
     rod(at(shell[i-1]),at(shell[i]),.006,.006,edge,5)
   }
 }
 for(const s of [-1,1]){
   const disc=(r,d,z,c)=>put(new T.CylinderGeometry(r,r,d,32),c,0,1.32,z*s,Math.PI/2);
   disc(.163,.069,.626,iron);disc(.119,.028,.665,edge);disc(.092,.022,.683,iron);
   put(new T.TorusGeometry(.142,.011,6,32),edge,0,1.32,.662*s)
 }
 lathe(0,2.386,0,[[.21,0],[.183,.045],[.09,.061],[0,.061]],edge,24);
 put(new T.TorusGeometry(.161,.045,8,28),iron,0,2.44,0);
 // 环扣在钟钮内穿过，两脚跨梁。
 for(const f of [-1,1]){
   box(0,2.96,.16*f,.08,.61,.035,iron);
   box(0,2.655,.118*f,.08,.042,.11,edge)
 }
 box(0,3.27,0,.08,.036,.354,iron);
 box(0,2.542,0,.068,.035,.203,iron);
 for(const f of [-1,1])box(0,2.59,f*.084,.068,.139,.035,iron);
 batch('cast-iron',.36,.69);
 const root=finish(),m=root.getObjectByName('cast-iron').material;
 // 物体空间的多尺度锈斑，连续跨越钟腹接缝，无外部贴图。
 m.onBeforeCompile=shader=>{
   shader.vertexShader='varying vec3 castP;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ncastP=position;');
   shader.fragmentShader=`varying vec3 castP;
    float hashRust(vec3 p){
      p=fract(p*.1031);p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);
    }
    float rustField(vec3 p){
      vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
      vec3 a=vec3(1.,0.,0.),b=a.yxz,c=a.yzx;
      return mix(mix(mix(hashRust(i),hashRust(i+a),f.x),mix(hashRust(i+b),hashRust(i+b+a),f.x),f.y),
        mix(mix(hashRust(i+c),hashRust(i+c+a),f.x),mix(hashRust(i+c+b),hashRust(i+c+b+a),f.x),f.y),f.z);
    }
    `+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec3 p=castP*vec3(8.,6.,8.);
      float grain=rustField(p*48.);
      float rust=smoothstep(.51,.69,.49*rustField(p)+.27*rustField(p*4.)+.14*rustField(p*15.)+.1*grain);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.285,.074,.019),rust)*(.54+.86*grain);
    `).replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.98,rust);')
     .replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\nmetalnessFactor*=1.-rust;')
 };
 return root
}
