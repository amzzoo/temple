// 静山寺 · 贴图在显卡里压成 BC3（S3TC）：下载仍是 webp，显存只要四分之一（一张 2048×2048 连缩小图 5.3 MB，不压 21.3）。
// KTX2 要先在本机转档、还要带一份解码的 wasm，档案也比 webp 大；这里载入时让显卡自己压一次，几毫秒，不多下载。做法和量到的数字：docs/sutra/vista.md。
import * as T from '../vendor/three.module.min.js';
import { rehearsed } from './warm.js';

export const canSqueeze = (renderer) => !!renderer?.extensions?.has('WEBGL_compressed_texture_s3tc') && renderer.extensions.has('WEBGL_compressed_texture_s3tc_srgb');

// 每个像素算一块 4×4：透明度 8 级内插；颜色取这 16 点的主方向，两头各一色、中间内插两色
const ENCODE = `precision highp float; precision highp int; uniform sampler2D map; uniform int level; layout(location=0) out uvec4 block;
uint c565(vec3 c){ uvec3 q=uvec3(clamp(c,0.,1.)*vec3(31.,63.,31.)+.5); return q.r<<11|q.g<<5|q.b; }
vec3 full(uint c){ return vec3(float(c>>11),float(c>>5&63u),float(c&31u))/vec3(31.,63.,31.); }
void main(){
  ivec2 size=textureSize(map,level), at=ivec2(gl_FragCoord.xy)*4; vec4 t[16]; vec3 mean=vec3(0.); float sum=0., a0=0., a1=1.;
  for(int i=0;i<16;i++){ vec4 v=texelFetch(map,min(at+ivec2(i&3,i>>2),size-1),level); v.rgb=mix(v.rgb*12.92,1.055*pow(max(v.rgb,vec3(1e-5)),vec3(1./2.4))-.055,step(vec3(.0031308),v.rgb)); t[i]=v; float w=v.a+.004; mean+=v.rgb*w; sum+=w; a0=max(a0,v.a); a1=min(a1,v.a); }
  mean/=sum; vec3 u=vec3(0.),v=vec3(0.); for(int i=0;i<16;i++){ vec3 d=t[i].rgb-mean; float w=t[i].a+.004; u+=d*d*w; v+=vec3(d.r*d.g,d.r*d.b,d.g*d.b)*w; }
  mat3 m=mat3(u.r,v.x,v.y, v.x,u.g,v.z, v.y,v.z,u.b); vec3 dir=u.r>u.g?(u.r>u.b?m[0]:m[2]):(u.g>u.b?m[1]:m[2]); for(int i=0;i<4;i++){ dir=m*dir; dir/=max(max(abs(dir.r),max(abs(dir.g),abs(dir.b))),1e-9); }
  float l=dot(dir,dir), lo=1e9, hi=-1e9; dir=l>1e-6?dir/sqrt(l):vec3(0.); for(int i=0;i<16;i++) if(t[i].a>.02||a0<=.02){ float k=dot(t[i].rgb-mean,dir); lo=min(lo,k); hi=max(hi,k); }
  float inset=(hi-lo)/32.; uint c0=c565(mean+dir*(hi-inset)), c1=c565(mean+dir*(lo+inset)); if(c0<c1){ uint s=c0; c0=c1; c1=s; }
  vec3 p=full(c1), q=full(c0)-p; float n=dot(q,q); uint bits=0u;
  if(c0!=c1) for(int i=0;i<16;i++){ int k=int(clamp(dot(t[i].rgb-p,q)/n,0.,1.)*3.+.5); bits|=(k==3?0u:k==0?1u:k==2?2u:3u)<<uint(i*2); }
  uint e0=uint(a0*255.+.5), e1=uint(a1*255.+.5), low=0u, high=0u; // 48 位的透明度序号：前 16 位和后 32 位
  if(e0>e1) for(int i=0;i<16;i++){ int k=int(clamp((t[i].a-a1)/(a0-a1),0.,1.)*7.+.5); uint c=k==7?0u:k==0?1u:uint(8-k), s=uint(i*3); if(s<16u){ low|=c<<s; if(s>13u) high|=c>>(16u-s); } else high|=c<<(s-16u); }
  block=uvec4(e0|e1<<8|(low&65535u)<<16, high, c0|c1<<16, bits);
}`;

// 回传压好的贴图，原来的放掉；显卡不支援就原样还回去。压的那段程序先在旁边编译好（warm.js），不占住主线程
export async function squeeze(renderer, texture, signal) {
  if (!canSqueeze(renderer) || !texture.image?.width || texture.image.width % 4 || texture.image.height % 4) return texture;
  const made = await rehearsed(renderer, (r, dry) => press(r, texture, dry), signal);
  texture.dispose(); texture.image.close?.(); return made;
}
function press(renderer, texture, dry) {
  const { width, height } = texture.image, scene = new T.Scene(), camera = new T.Camera(), level = { value: 0 }, mips = [], old = { target: renderer.getRenderTarget(), clear: renderer.autoClear };
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  const m = new T.ShaderMaterial({ glslVersion: T.GLSL3, uniforms: { map: { value: texture }, level }, vertexShader: 'void main(){ gl_Position=vec4(position,1.); }', fragmentShader: ENCODE, depthTest: false, depthWrite: false, blending: T.NoBlending }), o = new T.Mesh(g, m); o.frustumCulled = false; scene.add(o); renderer.autoClear = false;
  for (let w = width, h = height, l = 0; ; w = Math.max(1, w >> 1), h = Math.max(1, h >> 1), l++) {
    const bw = Math.ceil(w / 4), bh = Math.ceil(h / 4), target = new T.WebGLRenderTarget(bw, bh, { format: T.RGBAIntegerFormat, type: T.UnsignedIntType, internalFormat: 'RGBA32UI', minFilter: T.NearestFilter, magFilter: T.NearestFilter, depthBuffer: false }), data = new Uint32Array(bw * bh * 4);
    level.value = l; renderer.setRenderTarget(target); renderer.render(scene, camera); renderer.readRenderTargetPixels(target, 0, 0, bw, bh, data); target.dispose(); mips.push({ data: new Uint8Array(data.buffer), width: w, height: h });
    if (dry || w === 1 && h === 1) break;
  }
  renderer.setRenderTarget(old.target); renderer.autoClear = old.clear; if (dry) return () => { g.dispose(); m.dispose(); }; g.dispose(); m.dispose();
  const t = new T.CompressedTexture(mips, width, height, T.RGBA_S3TC_DXT5_Format, T.UnsignedByteType, T.UVMapping, texture.wrapS, texture.wrapT, T.LinearFilter, T.LinearMipmapLinearFilter, texture.anisotropy, T.SRGBColorSpace); t.needsUpdate = true; return t;
}
