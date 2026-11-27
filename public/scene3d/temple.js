// 静山寺 · 3D 里的寺院（#30：寺院）。佛陀时代（古印度）的样子：精舍、佛塔（窣堵坡）、塔门（陀兰那）、石栏（栏楯）、菩提树。
// - 程序生成的低多边形与顶点颜色，可在画面面板切换图片贴图。
// - 能不能走、物件在哪里，照样只看 rules.WORLD（和服务器检查的是同一份，地图由 shared/world.js 产生）：
//   每个障碍（WORLD.blocks）都在它的占地上画一个样子；其他的（塔门横梁、石板路）在半空中或平铺在地上，不挡路。
// - 香炉、钟、灯台（WORLD.objects）可以点：objects 回传每个物件的 mesh，index.js 用它判断点到什么。
import * as THREE from '../vendor/three.module.min.js';
import { WORLD } from '../shared/rules.js';
import { part, merge, flatMaterial } from './build.js';
import { beveledBox } from './bevel.js';
import { worldUV } from './materials.js';
import { inPolygon } from './effects-config.js';
import { varyGeometry } from './variation.js';
import { BODHI_CROWNS, createBodhiCards } from './foliage.js';

export const STONE = {
  brick: 0x9c5038, brickDark: 0x763a29, sand: 0xc4a57a, sandDark: 0x9a7f5a, white: 0xe9e3d3,
  bronze: 0x6f5a3a, wood: 0x6a4a2e, roof: 0x5b3a2a, dark: 0x2c2420, leaf: 0x4f7a3a, leafDark: 0x3b5f2c,
  flag: 0xa59a86, water: 0x46606c, flame: 0xf3c36b,
};

let style = null;
const cyl = (rt, rb, h, n = 10) => new THREE.CylinderGeometry(rt, rb, h, style?.smooth.on ? Math.round(style.smooth.detail) : n);
const box = (w, h, d) => beveledBox(w,h,d,style?.bevel.on ? style.bevel.amount : 0);

// ---------- 每个障碍 / 物件的样子（以它的中心为原点，y = 0 在地面） ----------
export const MODELS = {
  // 香炉：石座 + 铜炉 + 三层小盖
  burner: () => merge([
    part(box(1.4, 0.3, 1.4), STONE.sand, { y: 0.15 }),
    part(cyl(0.45, 0.55, 0.5, 8), STONE.sandDark, { y: 0.55 }),
    part(cyl(0.7, 0.45, 0.35, 10), STONE.bronze, { y: 0.97 }),
    part(cyl(0.35, 0.5, 0.15, 10), STONE.bronze, { y: 1.22 }),
    part(cyl(0.12, 0.28, 0.3, 8), STONE.bronze, { y: 1.44 }),
  ]),
  // 钟楼：四根木柱、四角攒尖顶、吊着的铜钟
  bell: () => {
    const ps = [];
    for (const [x, z] of [[-1.7, -1.7], [1.7, -1.7], [1.7, 1.7], [-1.7, 1.7]]) ps.push(part(box(0.3, 3.4, 0.3), STONE.wood, { x, z, y: 1.7 }));
    ps.push(part(box(4.2, 0.3, 4.2), STONE.wood, { y: 3.5 }));
    ps.push(part(new THREE.ConeGeometry(3.3, 1.6, 4), STONE.roof, { y: 4.45, ry: Math.PI / 4 }));
    ps.push(part(box(0.12, 0.6, 0.12), STONE.dark, { y: 3.05 }));
    ps.push(part(cyl(0.55, 0.75, 1.3, 12), STONE.bronze, { y: 2.1 }));
    ps.push(part(box(2.6, 0.25, 2.6), STONE.sand, { y: 0.12 }));
    return merge(ps);
  },
  // 灯台：长石台，上面一排排小陶灯
  lampstand: () => {
    const ps = [part(box(3.2, 0.8, 1.2), STONE.sand, { y: 0.4 }), part(box(3.4, 0.12, 1.4), STONE.sandDark, { y: 0.86 })];
    for (let i = 0; i < 8; i++) for (const z of [-0.3, 0.3]) ps.push(part(cyl(0.09, 0.07, 0.08, 6), STONE.brickDark, { x: -1.4 + i * 0.4, z, y: 0.96 }));
    return merge(ps);
  },
  // 佛塔（窣堵坡）：圆基座、覆钵（半球）、平头（方箱）、伞盖
  pagoda: () => merge([
    part(cyl(1.75, 1.85, 0.6, 16), STONE.sand, { y: 0.3 }),
    part(cyl(1.5, 1.6, 0.25, 16), STONE.sandDark, { y: 0.72 }),
    part(new THREE.SphereGeometry(1.45, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), STONE.white, { y: 0.84 }),
    part(box(0.55, 0.4, 0.55), STONE.sand, { y: 2.45 }),
    part(cyl(0.05, 0.05, 1.2, 6), STONE.dark, { y: 3.1 }),
    part(cyl(0.5, 0.5, 0.06, 10), STONE.sandDark, { y: 3.0 }),
    part(cyl(0.38, 0.38, 0.06, 10), STONE.sandDark, { y: 3.3 }),
    part(cyl(0.26, 0.26, 0.06, 10), STONE.sandDark, { y: 3.6 }),
  ]),
  // 水池：石边（池水是平铺的，另外画）
  pool: () => merge([part(new THREE.TorusGeometry(1, 0.08, 6, 24), STONE.sand, { y: 0.08, rx: Math.PI / 2, sx: 2.6, sy: 1.8 })]),
  // 山门柱（塔门的两根柱子；横梁在 extras 里画，跨在两柱之间）。要够高：入寺时镜头在山门外，视线要从横梁下面过去
  gateL: () => merge([part(box(0.6, 8.2, 0.6), STONE.sand, { y: 4.1 }), part(box(0.8, 0.3, 0.8), STONE.sandDark, { y: 0.15 })]),
  gateR: () => merge([part(box(0.6, 8.2, 0.6), STONE.sand, { y: 4.1 }), part(box(0.8, 0.3, 0.8), STONE.sandDark, { y: 0.15 })]),
};
// 石灯笼：石柱 + 灯头（四个都一样）
const lantern = () => merge([
  part(box(0.4, 0.15, 0.4), STONE.sandDark, { y: 0.07 }),
  part(cyl(0.12, 0.15, 0.9, 6), STONE.sand, { y: 0.6 }),
  part(box(0.42, 0.35, 0.42), STONE.sand, { y: 1.2 }),
  part(box(0.22, 0.2, 0.43), STONE.flame, { y: 1.2 }),
  part(new THREE.ConeGeometry(0.38, 0.3, 4), STONE.sandDark, { y: 1.53, ry: Math.PI / 4 }),
]);
for (const k of Object.keys(WORLD.blocks)) if (k.startsWith('lantern')) MODELS[k] = lantern;

