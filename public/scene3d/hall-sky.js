// 主殿的天空可见度和日照地面的反光。离线由 scripts/bake-hall.mjs 从原模型生成。
import * as T from '../vendor/three.module.min.js';

export function hallSky(id, center, tex, U, signal) {
  if (typeof DecompressionStream === 'undefined') return;
  function volume(data, w, h, d) {
    const field = new T.Data3DTexture(data, w, h, d);
    field.format = T.RGFormat;
    field.minFilter = field.magFilter = T.LinearFilter;
    field.needsUpdate = true;
    return field;
  }
  const field = tex.hallSky = volume(new Uint8Array(2), 1, 1, 1);
  const span = new T.Vector3(1,1,1), strength = { value: 0 };
  Object.assign(U, { hallField: { value: field }, hallSpan: { value: span }, hallCenter: { value: center }, hallStrength: strength });
  let disposed = false;
  field.addEventListener('dispose', () => { disposed = true; });
  // 不等这份资料才进场。旧资源、离开场景、下载失败都沿用原有的檐下近似。
  return fetch(new URL('../models/hall-' + id + '.bin', import.meta.url).href, { signal }).then(async r => {
    if (!r.ok || !r.body || disposed) return;
    const bytes = new Uint8Array(await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
    const [width,height,depth,cm] = bytes;
    if (disposed || signal?.aborted || !width || !height || !depth || !cm || bytes.length !== 4 + width*height*depth*2) return;
    span.set(width,height,depth).multiplyScalar(cm/100);
    // 先画的材质可能已经上传 1×1 占位图，不能在原有 GPU 存储上直接改尺寸。
    const ready = volume(bytes.subarray(4), width, height, depth);
    tex.hallSky = U.hallField.value = ready;
    field.dispose();
    strength.value = 1;
  }).catch(() => {});
}

export const HALL_SKY = `
uniform highp sampler3D hallField;
uniform vec3 hallCenter, hallSpan;
uniform float hallStrength;
vec3 hallFill(vec3 p, vec3 normalW, float approx){
  vec3 v = (p - hallCenter + .24 * normalW) / hallSpan + vec3(.5,0.,.5);
  vec3 edge = min(v,1.-v)*hallSpan;
  float mask = hallStrength * smoothstep(0.,1.6,min(edge.x,edge.z))
               * smoothstep(-.36,.05,v.y*hallSpan.y)*smoothstep(0.,1.3,(1.-v.y)*hallSpan.y);
  if(mask<=0.) return vec3(approx);
  vec2 light = texture(hallField,clamp(v,0.,1.)).rg;
  // 顶面以天光为主，底面、竖面多接收地面暖光。保留室内的散射底光。
  float sky = pow(light.r,.65);
  float ground = light.g * (1.-.75*max(0.,normalW.y));
  vec3 fill = vec3(.51,.47,.44)+sky*vec3(.53,.66,.77)+ground*vec3(.77,.57,.33);
  return mix(vec3(approx),fill,mask);
}
`;
