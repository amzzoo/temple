// 静山寺 · 唐式比丘换脸（#785）：同一张脸推一推、拉一拉，成为另外的人；年长的再加皱纹、眼袋、灰白的发茬。模型和贴图不用多下载。只算数，不碰 three。
// face：{ young 0–1, old 0–1, width, long, south 0–1 }；south：南亚的脸（眉骨、鼻梁高，眼窝深，眼大一点，唇厚），爪哇的取三四成。
// 眼睛、发茬沿用原来贴图上的。位置都是站直时的（米），脸的中间在 X0；左右照镜子。
const X0 = -.007;
// 一处一行：离中间多远、高、前后，多大一团，往外、往上、往前推几毫米
const YOUNG = [ // 二十出头：两颊饱满，鼻短而小，额圆，下巴小
  [.044, 1.545, .066, .023, 5.2, 0, 5.2], [.018, 1.490, .082, .016, -4, 4, -3], [.057, 1.512, .030, .020, -7, 3, 0], [0, 1.556, .112, .013, 0, 3.2, -6], [.015, 1.552, .098, .008, -1.6, 1, 0], [0, 1.586, .094, .012, 0, 0, -3.4],
  [.047, 1.595, .076, .009, .8, 2, 0], [.030, 1.612, .090, .013, 0, 2.6, -3], [0, 1.645, .085, .028, 0, 0, 4], [0, 1.523, .096, .011, 0, 0, 2.4], [.052, 1.575, .062, .013, -1, 0, -2.5]];
const OLD = [ // 七十来岁：颧骨突，两颊、太阳穴凹，鼻长而挺，眼角、嘴角往下，耳大
  [.063, 1.625, .045, .018, -5, 0, -3], [.043, 1.536, .068, .016, -5, 0, -6], [.051, 1.573, .064, .013, 3.6, 0, 3.6], [.046, 1.503, .050, .014, 3, -4, 1], [0, 1.553, .112, .012, 0, -4.5, 3], [0, 1.583, .096, .009, 0, 0, 4], [.016, 1.551, .098, .008, 2.6, -.5, 0],
  [0, 1.488, .086, .015, 0, -3, 4], [.014, 1.611, .094, .010, 0, 1.2, 2], [.036, 1.613, .086, .012, 0, -1.6, 2.5], [.046, 1.594, .077, .009, 0, -3.4, -.5], [0, 1.523, .096, .010, 0, 0, -3.8], [.026, 1.522, .084, .008, 0, -.4, -1], [.078, 1.578, -.015, .018, 2, 2, 0], [.074, 1.549, -.008, .010, 0, -5, 1], [0, 1.655, .080, .025, 0, 0, -2]];
const SOUTH = [
  [.030, 1.6135, .088, .012, 0, -1.4, 3.6], [.017, 1.601, .087, .0085, -1, 0, -5], [.034, 1.6055, .083, .010, 0, .8, -4], [0, 1.594, .097, .0095, 0, 0, 7.5], [0, 1.576, .104, .010, 0, 0, 3.2], [.0135, 1.586, .092, .008, -2.4, 0, -2.4], [0, 1.555, .112, .010, 0, -1.6, .4], [.015, 1.552, .098, .007, 1.4, -.6, 0],
  [.031, 1.6000, .083, .0062, 0, 1.3, -.2], [.031, 1.5880, .083, .0055, 0, -.4, 0], [.052, 1.575, .064, .014, -1, 0, -3], [.035, 1.558, .080, .014, 0, 0, -2.2], [0, 1.5295, .096, .0085, 0, 1.0, 1.1], [0, 1.5180, .094, .0085, 0, -1.2, 1.7], [.016, 1.523, .090, .009, 0, 0, 1.6], [0, 1.491, .088, .014, 0, 0, 4.5]];