// ---------- 照占地画的（#73 新地图：墙、台、栏杆、佛塔、菩提树）：以占地的中心为原点 ----------
// 墙的长短、方向每一段都不一样，所以每个障碍各有一个照它的占地做的样子。先用简单的形状，#73 第 2 步换成真的建筑
const extent = (poly) => { const xs = poly.map((p) => p[0]), zs = poly.map((p) => p[1]); return { w: Math.max(...xs) - Math.min(...xs), d: Math.max(...zs) - Math.min(...zs) }; };
const brickWall = (h) => (poly) => () => { const { w, d } = extent(poly); return merge([part(box(w - 0.2, h, d - 0.2), STONE.brick, { y: h / 2 }), part(box(w, 0.25, d), STONE.brickDark, { y: h + 0.12 })]); };
const platform = (h, col = STONE.sand) => (poly) => () => { const { w, d } = extent(poly); return merge([part(box(w, h, d), col, { y: h / 2 }), part(box(w - 0.4, 0.08, d - 0.4), STONE.sandDark, { y: h + 0.04 })]); };
const railing = (poly) => () => {
  const { w, d } = extent(poly), along = w >= d, len = along ? w : d, n = Math.max(1, Math.round(len / 1.6)), ps = [];
  for (let i = 0; i <= n; i++) { const t = -len / 2 + (len * i) / n; ps.push(part(box(0.22, 1.1, 0.22), STONE.sand, { x: along ? t : 0, z: along ? 0 : t, y: 0.55 })); }
  for (const y of [0.35, 0.65, 0.95]) ps.push(part(box(along ? len : 0.08, 0.1, along ? 0.08 : len), STONE.sandDark, { y }));
  return merge(ps);
};
const bodhiBase = () => {
  const ps = [part(cyl(0.45, 0.7, 3.2, 8), STONE.wood, { y: 1.6 })];
  for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; ps.push(part(box(0.16, 0.6, 0.16), STONE.sand, { x: Math.cos(a) * 1.0, z: Math.sin(a) * 1.0, y: 0.3 })); }
  return ps;
};
const bodhiLeaves = () => BODHI_CROWNS.map(([x,y,z,r]) =>
  part(new THREE.IcosahedronGeometry(r,0), y>4 ? STONE.leaf : STONE.leafDark, {x,y,z}));
