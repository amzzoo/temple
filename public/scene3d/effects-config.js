// 只管本机画面，不写服务器 cfg。数字边界是前台效果的操作范围。
export const EFFECTS = [
  ['smooth','fx_smooth','detail',6,24,2,12],
  ['monkSmooth','fx_monkSmooth','detail',1,3,1,2],
  ['bevel','fx_bevel','amount',0,0.12,0.01,0.04],
  ['bricks','fx_bricks','distance',4,32,1,16],
  ['paving','fx_paving','size',0.5,2,0.1,1],
  ['variation','fx_variation','strength',0,0.5,0.02,0.18],
  ['terrain','fx_terrain','strength',0,1,0.05,0.5],
  ['tiling','fx_tiling','strength',0,1,0.05,0.7],
  ['tilingFar','fx_tilingFar','distance',6,40,1,16],
  ['grass','fx_grass','density',0.1,2,0.1,0.7],
  ['gravel','fx_gravel','density',0.1,2,0.1,0.5],
  ['leaves','fx_leaves','density',0.1,2,0.1,0.4],
  ['contact','fx_contact','strength',0,0.7,0.05,0.3],
  ['normals','fx_normals','strength',0,1,0.05,0.35],
  ['anisotropy','fx_anisotropy','samples',1,16,1,4],
  ['photo','fx_photo'],
  ['lamps','fx_lamps','strength',0,2,0.1,1],
  ['sunShadows','fx_sunShadows'],
  ['horizon','fx_horizon'],
  ['treeCards','fx_treeCards'],
  ['geometryStream','fx_geometryStream'],
  ['crowd','fx_crowd'],
  ['resolution','fx_resolution','scale',0.5,1.5,0.05,1], // 渲染解析度（#74）：自动上限的倍数；1 = 原来的（低功耗 1×、其他最多 1.5×），关掉也是原来的 // 远处人群（#116）：名单外的真人画成简化的人群（格子人数是真的，位置是大概的）
];
export const defaults = (mobile=false) => Object.fromEntries(EFFECTS.map(([id,,param,,,,value]) => {
  const on = !(mobile && ['grass','leaves','normals','contact','sunShadows'].includes(id));
  const initial=mobile&&id==='monkSmooth'?1:value;
  return [id, param ? {on, [param]:initial} : {on}];
}));
export function normalizeEffects(raw,mobile=false){
  const out=defaults(mobile);
  for(const [id,,param,min,max] of EFFECTS){const v=raw?.[id];if(!v||typeof v!=='object')continue;
    if(typeof v.on==='boolean')out[id].on=v.on;
    if(param&&Number.isFinite(v[param]))out[id][param]=Math.min(max,Math.max(min,v[param]));
  }return out;
}
// 画面的像素比：自动上限（低功耗设备 1，其他最多 1.5，不超过设备的）× 访客选的倍数；最低 0.5、最高 2
export function pixelRatio(device,lowPower,o){const auto=Math.min(device||1,lowPower?1:1.5),k=o?.on?o.scale:1;return Math.min(2,Math.max(.5,Math.round(auto*k*100)/100));}
export function seeded(seed=73){return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};}
export const bounds = poly => ({x0:Math.min(...poly.map(p=>p[0])),x1:Math.max(...poly.map(p=>p[0])),z0:Math.min(...poly.map(p=>p[1])),z1:Math.max(...poly.map(p=>p[1]))});
export function inPolygon(x,z,poly){let yes=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const [a,b]=poly[i],[c,d]=poly[j];if((b>z)!==(d>z)&&x<(c-a)*(z-b)/(d-b)+a)yes=!yes;}return yes;}
