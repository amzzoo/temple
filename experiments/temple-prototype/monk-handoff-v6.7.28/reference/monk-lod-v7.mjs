// ChatGPT V6.7.29 experiment / #168. Pure CPU reference; not production integration.
// Input actors must be already authorized by the caller; aggregate crowd cells are separate.
// nearLimit excludes the local player; includes all fading-out VAT instances.
// Both shaders must use the SAME screen-space hash, near h < w, far h >= w.
// Relative yaw in radians; elevation in degrees; phase from shared action clock, not random visitor actions.
// Self-test: node --input-type=module -e "import fs from 'node:fs'; import {runSelfTests} from './reference/monk-lod-v7.mjs'; console.log(runSelfTests(JSON.parse(fs.readFileSync('./assets/manifest.json'))))"
// No WebGL compilation or FPS claim. Actual scene/GPU testing required.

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

export function runSelfTests(manifest){
  let count=0;
  function check(v,msg){if(!v)throw new Error(msg);count++;}
  const actor=(id,px,own=false)=>({id,px,own});
  const lod=createMonkLOD();
  const people=Array.from({length:1000},(_,i)=>actor(String(i),1000-i));
  people.push(actor("self",0,true));
  let r=lod.update(people,0);
  check(r.unique===1001&&r.near.length===1,"initial frame");
  r=lod.update(people,280);
  check(r.near.length===61&&r.far.length===940&&r.unique===1001,"1000 actors / cap");
  check(r.triangles===61*1818+940*2,"triangle count");
  let moved=people.map(a=>a.id==="0"?actor("0",0):a.id==="999"?actor("999",2000):a);
  r=lod.update(moved,300);
  check(r.nearOther===60,"retirement keeps cap");
  r=lod.update(moved,440);
  let n=r.near.find(x=>x.actor.id==="0"),f=r.far.find(x=>x.actor.id==="0");
  check(n&&f&&Math.abs(n.coverage-f.coverage-1)<1e-12,"complement fade");
  r=lod.update(moved,580);
  check(r.nearOther===59,"retired slot freed");
  r=lod.update(moved,860);
  check(r.nearOther===60&&r.near.some(x=>x.actor.id==="999"),"new entrant after retirement");
  r=lod.update([...moved].reverse(),861);
  check(r.nearOther===60&&r.near.some(x=>x.actor.id==="999"),"stable IDs on reorder");
  r=lod.update(moved,862,{nearLimit:10});
  check(r.nearOther<=10,"lowered cap");
  r=lod.update(moved,863,{connected:false});
  check(r.unique===1&&r.far.length===0&&r.near.length===1,"disconnect clears others immediately");
  lod.reset();
  const p=[actor("a",30)];
  lod.update(p,0);lod.update(p,280);
  r=lod.update([actor("a",25)],281);
  check(r.near.length===1,"exit hysteresis");
  lod.update([actor("a",20)],282);
  r=lod.update([actor("a",30)],422);
  check(r.near[0].coverage===.5,"reverse fade continuous");
  r=lod.update([actor("a",30)],492);
  check(r.near[0].coverage===.75,"reverse fade progresses");
  r=lod.update([{...actor("a",30),visible:false}],493);
  check(r.unique===0,"frustum cull immediate");
  let s=sampleMonkAnimation(manifest,"bow",1);
  check(s.a===73&&s.b===73&&s.col===27,"bow never wraps to idle");
  s=sampleMonkAnimation(manifest,"walk",23.5/24,{relativeYaw:-Math.PI/4,elevation:40});
  check(s.a===39&&s.b===16&&s.col===19&&s.row===15&&Math.abs(s.mix-.5)<1e-12,"walk wraps, angle rows");
  s=sampleMonkAnimation(manifest,"sit",0);
  check(s.a===74&&s.col===28,"sit starts correct region");
  return count;
}