export function bend(p, { young = 0, old = 0, width = 0, long = 0, south = 0 }) { // 着色器里同样的算法（测试、本机预览用）
  const s = p[0] < X0 ? -1 : 1, a = Math.abs(p[0] - X0), d = [0, 0, 0], ss = (u, v, x) => { const t = Math.min(1, Math.max(0, (x - u) / (v - u))); return t * t * (3 - 2 * t); }; if (p[1] < 1.44 || Math.abs(p[0]) > .14) return [...p];
  for (const [k, list] of [[young, YOUNG], [old, OLD], [south, SOUTH]]) if (k) for (const [x, y, z, r, ...m] of list) { const w = k * .001 * Math.exp(-((a - x) ** 2 + (p[1] - y) ** 2 + (p[2] - z) ** 2) / (r * r)); d[0] += w * m[0] * (x ? s : a / r * s); d[1] += w * m[1]; d[2] += w * m[2]; }
  const up = ss(1.46, 1.53, p[1]); return [p[0] * (1 + .045 * width * up) + d[0], p[1] + d[1] + .045 * long * up * (p[1] - 1.50), p[2] + d[2]];
}
const n = (v) => { const t = String(+v.toFixed(5)); return /[.e]/.test(t) ? t : t + '.'; };
const push = (k, list) => `if(${k}!=0.){ ${list.map(([x, y, z, r, ox, oy, oz]) => `q=vec3(a-${n(x)},p.y-(${n(y)}),p.z-(${n(z)})); d+=vec3(${ox ? `${n(ox)}*s` : '0.'},${n(oy)},${n(oz)})*(${k}*.001*exp(-dot(q,q)*${n(1 / (r * r))}));`).join('\n')} }`;
export const BEND = `vec3 bend(vec3 p, vec4 f, float south){ if(p.y<1.44||abs(p.x)>.14) return p; float s=p.x<${n(X0)}?-1.:1., a=abs(p.x-(${n(X0)})), up=smoothstep(1.46,1.53,p.y); vec3 d=vec3(0.), q;
${push('f.x', YOUNG)}
${push('f.y', OLD)}
${push('south', SOUTH)}
return vec3(p.x*(1.+.045*f.w*up),p.y+.045*f.z*up*(p.y-1.50),p.z)+d; }`;
// 皱纹：一道一道，从哪里到哪里（离中间多远、高），多宽（毫米）、多深、中间拱起多少（毫米）
const FOLDS = [
  [.000, 1.6300, .034, 1.6312, 1.3, .55, 1.2], [.000, 1.6395, .040, 1.6405, 1.4, 1, 1.6], [.000, 1.6490, .034, 1.6496, 1.3, .7, 1.4], [.0065, 1.6050, .0085, 1.6190, 1.2, .5, .3],                                   // 额头三道、眉间
  [.0505, 1.5965, .0640, 1.6040, 1.0, .8, .6], [.0510, 1.5930, .0660, 1.5935, 1.0, 1, .3], [.0500, 1.5895, .0630, 1.5830, 1.0, .8, -.6],                                                                             // 眼角
  [.0180, 1.5830, .0440, 1.5845, 1.7, 1, -3.4], [.0200, 1.5775, .0420, 1.5790, 2.0, .7, -3.6],                                                                                                                     // 眼袋上下
  [.0185, 1.5580, .0345, 1.5240, 2.1, 1.25, 2.6], [.0290, 1.5190, .0300, 1.5010, 1.6, .8, 1], [.0010, 1.5120, .0170, 1.5075, 1.6, .6, 1], [.0430, 1.5580, .0480, 1.5250, 1.5, .28, 2]];                              // 鼻翼到嘴角、嘴角往下、下巴上、脸颊
