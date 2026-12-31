// 静山寺 · 唐式比丘（#785）怎么画：身体和衣是一整个网格，颜色、法线在贴图里（法线照站姿的方向存，和别的比丘的布一样）。走路、动作、影子、远近、下载的次序都在 bhikkhu.js，和别的比丘共用。
// 档由 art/figures/tang-monk/ 做；模型从 Tripo 来，见那里的 README。tone、robe、skirt 在这里是乘在贴图上的深浅（1 = 照原样），face：{ young, old 换成另外两个人（bhikkhu-face.js）, width 脸宽窄, long 脸长短 }。
import * as T from '../vendor/three.module.min.js';
import { NECK } from './bhikkhu-data.js';
import { AGE, BEND, NOISE, TINT } from './bhikkhu-face.js';

export const PARTS = ['tang.bin', 'tang.webp', 'tang-folds.webp'], PARTS_NEAR = ['tang-near.bin', 'tang-near.webp', 'tang-near-folds.webp'], HEAD = ['south.bin', 'south.webp', 'south-folds.webp'], HEAD_NEAR = ['south-near.bin', 'south-near.webp', 'south-near-folds.webp'];
const CHEEK = '.56,.298,.173';                               // 贴图上脸颊的颜色（线性，head.py 印出来的）：头和身体的肤色才是同一个数
export const OVER = `(dot(vec2(1.,${NECK.slope}),P.yz)-${NECK.line})/${Math.hypot(1, NECK.slope).toFixed(5)}`; // 在接缝上面多高
export function tangGeometry(g, count) {
  const o = new T.InstancedBufferGeometry(); o.setIndex(new T.BufferAttribute(g.index, 1)); o.setAttribute('position', new T.BufferAttribute(g.position, 3)); o.setAttribute('uv', new T.BufferAttribute(g.uv, 2)); o.setAttribute('bone', new T.BufferAttribute(g.bone, 4)); o.setAttribute('weight', new T.BufferAttribute(g.weight, 4)); if (g.seat) { o.setAttribute('seat', new T.BufferAttribute(g.seat, 3)); o.setAttribute('dim', new T.BufferAttribute(g.dim, 1, true)); } else o.setAttribute('share', new T.BufferAttribute(g.share, 2, true)); o.computeVertexNormals();
  const who = new T.InstancedBufferAttribute(new Float32Array(count), 1); who.setUsage(T.DynamicDrawUsage); o.setAttribute('who', who); o.instanceCount = 0; return o;
}
// row：贴图里取一行的那个函式；more：骨头后面的第几格放这一位的颜色
// head：只有头颈，坐在印度式比丘的身体上；tone 是身体的肤色，接缝那里颜色、法线、明暗都和身体的颈子一样
export function tangMaterial(shared, { colour, folds }, row, more, fine, head = false) {
  const kin = `row(${more + 4},WHO)`, mien = head ? `vec4(${kin}.yzw,row(${more + 5},WHO).x)` : `row(${more},WHO)`, who = (s, w) => s.replaceAll('WHO', w);
  const m = new T.MeshStandardMaterial({ map: colour, roughness: .82, metalness: 0, side: T.DoubleSide }); m.name = 'bhikkhu-tang';
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, shared, { folds: { value: folds } });
    s.vertexShader = `attribute vec4 bone, weight; ${head ? 'attribute vec3 seat; attribute float dim; varying vec4 vSeat;' : 'attribute vec2 share; varying vec2 vShare;'} attribute float who; ${row}
varying vec3 vR0, vR1, vR2, vX; flat varying float vWho; ${BEND}
` + s.vertexShader.replace('#include <beginnormal_vertex>', `vec4 k0=vec4(0.), k1=vec4(0.), k2=vec4(0.);
for(int i=0;i<4;i++){ float w=weight[i]/63.; if(w>0.){ int b=int(bone[i]+.5)*3; k0+=row(b,who)*w; k1+=row(b+1,who)*w; k2+=row(b+2,who)*w; } }
vX=position; ${head ? 'vSeat=vec4(position+seat,dim);' : 'vShare=share;'} vWho=who; vec4 mien=${who(mien, 'who')}; float kinned=${who(kin, 'who')}.x; vec3 moved=bend(position,mien,kinned); vR0=k0.xyz; vR1=k1.xyz; vR2=k2.xyz;
if(position.y>1.44&&dot(mien,mien)+kinned>0.){ const vec2 e=vec2(.002,0.); vec3 a=bend(position+e.xyy,mien,kinned)-moved, b=bend(position+e.yxy,mien,kinned)-moved, c=bend(position+e.yyx,mien,kinned)-moved; mat3 turned=mat3(cross(b,c),cross(c,a),cross(a,b))*2.5e5; vR0=vR0*turned; vR1=vR1*turned; vR2=vR2*turned; } // 脸推过以后，贴图里的法线跟着转
 vec3 objectNormal=vec3(dot(vR0,normal),dot(vR1,normal),dot(vR2,normal));`).replace('#include <begin_vertex>', `vec4 still=vec4(moved${head ? '+seat' : ''},1.); vec3 transformed=vec3(dot(k0,still),dot(k1,still),dot(k2,still));`);
    s.fragmentShader = (fine ? '#define FINE\n' : '') + `${row} uniform sampler2D folds; uniform vec3 bounce; varying vec3 vR0, vR1, vR2, vX; varying ${head ? 'vec4 vSeat' : 'vec2 vShare'}; flat varying float vWho; ${NOISE}
${AGE}
${TINT}
` + s.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
vec4 mine=row(${more + 1},vWho), wrap=row(${more + 2},vWho); if(mine.w<.999&&fract(52.98*fract(dot(floor(gl_FragCoord.xy),vec2(.0671,.00584))))>=mine.w) discard; float bSun=wrap.w;
${head ? `vec3 P=vSeat.xyz; float up=${OVER}; if(up<-.012) discard; float bSkin=1., bOpen=pow(vSeat.w,1.3); vec3 tone=mine.rgb/vec3(${CHEEK}); diffuseColor.rgb*=tone;` : `float bSkin=clamp(vShare.x*1.3-.15,0.,1.); vec3 tone=mine.rgb;
vec3 low=row(${more + 3},vWho).rgb; low=mix(vec3(dot(low,vec3(.4,.4,.2))),low,smoothstep(.17,.21,vX.y)); // 鞋袜不跟着裙染色
diffuseColor.rgb*=mix(mix(low,wrap.rgb,vShare.y),mine.rgb,bSkin);`}
vec4 mien=${who(mien, 'vWho')}; float kins=${who(kin, 'vWho')}.x; if(bSkin>.2) diffuseColor.rgb=mix(diffuseColor.rgb,kin(aged(diffuseColor.rgb,vX,mien,length(fwidth(vX))*.7,mix(vec3(1.),tone,min(1.,kins*4.)),1.-min(1.,kins*2.)),vX,kins,mien.y,tone),bSkin);
${head ? 'diffuseColor.rgb=mix(mine.rgb*(1.+.16*(noise(P*60.)*.5+noise(P*170.)*.5-.5)),diffuseColor.rgb,smoothstep(.002,.032,up));' : ''}
#ifdef FINE
{ float px=length(fwidth(vX))*.7, k=clamp(1.5-px/.0007,0.,1.)*(1.-bSkin); if(k>0.) diffuseColor.rgb*=1.+.13*k*sin(vX.y*2600.)*sin((abs(vX.x)+vX.z)*2100.); } // 近看有经纬
#endif`).replace('#include <normal_fragment_maps>', `{ vec3 b=texture2D(folds,vMapUv).xyz*2.-1.+bAge; normal=normalize((viewMatrix*vec4(dot(vR0,b),dot(vR1,b),dot(vR2,b),0.)).xyz); ${head ? '' : `if(${fine ? '!gl_FrontFacing' : 'dot(normal,vViewPosition)<0.'}) normal=-normal;`} nonPerturbedNormal=normal; }`) // 粗档的裙褶叠在一起，照看的人那一面算，不然一块亮一块暗
     
      .replace('#include <aomap_fragment>', `${head ? 'reflectedLight.directDiffuse*=.35+.65*vSeat.w; reflectedLight.indirectDiffuse*=bOpen*mix(1.6/1.35,1.,smoothstep(0.,.05,up));' : ''} reflectedLight.directDiffuse*=bSun; reflectedLight.directSpecular*=bSun*bSkin*.7; reflectedLight.indirectSpecular*=.3+.5*bSkin; { float rim=(1.-bSkin)*pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.)*.25; reflectedLight.indirectDiffuse*=1.35+rim; reflectedLight.indirectDiffuse+=diffuseColor.rgb*bounce*(.7-.3*dot(normal,(viewMatrix*vec4(0.,1.,0.,0.)).xyz)); }`);
  };
  m.customProgramCacheKey = () => 'bhikkhu-tang' + (fine ? 'F' : '') + (head ? 'H' : ''); return m;
}
