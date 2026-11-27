// V6.7.29 (#168): 29/23 px, 280 ms 互补遮罩，最多 60 个其他访客使用 VAT。
// 调用方只传服务器已确认的个人。格子统计由 crowd.js 单独画。
export const MONK_ATLAS = Object.freeze({"width": 3072, "height": 1536, "cell": 96, "columns": 32, "rows": 16, "azimuths": 8, "elevations": 2, "clip_columns": [8, 12, 8, 4]});
export const MONK_FRAMES = {vat:{clips:[{"name": "idle", "start": 0, "frames": 16}, {"name": "walk", "start": 16, "frames": 24}, {"name": "bow", "start": 40, "frames": 34}, {"name": "sit", "start": 74, "frames": 12}]},atlas:MONK_ATLAS};

export function createMonkLOD({nearLimit=60, enterPx=29, exitPx=23, fadeMs=280, incumbentBias=1.12}={}) {
  if(!Number.isInteger(nearLimit)||nearLimit<0||!(enterPx>exitPx&&exitPx>=0)||!(fadeMs>0)||!(incumbentBias>=1)) throw new RangeError("invalid LOD settings");
  const states=new Map();
  let lastTime=null;
  function update(actors,now,{connected=true,nearLimit:limit=nearLimit}={}) {
    if(!Number.isFinite(now)||!Number.isInteger(limit)||limit<0) throw new RangeError("invalid time or limit");
    const dt=lastTime===null?0:Math.max(0,now-lastTime);
    lastTime=now;
    const present=new Map();
    for(const a of actors) {
      if((!connected&&!a.own)||a.visible===false&&!a.own) continue;
      if(typeof a.id!=="string"||!a.id||!Number.isFinite(a.px)||a.px<0||present.has(a.id)) throw new Error("invalid or duplicate actor");
      present.set(a.id,a);
    }
    if(!connected) states.clear();
    for(const id of states.keys()) if(!present.has(id)||present.get(id).own) states.delete(id);
    const ranked=[];
    for(const a of present.values()) {
      if(a.own) continue;
      let s=states.get(a.id);
      if(!s){s={weight:0,target:false};states.set(a.id,s);}
      s.weight=Math.max(0,Math.min(1,s.weight+(s.target?1:-1)*dt/fadeMs));
      if(a.px>(s.target?exitPx:enterPx)) ranked.push({a,s,score:a.px*(s.target?incumbentBias:1)});
    }
    ranked.sort((x,y)=>y.score-x.score||(x.a.id<y.a.id?-1:x.a.id>y.a.id?1:0));
    const desired=new Set(ranked.slice(0,limit).map(e=>e.a.id));
    for(const [id,s] of states) if(!desired.has(id))s.target=false;
    // If the user lowers the hard cap, drop the lowest-priority retiring slots immediately.
    const occupied=[...states].filter(([,s])=>s.weight>0).sort(([a],[b])=>Number(desired.has(b))-Number(desired.has(a))||present.get(b).px-present.get(a).px||(a<b?-1:a>b?1:0));
    for(const [,s] of occupied.slice(limit)){s.weight=0;s.target=false;}
    let reserved=0;
    for(const s of states.values())if(s.weight>0)reserved++;
    for(const {a,s} of ranked){
      if(!desired.has(a.id))continue;
      if(s.weight>0){s.target=true;continue;}
      if(reserved<limit){s.target=true;reserved++;}else{s.target=false;}
    }
    const near=[],far=[];
    let ownCount=0;
    for(const a of present.values()){
      if(a.own){ownCount++;if(ownCount>1)throw new Error("multiple local actors");near.push({actor:a,coverage:1});continue;}
      const w=states.get(a.id).weight;
      // Shared screen-space hash h: near draws h<w; far draws h>=w.
      if(w>0)near.push({actor:a,coverage:w});
      if(w<1)far.push({actor:a,coverage:w-1});
    }
    return {near,far,unique:present.size,nearOther:near.length-ownCount,triangles:near.length*1818+far.length*2};
  }
  function reset(){states.clear();lastTime=null;}
  return {update,reset};
}

export function sampleMonkAnimation(manifest,name,phase,{oneShot=name==="bow",relativeYaw=0,elevation=10}={}){
  const clips=manifest.vat.clips, i=clips.findIndex(c=>c.name===name);
  if(i<0||!Number.isFinite(phase)||!Number.isFinite(relativeYaw)||!Number.isFinite(elevation))throw new Error("invalid clip or phase");
  const c=clips[i],a=manifest.atlas;
  const p=oneShot?Math.min(1,Math.max(0,phase)):((phase%1)+1)%1;
  const q=Math.min(p*c.frames,c.frames-1+(oneShot?0:1));
  const frame=Math.min(c.frames-1,Math.floor(q));
  const next=oneShot?Math.min(frame+1,c.frames-1):(frame+1)%c.frames;
  const count=a.clip_columns[i],offset=a.clip_columns.slice(0,i).reduce((x,y)=>x+y,0);
  const az=((Math.round(relativeYaw/(2*Math.PI/a.azimuths))%a.azimuths)+a.azimuths)%a.azimuths;
  const angles=a.elevation_degrees??[10,40];
  let level=0;
  for(let j=1;j<angles.length;j++)if(Math.abs(elevation-angles[j])<Math.abs(elevation-angles[level]))level=j;
  return {a:c.start+frame,b:c.start+next,mix:next===frame?0:q-frame,col:offset+Math.min(count-1,Math.floor(p*count)),row:level*a.azimuths+az};
}

// 近、远使用相同的像素噪声及互补阈值；人物本来的淡出再用独立阈值。
export function patchMonkFade(src, near) {
  return src.replace('void main() {', `
varying vec2 vMonkFade;
float monkHash(vec2 pixel) {
  return fract(sin(dot(floor(pixel),vec2(12.9898,78.233)))*43758.5453);
}
void main() {
  float lodHash=monkHash(gl_FragCoord.xy);
  if (${near?'lodHash >= vMonkFade.y':'lodHash < vMonkFade.y'}) discard;
  if (vMonkFade.x < .999 && monkHash(gl_FragCoord.xy + vec2(37.,19.)) >= vMonkFade.x) discard;
`);
}