const bodhi = () => merge([...bodhiBase(),...bodhiLeaves()]);
const SHAPES = [
  [/^hall[WES]/, brickWall(4.4)],             // 大殿的墙
  [/^court\d+/, brickWall(2.8)],              // 院落的墙
  [/^lecture\d+Wall/, brickWall(3.2)],        // 讲堂的墙
  [/^lecture\d+Seat$/, platform(0.7)],        // 讲坛
  [/^altar$/, platform(1.0, STONE.sandDark)], // 佛座（佛像在 #74）
  [/^dais$/, platform(0.8)],                  // 说法场的讲座
  [/^rail[WE]/, railing],                     // 石栏
];
// 照现在的 WORLD 做（院落数是后台设定，地图可能在载入之后才换，#73）：照占地做的样子会被换掉，手工做的（香炉、钟……）不动
export function fitModels() {
  for (const [k, poly] of Object.entries(WORLD.blocks)) {
    if (MODELS[k] && !MODELS[k].fit) continue;
    const hit = SHAPES.find(([re]) => re.test(k)); if (!hit) continue;
    const make = hit[1](poly); make.fit = true; MODELS[k] = make;
  }
  if (WORLD.blocks.stupa) MODELS.stupa = () => MODELS.pagoda().scale(1.45, 1.45, 1.45); // 佛塔：石塔的样子放大
  if (WORLD.blocks.bodhi) MODELS.bodhi = bodhi;
  for (const k of Object.keys(WORLD.blocks)) if (k.startsWith('lantern')) MODELS[k] = lantern;
}
fitModels();

// 多边形的中心（摆模型用）
const center = (poly) => ({ x: poly.reduce((s, p) => s + p[0], 0) / poly.length, z: poly.reduce((s, p) => s + p[1], 0) / poly.length });

// ---------- 可走范围以外的：塔门横梁、石板路 ----------
// 大殿、院落、石栏、菩提树都是障碍，照占地画（上面的 SHAPES）。#73 第 2 步换成真的建筑（回廊、屋顶、柱子……）
function extras() {
  const ps = [];
  const gate = WORLD.blocks.gateL && center(WORLD.blocks.gateL), gateR = WORLD.blocks.gateR && center(WORLD.blocks.gateR);
  // 塔门的横梁：三道，跨在两根柱子之间，两头翘起
  if (gate && gateR) {
    const w = gateR.x - gate.x + 1.6, cx = (gate.x + gateR.x) / 2;
    for (const [i, y] of [7.0, 7.5, 8.0].entries()) {
      ps.push(part(box(w, 0.22, 0.4), STONE.sand, { x: cx, y, z: gate.z }));
      for (const s of [-1, 1]) ps.push(part(box(0.3, 0.32, 0.42), STONE.sandDark, { x: cx + s * (w / 2), y: y + 0.08, z: gate.z, rz: s * 0.4 }));
      if (i < 2) for (const dx of [-1, 0, 1]) ps.push(part(box(0.14, 0.3, 0.3), STONE.sandDark, { x: cx + dx * 0.9, y: y + 0.24, z: gate.z }));
    }
  }
  return merge(ps);
}

// 石板路：从山门沿着大道到大殿门口，平铺在地上（不挡路）
function path() {
  const ps = [], zs = WORLD.walk.map((p) => p[1]), z0 = WORLD.regions?.hall ? WORLD.regions.hall.door.z + 0.6 : Math.min(...zs) + 1, z1 = Math.max(...zs) - 0.6;
  for (let z = z0; z <= z1; z += 0.9) ps.push(part(box(2.0, 0.02, 0.8), STONE.flag, { z, y: 0.012 }));
  return merge(ps);
}

