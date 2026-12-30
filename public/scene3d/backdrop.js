// 静山寺 · 远景（#718）：活动范围外面的真 3D。低面模型贴上 Blender 里烘好的图（颜色、光、接触阴影都在图里），网站里不算光、不投影。
// 换个角度、飞近一点都对；只有天边的云是图。怎么烘、摆多远才看不出糙、别处怎么接：docs/sutra/vista.md。
// 一处远景 = 一张图集 + 一份 KIT（art/vista/pack.py 写的）+ 一个 layout(b)。绘制：楼台 1 次、云 1 次、天边 1 次。
import * as T from '../vendor/three.module.min.js';
import { squeeze } from './bc3.js';

export const NEAR = 40, FAR = 12000; // 远景自己的前后范围：realm.js 的镜头只画到 330 米
const SIDES = [[0, 1], [1, .74], [3, .9]]; // 正面、东侧、西侧，和侧面的明暗；背面看不到，不画
const lerp = (a, b, t) => a + (b - a) * t;

// 把构件一件件摆进同一个 mesh。y 向上，构件的正面朝 +z；ry 是绕 y 转
export class Builder {
  constructor(kit, size) { this.kit = kit; this.size = size; this.p = []; this.uv = []; this.c = []; this.ix = []; this.at = [0, 0, 0, 1, 1, 0, 1]; this.tint = [1, 1, 1]; this.origin = [0, 0, 0]; this.sun = null; } // origin：接下来摆的整组一起挪；sun：[x, z] 近处的主光从哪边来，背着它的面压暗一点，和近处接得上
  get triangles() { return this.ix.length / 3; }
  // 四个角 [x, y, z]，逆时针；uv 四个 [u, v]
  quad(q, t, shade = 1) {
    const [ax, ay, az, s, sy, sin, cos] = this.at, [gx, gy, gz] = this.origin, ox = ax + gx, oy = ay + gy, oz = az + gz, n = this.p.length / 3;
    if (this.sun) { const [a, b, c] = q, e = [0, 1, 2].map((i) => b[i] - a[i]), f = [0, 1, 2].map((i) => c[i] - a[i]), nx = e[1] * f[2] - e[2] * f[1], ny = e[2] * f[0] - e[0] * f[2], nz = e[0] * f[1] - e[1] * f[0]; shade *= .87 + .13 * ((nx * cos + nz * sin) * this.sun[0] + (nz * cos - nx * sin) * this.sun[1]) / (Math.hypot(nx, ny, nz) * Math.hypot(...this.sun) || 1); }
    q.forEach(([x, y, z], i) => { this.p.push(ox + (x * cos + z * sin) * s, oy + y * sy, oz + (z * cos - x * sin) * s); this.uv.push(t[i][0], t[i][1]); for (let k = 0; k < 3; k++) this.c.push(Math.min(1, this.tint[k] * shade * (1 + (1 - shade) * (k - 1) * .22))); this.c.push(1); });
    this.ix.push(n, n + 1, n + 2, n, n + 2, n + 3);
  }
  map(k, x, z) { const { at: [ax, ay, w, h], hw, z0, z1 } = k, [W, H] = this.size, c = (v) => Math.min(1, Math.max(0, v)); return [(ax + c((x + hw) / (2 * hw)) * w) / W, (ay + c((z1 - z) / (z1 - z0)) * h) / H]; }
  // name 摆在 (x, y, z)；s 大小、sy 高度另算、lod 1 = 远处的简单外形
  put(name, x, y, z, { s = 1, sy = s, ry = 0, tint = [1, 1, 1], lod = 0 } = {}) {
    const k = this.kit[name]; if (!k) throw new Error('远景没有这种构件：' + name);
    this.at = [x, y, z, s, sy, Math.sin(ry), Math.cos(ry)]; this.tint = tint; let dz = 0;
    const m = (a, b) => this.map(k, a, b), plain = this.map(this.kit.lawn, 6, 26);
    const P = (sd, t, hx, hy, y) => [[t * hx, y, hy + dz], [hx, y, -t * hy + dz], null, [-hx, y, t * hy + dz]][sd];
    const band = (hx, hy, y0, y1, v0 = y0, v1 = y1) => { for (const [sd, sh] of SIDES) this.quad([P(sd, -1, hx, hy, y0), P(sd, 1, hx, hy, y0), P(sd, 1, hx, hy, y1), P(sd, -1, hx, hy, y1)], [m(-hx, v0), m(hx, v0), m(hx, v1), m(-hx, v1)], sh); };
    if (name.startsWith('tree')) { // 两片折起来的叶幕
      const w = k.hw, h = k.z1; for (const e of [-1, 1]) { const a = [e < 0 ? -w : 0, e < 0 ? -w * .35 : w * .35], b = [e < 0 ? 0 : w, e < 0 ? w * .35 : -w * .35]; this.quad([[a[0], 0, a[1]], [b[0], 0, b[1]], [b[0], h, b[1]], [a[0], h, a[1]]], [m(a[0], 0), m(b[0], 0), m(b[0], h), m(a[0], h)], e < 0 ? 1 : .86); }
      return this;
    }
    const steps = lod ? [-1, -.7, .7, 1] : [-1.03, -.72, .72, 1.03], eave = ([ex, ey, , , y0, , lift], sd, t) => { const c = Math.abs(t) ** 4, g = 1 + .07 * c; return P(sd, Math.max(-1.03, Math.min(1.03, t)), ex * g, ey * g, y0 + lift * c - .58); }; // 檐口：中间平，两头起翘
    for (const [n, [kind, ...v]] of k.parts.entries()) {
      if (kind === 'at') dz = -v[1];
      else if (kind === 'box') { if (!lod || v[2] < 1) band(...v); }
      else if (kind === 'body') band(v[0], v[1], lod ? v[2] - .75 : v[2], v[3], lod ? v[2] - .75 : v[2], v[3] - .6);
      else if (kind === 'top') { const [hx, hy, y] = v; this.quad([[-hx, y, hy + dz], [hx, y, hy + dz], [hx, y, -hy + dz], [-hx, y, -hy + dz]], [plain, plain, plain, plain], .95); }
      else if (kind === 'roof') {
        const [ex, ey, tx, ty, y0, rise, lift] = v, ts = steps, rows = lod ? [0, 1] : [0, .42, 1];
        const at = (sd, t, j) => { const w = rows[j], c = Math.abs(t) ** 4 * (1 - w) ** 2, g = 1 + .07 * c, a = Math.max(-1.03, Math.min(1.03, t)); return P(sd, a, lerp(ex, tx, w) * g, lerp(ey, ty, w) * g, y0 + rise * w ** 1.55 + lift * c + (j ? 0 : -.58)); };
        for (const [sd, sh] of SIDES) for (let i = 1; i < ts.length; i++) for (let j = 1; j < rows.length; j++) { const pick = [[i - 1, j - 1], [i, j - 1], [i, j], [i - 1, j]], uv = (q) => { const f = at(0, ts[q[0]], q[1]); return m(f[0], f[1]); }; this.quad(pick.map((q) => at(sd, ts[q[0]], q[1])), pick.map(uv), sh); }
      } else if (kind === 'soffit') {
        const [ex, ey, ix, iy, y] = v, e = this.kit.soffit, next = k.parts[n + 1]; for (const [sd, sh] of SIDES) if (!lod && next?.[0] === 'roof') { // 近看：檐底跟着檐口起翘，和上面的瓦顶同一条边，中间不露天
          for (let i = 1; i < steps.length; i++) { const [a, b] = [steps[i], steps[i - 1]], u = (t) => Math.max(-1, Math.min(1, t)), at = (t, w) => this.map(e, u(t) * Math.min(e.hw, ex), w * e.z1); this.quad([eave(next.slice(1), sd, a), eave(next.slice(1), sd, b), P(sd, u(b), ix, iy, y - .25), P(sd, u(a), ix, iy, y - .25)], [at(a, 0), at(b, 0), at(b, 1), at(a, 1)], sh * .9); }
        } else this.quad([P(sd, 1, ex, ey, y - .55), P(sd, -1, ex, ey, y - .55), P(sd, -1, ix, iy, y - .25), P(sd, 1, ix, iy, y - .25)], [[1, 0], [-1, 0], [-1, 1], [1, 1]].map(([a, b]) => this.map(e, a * Math.min(e.hw, ex), b * e.z1)), sh * .9);
      } else if (kind === 'spire') { const [r, y0, y1] = v, u = [m(-r, y0), m(r, y0), m(r, y1), m(-r, y1)]; for (const q of [[[-r, y0, dz], [r, y0, dz], [r, y1, dz], [-r, y1, dz]], [[0, y0, dz + r], [0, y0, dz - r], [0, y1, dz - r], [0, y1, dz + r]], [[0, y0, dz - r], [0, y0, dz + r], [0, y1, dz + r], [0, y1, dz - r]]].slice(0, lod ? 1 : 3)) this.quad(q, u, 1); }
      else if (kind === 'turn') {
        const n = lod ? 4 : 7, rows = lod ? v[0].filter((_, i) => i % 2 === 0 || i === v[0].length - 1) : v[0], a = (i) => (i / n * 2 - 1) * 1.75, q = (i, [r, y]) => [Math.sin(a(i)) * r, y, Math.cos(a(i)) * r];
        for (let j = 1; j < rows.length; j++) for (let i = 0; i < n; i++) { const c = [[i, rows[j - 1]], [i + 1, rows[j - 1]], [i + 1, rows[j]], [i, rows[j]]].map((w) => q(...w)); this.quad(c, c.map(([x, y, z]) => m(z >= 0 ? x : Math.sign(x) * Math.hypot(x, z), y)), 1 - .13 * (Math.sin(a(i + .5)) + 1)); }
      } else if (kind === 'wall') { const [L, h, d] = v, l = L / 2; this.quad([[-l, 0, 1], [l, 0, 1], [l, k.z1, 1], [-l, k.z1, 1]], [m(-l, 0), m(l, 0), m(l, k.z1), m(-l, k.z1)]); this.quad([[-l, h, 1], [l, h, 1], [l, h, -d], [-l, h, -d]], [plain, plain, plain, plain], .9); }
      else if (kind === 'gate') {
        const [w, h, t, o, q = 0, sp = 0] = v, i = w - t, top = h * 1.07; for (const [x0, x1, y0, y1] of q ? [[-i, -q, 0, sp], [q, i, 0, sp], [-i, i, sp, h]] : [[-i, i, 0, h]]) this.quad([[x0, y0, .6], [x1, y0, .6], [x1, y1, .6], [x0, y1, .6]], [m(x0, y0), m(x1, y0), m(x1, y1), m(x0, y1)]); // q、sp：走得过去的门，门洞半宽和起拱的高度
        this.quad([[-w, h, .6], [w, h, .6], [w, h, -9], [-w, h, -9]], [plain, plain, plain, plain], .9);
        for (const e of [-1, 1]) { const [a, b] = e < 0 ? [-w - .8, -i + .4] : [i - .4, w + .8], f = o + .6, u = (x0, x1) => [m(x0, 0), m(x1, 0), m(x1, top), m(x0, top)]; this.quad([[a, 0, f], [b, 0, f], [b, top, f], [a, top, f]], u(a, b)); this.quad([[b, 0, f], [b, 0, -4], [b, top, -4], [b, top, f]], u(b - 1.2, b), .74); this.quad([[a, 0, -4], [a, 0, f], [a, top, f], [a, top, -4]], u(a, a + 1.2), .84); }
      }
    }
    return this;
  }
  // 一片铺地：lawn 每 cell 米铺一张，不在图集里重复
  lawn(x0, z0, x1, z1, y, cell = 80, tint = [1, 1, 1]) {
    const k = this.kit.lawn; this.at = [0, 0, 0, 1, 1, 0, 1]; this.tint = tint; const nx = Math.max(1, Math.round((x1 - x0) / cell)), nz = Math.max(1, Math.round((z1 - z0) / cell)), u = [this.map(k, -k.hw, 0), this.map(k, k.hw, 0), this.map(k, k.hw, k.z1), this.map(k, -k.hw, k.z1)];
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const a = lerp(x0, x1, i / nx), b = lerp(x0, x1, (i + 1) / nx), c = lerp(z0, z1, j / nz), d = lerp(z0, z1, (j + 1) / nz); this.quad([[a, y, d], [b, y, d], [b, y, c], [a, y, c]], u); }
    return this;
  }
  // 拱起的飞桥
  bridge([x0, y0, z0], [x1, y1, z1], bow, w = 5, n = 12, tint = [1, 1, 1]) {
    const k = this.kit.span, len = Math.hypot(x1 - x0, z1 - z0), nx = -(z1 - z0) / len, nz = (x1 - x0) / len, at = (t) => [lerp(x0, x1, t), lerp(y0, y1, t) + bow * 4 * t * (1 - t), lerp(z0, z1, t)]; this.at = [0, 0, 0, 1, 1, 0, 1]; this.tint = tint; const plain = this.map(this.kit.lawn, 6, 26);
    for (let i = 0; i < n; i++) { const a = at(i / n), b = at((i + 1) / n), e = (p, s, dy) => [p[0] + nx * w * s, p[1] + dy, p[2] + nz * w * s], h = Math.min(k.hw, len / n / 2), u = [this.map(k, -h, 0), this.map(k, h, 0), this.map(k, h, 5.6), this.map(k, -h, 5.6)];
      this.quad([e(a, 1, 0), e(b, 1, 0), e(b, 1, 5.6), e(a, 1, 5.6)], u); this.quad([e(b, -1, 0), e(a, -1, 0), e(a, -1, 5.6), e(b, -1, 5.6)], u, .85); for (const [p, q, f] of [[a, b, 1], [b, a, -1]]) this.quad([e(p, f, -1.6), e(q, f, -1.6), e(q, f, 0), e(p, f, 0)], [plain, plain, plain, plain], .82); this.quad([e(a, 1, 0), e(b, 1, 0), e(b, -1, 0), e(a, -1, 0)], [plain, plain, plain, plain]); this.quad([e(a, -1, -1.6), e(b, -1, -1.6), e(b, 1, -1.6), e(a, 1, -1.6)], [plain, plain, plain, plain], .55); }
    return this;
  }
  geometry() {
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(this.p), 3)); g.setAttribute('uv', new T.BufferAttribute(new Uint16Array(this.uv.map((v) => Math.round(v * 65535))), 2, true));
    g.setAttribute('color', new T.BufferAttribute(new Uint8Array(this.c.map((v) => Math.round(v * 255))), 4, true)); g.setIndex(new T.BufferAttribute(new Uint32Array(this.ix), 1)); g.computeBoundingSphere(); return g;
  }
}

