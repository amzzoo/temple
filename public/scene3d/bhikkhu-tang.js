// 静山寺 · 唐式比丘（#785）怎么画：身体和衣是一整个网格，颜色、法线在贴图里（法线照站姿的方向存，和别的比丘的布一样）。走路、动作、影子、远近、下载的次序都在 bhikkhu.js，和别的比丘共用。
// 档由 art/figures/tang-monk/ 做；模型从 Tripo 来，见那里的 README。tone、robe、skirt 在这里是乘在贴图上的深浅（1 = 照原样），face：{ young, old 换成另外两个人（bhikkhu-face.js）, width 脸宽窄, long 脸长短 }。
import * as T from '../vendor/three.module.min.js';
import { AGE, BEND, NOISE } from './bhikkhu-face.js';

export const PARTS = ['tang.bin', 'tang.webp', 'tang-folds.webp'], PARTS_NEAR = ['tang-near.bin', 'tang-near.webp', 'tang-near-folds.webp'];
export function tangGeometry(g, count) {
  const o = new T.InstancedBufferGeometry(); o.setIndex(new T.BufferAttribute(g.index, 1)); o.setAttribute('position', new T.BufferAttribute(g.position, 3)); o.setAttribute('uv', new T.BufferAttribute(g.uv, 2)); o.setAttribute('bone', new T.BufferAttribute(g.bone, 4)); o.setAttribute('weight', new T.BufferAttribute(g.weight, 4)); o.setAttribute('share', new T.BufferAttribute(g.share, 2, true)); o.computeVertexNormals();
  const who = new T.InstancedBufferAttribute(new Float32Array(count), 1); who.setUsage(T.DynamicDrawUsage); o.setAttribute('who', who); o.instanceCount = 0; return o;
}
// row：贴图里取一行的那个函式；more：骨头后面的第几格放这一位的颜色
export function tangMaterial(shared, { colour, folds }, row, more, fine) {
  const m = new T.MeshStandardMaterial({ map: colour, roughness: .82, metalness: 0, side: T.DoubleSide }); m.name = 'bhikkhu-tang';
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, shared, { folds: { value: folds } });
    s.vertexShader = `attribute vec4 bone, weight; attribute vec2 share; attribute float who; ${row}
varying vec3 vR0, vR1, vR2, vX; varying vec2 vShare; flat varying float vWho; ${BEND}
` + s.vertexShader.replace('#include <beginnormal_vertex>', `vec4 k0=vec4(0.), k1=vec4(0.), k2=vec4(0.);
for(int i=0;i<4;i++){ float w=weight[i]/63.; if(w>0.){ int b=int(bone[i]+.5)*3; k0+=row(b,who)*w; k1+=row(b+1,who)*w; k2+=row(b+2,who)*w; } }
vX=position; vShare=share; vWho=who; vec4 mien=row(${more},who); vec3 moved=bend(position,mien); vR0=k0.xyz; vR1=k1.xyz; vR2=k2.xyz;
if(position.y>1.44&&dot(mien,mien)>0.){ const vec2 e=vec2(.002,0.); vec3 a=bend(position+e.xyy,mien)-moved, b=bend(position+e.yxy,mien)-moved, c=bend(position+e.yyx,mien)-moved; mat3 turned=mat3(cross(b,c),cross(c,a),cross(a,b))*2.5e5; vR0=vR0*turned; vR1=vR1*turned; vR2=vR2*turned; } // 脸推过以后，贴图里的法线跟着转
 vec3 objectNormal=vec3(dot(vR0,normal),dot(vR1,normal),dot(vR2,normal));`).replace('#include <begin_vertex>', `vec4 still=vec4(moved,1.); vec3 transformed=vec3(dot(k0,still),dot(k1,still),dot(k2,still));`);
    s.fragmentShader = (fine ? '#define FINE\n' : '') + `${row} uniform sampler2D folds; uniform vec3 bounce; varying vec3 vR0, vR1, vR2, vX; varying vec2 vShare; flat varying float vWho; ${NOISE}
${AGE}
` + s.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
vec4 mine=row(${more + 1},vWho), wrap=row(${more + 2},vWho); if(mine.w<.999&&fract(52.98*fract(dot(floor(gl_FragCoord.xy),vec2(.0671,.00584))))>=mine.w) discard; float bSun=wrap.w, bSkin=clamp(vShare.x*1.3-.15,0.,1.);
vec3 low=row(${more + 3},vWho).rgb; low=mix(vec3(dot(low,vec3(.4,.4,.2))),low,smoothstep(.17,.21,vX.y)); // 鞋袜不跟着裙染色
diffuseColor.rgb*=mix(mix(low,wrap.rgb,vShare.y),mine.rgb,bSkin); if(bSkin>.2) diffuseColor.rgb=mix(diffuseColor.rgb,aged(diffuseColor.rgb,vX,row(${more},vWho),length(fwidth(vX))*.7),bSkin);
#ifdef FINE
{ float px=length(fwidth(vX))*.7, k=clamp(1.5-px/.0007,0.,1.)*(1.-bSkin); if(k>0.) diffuseColor.rgb*=1.+.13*k*sin(vX.y*2600.)*sin((abs(vX.x)+vX.z)*2100.); } // 近看有经纬
#endif`).replace('#include <normal_fragment_maps>', `{ vec3 b=texture2D(folds,vMapUv).xyz*2.-1.+bAge; normal=normalize((viewMatrix*vec4(dot(vR0,b),dot(vR1,b),dot(vR2,b),0.)).xyz); if(${fine ? '!gl_FrontFacing' : 'dot(normal,vViewPosition)<0.'}) normal=-normal; nonPerturbedNormal=normal; }`) // 粗档的裙褶叠在一起，照看的人那一面算，不然一块亮一块暗
     
      .replace('#include <aomap_fragment>', `reflectedLight.directDiffuse*=bSun; reflectedLight.directSpecular*=bSun*bSkin*.7; reflectedLight.indirectSpecular*=.3+.5*bSkin; { float rim=(1.-bSkin)*pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.)*.25; reflectedLight.indirectDiffuse*=1.35+rim; reflectedLight.indirectDiffuse+=diffuseColor.rgb*bounce*(.7-.3*dot(normal,(viewMatrix*vec4(0.,1.,0.,0.)).xyz)); }`);
  };
  m.customProgramCacheKey = () => 'bhikkhu-tang' + (fine ? 'F' : ''); return m;
}