// 只用 float 的式子：本机预览直接把它当 numpy 跑（art/figures/tang-monk/face.py）。要先有 ax（离中间多远）、y、wob、vary；写出 wr（暗）、gx、gy（斜）
export const WRINKLES = 'float wr=0.; float gx=0.; float gy=0.; float u=0.; float t=0.; float m=0.;\n' + FOLDS.map(([x0, y0, x1, y1, w, k, c]) => { const dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy); return `u=((ax-${n(x0)})*${n(dx)}+(y-${n(y0)})*${n(dy)})/${n(l * l)};t=((y-${n(y0)})*${n(dx / l)}-(ax-${n(x0)})*${n(dy / l)}-${n(c * .004)}*u*(1.-u)+.0009*wob)/${n(w * .001)};m=${n(k)}*vary*gauss(t)*ss(-.12,.18,u)*ss(1.14,.72,u);wr+=m;gx-=t*m*${n(dy / l)};gy+=t*m*${n(dx / l)};`.replace(/--/g, '+').replace(/\+-/g, '-').replace(/\*-([\d.]+)/g, '*(-$1)').replace(/-\((-)/g, '-($1'); }).join('\n');
export const NOISE = `float hash(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
float noise(vec3 p){ vec3 i=floor(p),f=p-i; f=f*f*(3.-2.*f); vec2 e=vec2(0.,1.); return mix(mix(mix(hash(i),hash(i+e.yxx),f.x),mix(hash(i+e.xyx),hash(i+e.yyx),f.x),f.y),mix(mix(hash(i+e.xxy),hash(i+e.yxy),f.x),mix(hash(i+e.xyy),hash(i+e.yyy),f.x),f.y),f.z); }`;
// 着色器里，贴图的颜色已经乘上肤色、衣色以后：c 颜色，p 站直时的位置，f 这一位的脸，px 一个像素多大；bAge 是皱纹让法线歪多少
export const AGE = `vec3 bAge=vec3(0.); float ss(float a,float b,float v){ float t=clamp((v-a)/(b-a),0.,1.); return t*t*(3.-2.*t); } float gauss(float t){ return exp(-t*t); }
vec3 aged(vec3 c, vec3 p, vec4 f, float px, vec3 tone, float kinless){ if(p.y<1.44||abs(p.x)>.14||(f.x<=0.&&f.y<=0.)) return c; float ax=abs(p.x-(${n(X0)})), y=p.y, front=ss(.030,.055,p.z), o=f.y;
if(f.x>0.) c*=mix(vec3(1.),vec3(1.05,.985,.97),f.x*front*gauss((ax-.040)/.022)*gauss((y-1.556)/.020)*1.6);
if(o>0.){ float grain=px<.0016?noise(p*1150.):.5, wob=noise(vec3(p.x*90.,y*40.,3.))-.5, vary=.35+1.1*noise(vec3(p.x*42.,y*160.,1.)), lum=dot(c/max(tone,vec3(.05)),vec3(.333)), hair=ss(.40,.54,c.b/max(c.r,.001)*tone.r/max(tone.b,.05)*(1.12-.12*kinless))*max(ss(1.60,1.64,y),ss(.055,.030,p.z))*ss(1.50,1.53,y);
c=mix(c,vec3(.34,.325,.30)*(.55+.9*grain),hair*.60*o); float brow=ss(.13,.04,lum)*gauss((y-1.614)/.011)*ss(.068,.056,ax)*front; c=mix(c,vec3(.27,.255,.235),brow*.62*o*kinless);
float lip=gauss((y-1.5235)/.008)*ss(.032,.024,ax), beard=ss(1.556,1.542,y)*ss(1.476,1.490,y)*ss(.052,.036,ax)*front*(1.-lip); c=mix(c,vec3(.44,.42,.39)*mix(.62,1.,kinless),beard*o*(.03+.26*ss(.45,.85,grain)));
c*=1.+o*(1.-hair)*(.16*(noise(p*48.)-.5)+.10*(noise(p*150.)-.5)); ${WRINKLES}
float dep=o*front*clamp(1.9-px/.0012,0.,1.); c*=1.-min(wr,1.)*o*front*vec3(.26,.32,.34); bAge=-vec3(p.x<${n(X0)}?-gx:gx,gy,0.)*dep*.62; }
return c; }`;
// 南亚的脸在颜色上：眉浓、眼皮一道褶、睫毛、眼窝和唇深一点、胡茬；眼白不跟着肤色变深。写法同 WRINKLES（本机预览直接跑）。要先有 ax、y、nb（粗的杂点）、nh（眉毛的丝）
export const KIN = `float bx=(ax-.031)/.0205; float bl=1.6135+.0030*(1.-bx*bx)-.0014*bx; float bw=mix(.0046,.0022,ss(-.4,1.,bx)); float br=ss(bw,bw*.35,abs(y-bl-.0006*nb))*ss(1.10,.86,abs(bx))*(.62+.55*nh);
float ex=(ax-.0305)/.0135; float eh=mix(.0062,.0045,ss(-.2,1.,ex))*max(0.,1.-ex*ex); float ec=1.5945; float ey=ss(1.25,.75,abs(y-ec)/(eh+.0008))*ss(1.05,.92,abs(ex));
float cr=gauss((y-1.6052-.0032*(1.-ex*ex)+.0012*ex)/.00085)*ss(1.25,.8,abs(ex)); float la=gauss((y-ec-.0075*max(0.,1.-ex*ex*.9))/.0010)*ss(1.12,.95,abs(ex));
float so=gauss((ax-.027)/.017)*gauss((y-1.5955)/.0115); float li=ss(.0275,.018,ax)*ss(.0125,.0075,abs(y-1.5225+.0000*nb)); float bd=ss(1.560,1.546,y+.35*max(0.,ax-.03))*ss(1.474,1.488,y)*(1.-.8*li);`;
export const TINT = `vec3 kin(vec3 c, vec3 p, float south, float old, vec3 tone){ if(south<=0.||p.y<1.44||abs(p.x)>.14) return c; float ax=abs(p.x-(${n(X0)})), y=p.y, front=south*ss(.030,.055,p.z), nb=noise(p*90.)-.5, nh=noise(vec3(p.x*900.,p.y*420.,p.z*200.)); ${KIN}
vec3 bare=c/max(tone,vec3(.05)); float white=ss(.10,.30,dot(bare,vec3(.333)))*ey*front; c*=1.-front*so*(1.-ey)*vec3(.24,.30,.30); c=mix(c,bare*vec3(.66,.60,.55),white*.85); c*=1.-front*(.55*cr*(1.-ey)+.75*la)*vec3(.85,.95,1.);
c*=mix(vec3(1.),vec3(.74,.62,.66),li*front); c=mix(c,mix(vec3(.016,.012,.010),vec3(.17,.155,.14),old*(.35+.65*nh)),min(1.,br)*front*(.86-.22*old)); return c*(1.-front*bd*(.16+.16*(noise(p*420.)-.5))*vec3(1.1,.95,.8)); }`;