// 离多远，图上的一格才不会大过屏幕的 blur 格：rows = 屏幕高（像素）。scale 是这件摆多大
export const nearest = (kit, name, scale, { rows = 1080, fov = 55, blur = 1.6, half = false } = {}) => {
  const k = kit[name], ppm = k.at[2] / (2 * k.hw) / scale * (half ? .5 : 1); return rows / (2 * Math.tan(fov * Math.PI / 360)) / ppm / blur;
};

const DEPTH = `gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); gl_Position.z=gl_Position.w*${((FAR + NEAR) / (FAR - NEAR)).toFixed(7)}-${(2 * FAR * NEAR / (FAR - NEAR)).toFixed(5)};`;
const END = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';
// 空气：远的淡进那个方向的天色，低处的雾更厚；朝宝光的方向带一点暖
const AIR = `uniform vec4 air; uniform vec3 aura; uniform float breath;
vec3 airlight(vec3 v){ vec3 s=heaven(normalize(vec3(v.x,max(v.y,.0)*.6+.035,v.z))); return s+vec3(1.,.78,.46)*.2*pow(max(dot(v,aura),0.),10.); }
float haze(float d,float y){ return 1.-exp(-pow(d*air.x,1.4)-air.y*smoothstep(80.,500.,d)*exp(-max(y-air.z,0.)/air.w)); }`;