// 把寺院加进场景；回传 { objects: { burner: mesh, ... }（可以点的物件）, glow（灯笼的火光，时辰决定多亮） }
export function buildTemple(scene, options = null, surfaces = null) {
  style = options;
  fitModels();
  const mat = surfaces?.material('stone') || flatMaterial();
  const objects = {};
  const meshes = [], roofs = [], bins = new Map();
  let leafFallback=null, leafCards=null;
  function setFoliage(texture){
    if(!leafFallback || (leafCards?.material.map??null)===texture)return;
    if(leafCards){
      scene.remove(leafCards);
      leafCards.geometry.dispose();leafCards.material.dispose();leafCards.dispose();
      leafCards=null;
    }
    leafFallback.visible=!texture;
    if(texture){
      leafCards=createBodhiCards(texture);
      leafCards.position.copy(leafFallback.position);
      scene.add(leafCards);
    }
  }
  const append = (g,kind,c={x:0,z:0}) => {
    g.translate(c.x,0,c.z);const key=`${Math.floor(c.x/20)}:${Math.floor(c.z/20)}:${kind}`;
    if(!bins.has(key))bins.set(key,{kind,parts:[]});bins.get(key).parts.push(g);
  };
  // 灯笼的火光：不受光照影响的材质（晚上看起来是亮的），大家共用一个，index.js 照时辰调颜色
  const glow = new THREE.MeshBasicMaterial({ color: STONE.flame });
  const glowGeo = new THREE.BoxGeometry(0.26, 0.22, 0.46);
  for (const [key, poly] of Object.entries(WORLD.blocks)) {
    const make = MODELS[key]; if (!make) continue;
    const c = key in WORLD.objects ? WORLD.objects[key] : center(poly);
    if(key==='bodhi'&&options){
      const base=bodhiBase(),leaves=bodhiLeaves();
      append(merge(base),'wood',c);
      leafFallback=new THREE.Mesh(merge(leaves),flatMaterial());
      [...base,...leaves].forEach(g=>g.dispose());
      leafFallback.position.set(c.x,0,c.z);
      leafFallback.castShadow=true;leafFallback.receiveShadow=true;
      scene.add(leafFallback);
      continue;
    }
    const geometry=make(),kind=/^(hall[WES]|court\d+|lecture\d+Wall)/.test(key)?'brick':'stone';
    if(key in WORLD.objects){const mesh=new THREE.Mesh(worldUV(geometry),mat);mesh.position.set(c.x,0,c.z);mesh.userData.object=key;mesh.castShadow=true;mesh.receiveShadow=true;scene.add(mesh);meshes.push(mesh);objects[key]=mesh;}
    else append(geometry,kind,c);
    if (key.startsWith('lantern')) { const g = new THREE.Mesh(glowGeo, glow); g.position.set(c.x, 1.2, c.z); scene.add(g);meshes.push(g); }
  }
  append(extras(),'stone');
  if(!options)append(path(),'stone');
  // 古印度精舍的柱头、檐带与平顶回廊。柱子只落在现有墙的占地上，不新增碰撞。
  if(options){for(const [id,r]of Object.entries(WORLD.regions||{})){
    const xs=r.poly.map(p=>p[0]),zs=r.poly.map(p=>p[1]),x0=Math.min(...xs),x1=Math.max(...xs),z0=Math.min(...zs),z1=Math.max(...zs),h=id==='hall'?5.6:4.2,ps=[],roof=[];
    append(part(new THREE.BoxGeometry(x1-x0,.02,z1-z0),STONE.flag,{x:(x0+x1)/2,y:.015,z:(z0+z1)/2}),'paving');
    if(id==='hall')append(part(box(x1-x0,4.4,.2),STONE.brick,{x:(x0+x1)/2,y:2.2,z:z0-.11}),'brick');
    for(const x of [x0,x1])for(const z of [z0+.6,z1-.6]){
      ps.push(part(cyl(.26,.32,h,12),STONE.sand,{x,y:h/2,z}));
      ps.push(part(box(.8,.22,.8),STONE.sandDark,{x,y:h,z}));}
    roof.push(part(box(x1-x0+1,.3,z1-z0+1),STONE.sandDark,{x:(x0+x1)/2,y:h+.2,z:(z0+z1)/2}));
    append(merge(ps),'stone',{x:0,z:0});ps.forEach(g=>g.dispose());
    const mesh=new THREE.Mesh(worldUV(merge(roof)),surfaces?.material('wood')||mat);
    mesh.castShadow=true;mesh.receiveShadow=true;
    roof.forEach(g=>g.dispose());scene.add(mesh);meshes.push(mesh);roofs.push({mesh,poly:r.poly});
  }}
  for(const {kind,parts}of bins.values()){const geometry=worldUV(merge(parts),kind==='brick'?.56:1,kind==='brick'?.4:1);parts.forEach(g=>g.dispose());varyGeometry(geometry,options?.variation.on?options.variation.strength:0);const mesh=new THREE.Mesh(geometry,surfaces?.material(kind)||mat);mesh.castShadow=kind!=='paving';mesh.receiveShadow=true;scene.add(mesh);meshes.push(mesh);}
  return {objects,glow,setFoliage,update(viewer){for(const r of roofs)r.mesh.visible=!inPolygon(viewer.x,viewer.z,r.poly);},configure(next){for(const m of meshes)if(m.geometry!==glowGeo)varyGeometry(m.geometry,next.variation.on?next.variation.strength:0);},dispose(){
    setFoliage(null);
    if(leafFallback){scene.remove(leafFallback);leafFallback.geometry.dispose();leafFallback.material.dispose();}
    for(const m of meshes){scene.remove(m);if(m.geometry!==glowGeo)m.geometry.dispose();}glowGeo.dispose();glow.dispose();if(!surfaces)mat.dispose();}};
}
