import {TextureLoader} from '../vendor/three.module.min.js';
import {normalizeEffects} from './effects-config.js';
import {buildTemple} from './temple.js';
import {createSurfaces,worldUV} from './materials.js';
import {createWalls} from './walls.js';
import {createPaving} from './paving.js';
import {createGrass} from './grass.js';
import {createGravel} from './gravel.js';
import {createLeaves} from './leaves.js';
import {createContact} from './contact.js';
import {createHorizon} from './horizon.js';
const STORAGE='js_effects_v1';
export function createEffects(scene,world,mobile,ground,maxAnisotropy=1,outsideColor=0x4a5640){
 let saved=null;try{saved=JSON.parse(localStorage.getItem(STORAGE));}catch{}
 const limits=Object.freeze({anisotropy:Math.max(1,maxAnisotropy)});
 const loader=new TextureLoader();
 let options=normalizeEffects(saved,mobile);const surfaces=createSurfaces(limits.anisotropy,url=>loader.loadAsync(url));
 ground.material.dispose();ground.material=surfaces.material('ground');worldUV(ground.geometry,10);
 let temple=buildTemple(scene,options,surfaces);const walls=createWalls(scene,world,surfaces.material('brickDetail'));
 const paving=createPaving(scene,world,surfaces.material('paving'),options.paving);
 const scatter={grass:createGrass(scene,world,options.grass),gravel:createGravel(scene,world,options.gravel),leaves:createLeaves(scene,world,options.leaves)};
 const contact=createContact(scene,world);surfaces.configure(options);
 const horizon=createHorizon(scene,world,outsideColor);
 horizon.configure(options.horizon.on);
 const api={
  get temple(){return temple;},get options(){return structuredClone(options);}, limits,
  get lampOptions(){return options.lamps;},get sunShadows(){return options.sunShadows.on;},
  configure(patch){const before=options,next=normalizeEffects(Object.fromEntries(Object.keys(options).map(k=>[k,{...options[k],...patch?.[k]}])),mobile);
   options=next;
   if(JSON.stringify(before.smooth)!==JSON.stringify(next.smooth)||JSON.stringify(before.bevel)!==JSON.stringify(next.bevel)){const glow=temple.glow.color.clone();temple.dispose();temple=buildTemple(scene,options,surfaces);temple.glow.color.copy(glow);}
   temple.configure(options);surfaces.configure(options);
   horizon.configure(options.horizon.on);
   if(JSON.stringify(before.paving)!==JSON.stringify(next.paving))paving.configure(next.paving);
   for(const [k,m]of Object.entries(scatter))if(JSON.stringify(before[k])!==JSON.stringify(next[k]))m.configure(next[k]);
   try{localStorage.setItem(STORAGE,JSON.stringify(options));}catch{}
  },
  reset(){api.configure(normalizeEffects(null,mobile));},
  update(eye,positions,viewer=eye,view=null){temple.update(viewer);walls.update(eye,options.bricks,options.variation.on?options.variation.strength:0,view);for(const m of Object.values(scatter))m.update(eye);contact.update(options.contact,positions);},
  debug:()=>({options:structuredClone(options),walls:walls.debug(),scatter:Object.fromEntries(Object.entries(scatter).map(([k,m])=>[k,m.debug()])),contact:contact.debug()}),
  dispose(){temple.dispose();walls.dispose();paving.dispose();Object.values(scatter).forEach(m=>m.dispose());contact.dispose();horizon.dispose();surfaces.dispose();},
 };return api;
}