const DEFAULT_SKY = 'vec3 heaven(vec3 d){ return mix(vec3(.72,.8,.84),vec3(.13,.32,.6),smoothstep(0.,.7,d.y)); }';
export async function picture(url, signal) {
  let data; for (let i = 0; !data; i++) try { const r = await fetch(url, { signal }); if (!r.ok) throw new Error('远景 HTTP ' + r.status + ' ' + url); data = await r.blob(); } catch (e) { if (signal?.aborted || i > 1) throw e; await new Promise((r) => setTimeout(r, 1000 * 2 ** i)); } // 近处已经出来了，断一次不要整处换成方块
  const t = new T.Texture(await createImageBitmap(data, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' })); t.colorSpace = T.SRGBColorSpace; t.flipY = false; t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter; t.anisotropy = 4; t.needsUpdate = true; return t;
}

// atlas、clouds、horizon 是网址（没有就不画那一样）；layout(b, low) 摆楼台；puffs 是云 [x, y, z, 宽, 0–3 哪一种, 冷暖 0–1]
// 近处用同一种做法：形体是真的，颜色和灯光烘在图里（例如门洞）。走普通的深度，访客会被它挡住
export async function createBaked({ name, geometry, atlas, breath = { value: 1 }, renderer, signal, load = picture }) {
  const map = await squeeze(renderer, await load(atlas, signal), signal), o = new T.Mesh(geometry, new T.ShaderMaterial({ uniforms: { map: { value: map }, breath }, vertexColors: true, alphaToCoverage: true,
    vertexShader: 'varying vec2 u; varying vec3 k; void main(){ u=uv; k=color.rgb; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec2 u; varying vec3 k; uniform sampler2D map; uniform float breath; void main(){ vec4 t=texture2D(map,u); float a=clamp((t.a-.5)/max(fwidth(t.a),.0001)+.5,0.,1.); if(a<.02) discard; float lit=smoothstep(.52,.66,t.g)*smoothstep(.88,.98,t.r)*(1.-smoothstep(.42,.6,t.b)); vec3 c=t.rgb*mix(k,vec3(1.),lit); c+=vec3(1.,.6,.25)*smoothstep(.75,1.,t.r)*smoothstep(.1,.4,t.r-t.b)*(breath-1.)*.8; gl_FragColor=vec4(c,a); ${END}}` })); o.name = name; o.userData.map = map; return o;
}

export async function createBackdrop({ kit, size, atlas, clouds, horizon, layout, puffs = [], sky = DEFAULT_SKY, aura = [0, .2, -1], air = {}, breath = { value: 1 }, low = false, renderer, signal, load = picture }) {
  const group = new T.Group(); group.name = 'backdrop'; const b = new Builder(kit, size); layout(b, low); const geometry = b.geometry(), tex = await Promise.all([atlas, puffs.length && clouds, horizon].map((u) => (u ? load(u, signal) : null)));
  signal?.throwIfAborted(); tex[0] = await squeeze(renderer, tex[0], signal); // 最大的一张在显卡里压；云和天边是柔的渐层，压了会有格子，照原样
  const clock = { value: 0 }, shared = { clock, breath, aura: { value: new T.Vector3(...aura).normalize() }, air: { value: new T.Vector4(1 / (air.reach ?? 2600), air.mist ?? .9, air.base ?? -10, air.height ?? 34) } };
  const add = (name, g, m, order) => { const o = new T.Mesh(g, m); o.name = name; o.renderOrder = order; o.frustumCulled = false; group.add(o); return o; };
  const soft = { transparent: false, blending: T.CustomBlending, blendSrc: T.SrcAlphaFactor, blendDst: T.OneMinusSrcAlphaFactor, depthWrite: false }; // 留在不透明的那一批里画，才能排在近处的东西前面

  if (tex[2]) add('backdrop-horizon', new T.CylinderGeometry(4000, 4000, 1, 48, 1, true).scale(1, 1, 1), new T.ShaderMaterial({ ...soft, side: T.BackSide, depthTest: false, uniforms: { ...shared, map: { value: tex[2] } },
    vertexShader: 'varying vec3 ray; void main(){ ray=vec3(position.x,mix(-420.,3400.,position.y+.5),position.z); gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*ray,1.); gl_Position.z=0.; }',
    // 图是正前方 180 度的等距圆柱（-4 到 26 度），背后是镜像；宝光从正前方的宫殿后面散出来
    fragmentShader: `varying vec3 ray; uniform sampler2D map; uniform float clock; ${sky} ${AIR}
      void main(){ vec3 d=normalize(ray); float az=atan(d.x,-d.z)/3.14159265, el=degrees(asin(d.y)); vec2 q=vec2(az+.5,1.-(el+4.)/30.); q.x=q.x<0.?-q.x:q.x>1.?2.-q.x:q.x;
        vec4 t=texture2D(map,q,0.); float a=t.a*smoothstep(-3.5,1.,el)*(1.-smoothstep(22.,26.,el)); vec3 c=mix(t.rgb,airlight(d),.3);
        float near=max(dot(d,aura),0.), ang=atan(d.y-aura.y,d.x-aura.x), ray1=.5+.5*sin(ang*13.+sin(ang*5.+clock*.03)*1.7), ray2=.5+.5*sin(ang*31.-clock*.05), halo=pow(near,22.)*.55+pow(near,150.)*.5, beam=pow(near,9.)*(.55*ray1*ray1+.25*ray2)*smoothstep(.02,.2,d.y);
        vec3 glow=vec3(1.,.83,.52)*(halo+beam*.42)*breath; gl_FragColor=vec4(mix(heaven(vec3(d.x,max(d.y,0.),d.z)),c,a)+glow*(1.-.6*a),1.-smoothstep(24.,38.,el)); ${END}}`,
  }), -9.9);

  const city = add('backdrop-city', geometry, new T.ShaderMaterial({ uniforms: { ...shared, map: { value: tex[0] } }, vertexColors: true, alphaToCoverage: true,
    vertexShader: `varying vec2 u; varying vec3 p; varying vec3 k; void main(){ u=uv; k=color.rgb; vec3 w=(modelMatrix*vec4(position,1.)).xyz; p=w; ${DEPTH} }`,
    fragmentShader: `varying vec2 u; varying vec3 p; varying vec3 k; uniform sampler2D map; ${sky} ${AIR}
      void main(){ vec4 t=texture2D(map,u); float a=clamp((t.a-.5)/max(fwidth(t.a),.0001)+.5,0.,1.); if(a<.02) discard;
        vec3 v=p-cameraPosition; float d=length(v); v/=d; vec3 c=t.rgb*k; float lamp=smoothstep(.62,.95,t.r)*smoothstep(.12,.4,t.r-t.b); c+=vec3(1.,.62,.24)*lamp*.34*breath;
        float h=haze(d,p.y); c=mix(c,vec3(dot(c,vec3(.3,.55,.15)))*vec3(1.05,1.,.92),.55*smoothstep(.35,1.5,d*air.x)*(1.-lamp)); c=mix(c,airlight(v),h*(1.-.35*lamp)); gl_FragColor=vec4(c,a); ${END}}`,
  }), -9.7);

  let last = city;
  if (tex[1]) {
    const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    const rows = [...puffs].sort((a, c) => Math.hypot(c[0], c[2]) - Math.hypot(a[0], a[2])); g.setAttribute('at', new T.InstancedBufferAttribute(new Float32Array(rows.flatMap((r) => r.slice(0, 4))), 4)); g.setAttribute('kind', new T.InstancedBufferAttribute(new Float32Array(rows.flatMap((r) => [r[4], r[5] ?? .5])), 2)); g.instanceCount = rows.length;
    last = add('backdrop-clouds', g, new T.ShaderMaterial({ ...soft, uniforms: { ...shared, map: { value: tex[1] } },
      vertexShader: `attribute vec4 at; attribute vec2 kind; uniform float clock; varying vec2 u; varying vec3 p; varying float warm;
        void main(){ float f=mod(kind.x,2.), r=floor(kind.x/2.), flip=fract(at.x*.137)>.5?-1.:1.; u=vec2((f+.5+position.x*.5*flip)*.5,(r+.5-position.y*.5)*.5); warm=kind.y;
          vec3 c=at.xyz, side=normalize(vec3(-(c.z-cameraPosition.z),0.,c.x-cameraPosition.x)); c+=side*sin(clock*.021+at.x*.02+at.z*.013)*at.w*.32; vec3 w=c+side*position.x*at.w+vec3(0.,position.y*at.w*.5,0.); p=w; ${DEPTH} }`,
      fragmentShader: `varying vec2 u; varying vec3 p; varying float warm; uniform sampler2D map; ${sky} ${AIR}
        void main(){ vec4 t=texture2D(map,u); vec3 v=p-cameraPosition; float d=length(v); v/=d; vec3 c=t.rgb*mix(vec3(.9,.98,1.1),vec3(1.08,.98,.84),warm); c=mix(c,airlight(v),haze(d,p.y)*.75); gl_FragColor=vec4(c,t.a*smoothstep(60.,160.,d)); ${END}}`,
    }), -9.6);
  }
  last.onAfterRender = (r) => { r.state.buffers.depth.setMask(true); r.clearDepth(); }; // 远景用自己的深度；清掉以后近处的照常画，一定盖在远景前面
  return {
    group, breath: shared.breath, triangles: b.triangles + puffs.length * 2 + (tex[2] ? 96 : 0),
    update(tms) { clock.value = tms * .001; shared.breath.value = 1 + .14 * Math.sin(tms * .0011) + .05 * Math.sin(tms * .0027); },
    dispose() { group.removeFromParent(); group.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); o.userData.map?.dispose(); }); for (const t of tex) if (t) { t.dispose(); t.image?.close?.(); } },
  };
}
