import * as T from '../vendor/three.module.min.js';
import { elevation } from '../shared/land.js';
import { PINES, northTrail, trailGeometry } from './foguang-trail.js';
import { trailMesh as samyeTrail } from './samye-trail.js';
import { clearDeck, dawnMesh } from './dawn-terrace.js';
import { trailMesh as mogaoTrail } from './mogao-trail.js';
import { trailMesh as songyueTrail } from './songyue-trail.js';
import { deckMesh } from './sunset-deck.js';

// Read the Blender export. Vertices are packed without alignment padding.
export function unpack(buffer) {
  const data = new DataView(buffer);
  const n = data.getUint32(0, true);
  const headers = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, n)));
  let offset = 4 + n;
  const linear = Array.from({ length: 256 }, (_, i) => new T.Color().setRGB(i / 255, 0, 0, T.SRGBColorSpace).r);
  const parts = new Map();
  for (const [name, x, y, z, unit, nv, ni] of headers) {
    const geometry = new T.BufferGeometry();
    const points = new Float32Array(3 * nv), colors = new Float32Array(3 * nv);
    const surface = new Uint8Array(nv);
    for (let i = 0; i < nv; i++, offset += 10) {
      for (let j = 0; j < 3; ++j) {
        points[3*i+j] = unit * data.getInt16(offset + j * 2, true);
        colors[3*i+j] = linear[data.getUint8(offset + 6 + j)];
      }
      surface[i] = data.getUint8(offset+9);
    }
    const tri = nv < 65536 ? new Uint16Array(ni) : new Uint32Array(ni);
    for (let i = 0; i < ni; i++, offset += 4) tri[i] = data.getUint32(offset, true);
    geometry.setAttribute('position', new T.BufferAttribute(points, 3));
    geometry.setAttribute('color', new T.BufferAttribute(colors, 3));
    geometry.setAttribute('surface', new T.BufferAttribute(surface, 1));
    geometry.setIndex(new T.BufferAttribute(tri, 1));
    geometry.computeVertexNormals();
    geometry.computeBoundingBox();
    parts.set(name, { geometry, x, y, z });
  }
  if (offset !== buffer.byteLength) throw new Error('Invalid mesh length');
  return parts;
}

// Multi-scale grain for stone, tile, timber and earth. Values are linear.
function grain() {
  const n = 256, pixels = new Uint8Array(n*n);
  let seed = 527;
  const random = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
  const values = Float32Array.from(pixels, () => .82);
  for (let pitch = 1; pitch <= 64; pitch *= 2) {
    const side = n / pitch;
    const grid = Float32Array.from({ length: side * side }, () => (random()-.5)*.159);
    const sample = (x,y) => grid[(x%side)+(y%side)*side];
    for (let i=0; i<n*n; i++) {
      const u = (i%n)/pitch, v = Math.floor(i/n)/pitch;
      const a = Math.floor(u), b = Math.floor(v);
      const row = j => T.MathUtils.lerp(sample(a,j), sample(a+1,j), u-a);
      values[i] += T.MathUtils.lerp(row(b),row(b+1),v-b);
    }
  }
  pixels.set(values.map(x => 255 * Math.min(x,1)));
  const map = new T.DataTexture(pixels,n,n,T.RedFormat);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.magFilter = T.LinearFilter;
  map.minFilter = T.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.needsUpdate = true;
  return map;
}

function surfaces(night) {
  const mat = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide, flatShading: false });
  const patina = { value: grain() };
  mat.addEventListener('dispose', () => patina.value.dispose()); // 不挂在材质的属性上，离开时一起放掉（每来一次漏一张，#758）
  mat.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, { patina, night });
    shader.vertexShader = 'attribute float surface; varying float tag; varying vec2 grainUV;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>', `#include <begin_vertex>
      tag = surface;
      grainUV = (position.xz + position.y * vec2(.54,.82)) * .34;`);
    shader.fragmentShader = 'uniform sampler2D patina; uniform float night; varying float tag; varying vec2 grainUV;\n'+shader.fragmentShader.replace(
      '#include <color_fragment>', `#include <color_fragment>
      float stain = texture2D(patina,grainUV).r * texture2D(patina,grainUV*.163).r;
      diffuseColor.rgb *= .25 + stain * 1.07;
      if (tag > .5 && tag < 1.5) totalEmissiveRadiance += vec3(1.,.42,.09) * (1.3 + night);
      if (tag > 4.5) totalEmissiveRadiance += vec3(.16,.068,.008);`);
  };
  return mat;
}

function skyDome(scene) {
  const uniforms = {
    zenith: { value: new T.Color() }, haze: { value: new T.Color() },
    glow: { value: new T.Color() }, sunDir: { value: new T.Vector3() },
  };
  const sky = new T.Mesh(new T.SphereGeometry(280,40,24), new T.ShaderMaterial({
    side: T.BackSide, depthWrite: false, uniforms,
    vertexShader: `varying vec3 ray;
      void main(){ ray=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `varying vec3 ray; uniform vec3 haze,zenith,glow,sunDir;
      void main(){
        vec3 d=normalize(ray);
        float a=max(dot(d,sunDir),0.);
        vec3 c=mix(haze,zenith,pow(clamp(d.y*1.35,0.,1.),.69));
        c+=glow*(.34*pow(a,9.)+.37*pow(a,80.)+2.*smoothstep(.99938,.9996,a));
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`,
  }));
  sky.renderOrder = -10;
  scene.add(sky);
  return { sky, uniforms };
}

function water() {
  const mat = new T.MeshPhongMaterial({color:0x258991, specular:0xc4ffed, shininess:48, side:T.DoubleSide});
  const time = { value: 0 };
  mat.onBeforeCompile = s => {
    s.uniforms.clock = time;
    s.vertexShader = 'varying vec2 waveUV;\n'+s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nwaveUV=position.xz;');
    s.fragmentShader = 'varying vec2 waveUV; uniform float clock;\n'+s.fragmentShader.replace('#include <normal_fragment_maps>', `
      vec2 p=waveUV;
      float w=sin(p.y*9.+sin(p.x*2.+clock)+clock)*.06+sin(dot(p,vec2(2.2,31.))-clock)*.029;
      normal=normalize(normal+vec3(w,.018*sin(7.*p.x+clock),w*.4));
      float f=pow(1.-abs(dot(normal,normalize(vViewPosition))),3.);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.29,.64,.68),.54*f+w);
    `);
  };
  return { mat, time };
}

export function daylight(scene, camera, renderer, lowPower) {
  const { sky, uniforms } = skyDome(scene);
  const hemi = new T.HemisphereLight(), sun = new T.DirectionalLight();
  scene.add(hemi, sun, sun.target);
  scene.fog = new T.FogExp2(0xe4d9bd,.0108);
  sun.castShadow = true;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  const size = lowPower ? 1024 : 2048;
  sun.shadow.mapSize.set(size, size);
  Object.assign(sun.shadow.camera, {left:-32,right:32,top:32,bottom:-32,near:1,far:150});
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.normalBias = .026;
  sun.shadow.bias = -.00019;
  const night = { value:0 }, liquid = water(), mat = surfaces(night);
  let lastHour = -1;
  const c = new T.Color();
  function tick(focus,hour,t) {
    sky.position.copy(camera.position);
    liquid.time.value = t*.0008;
    const a = (hour-6)*Math.PI/12;
    const day = T.MathUtils.smoothstep(Math.sin(a),-.26,.24);
    const dusk = (1-T.MathUtils.smoothstep(Math.abs(Math.sin(a)),0,.55))*day;
    const mix = (color,dark,noon,dawn) => color.setHex(dark).lerp(c.setHex(noon),day).lerp(c.setHex(dawn),dusk);
    night.value = 1-day;
    mix(hemi.color,0x97b3dc,0xfffaff,0xffd6ae);
    mix(hemi.groundColor,0x705242,0xb39883,0xd49578);
    hemi.intensity = 1.12+day*.82;
    mix(sun.color,0xb0cafa,0xffefd3,0xffbb73);
    sun.intensity = 1.16+day*1.69;
    mix(uniforms.zenith.value,0x091933,0x4484b7,0x818fab);
    mix(uniforms.haze.value,0x344560,0xf2e7ce,0xffb575);
    mix(uniforms.glow.value,0x95c7e2,0xffffee,0xffce83);
    scene.fog.color.copy(uniforms.haze.value);
    if (Math.abs(hour-lastHour)>.04 || focus.distanceTo(sun.target.position)>6) {
      lastHour=hour;
      sun.target.position.copy(focus);
      uniforms.sunDir.value.set(.8*Math.cos(a)-.46, .36+.72*Math.abs(Math.sin(a)), .66).normalize();
      sun.position.copy(focus).addScaledVector(uniforms.sunDir.value,75);
      renderer.shadowMap.needsUpdate = true;
    }
  }
  return { tick, mat, lake:liquid.mat, night };
}

// 地形、水面、山和林子一直画；其余东西向 111 米以外不画
const always = /^(terrain|lake|path|ridges|scrub|forest)/;
export const drawn = (name, x, focusX) => always.test(name) || Math.abs(x-focusX)<111;

// 构件可以分批到：parts 是一开始就有的（不含人物），后来的用 add 加
export function populate(scene, parts, light) {
  const flat=light.mat.clone(); flat.flatShading=true; flat.onBeforeCompile=light.mat.onBeforeCompile;
  const buildings = [], objects = [], drums=[], distant=[];
  const occluders = /^(gate|bell|hall|.*[Tt]ower|pagoda|chorten.|hut.|wellHouse|stupa|tree\d+|cloister.|wall.|villa.|wheels|torana|pineHall|peakHall|lha.*)$/;
  const actions = {burner:'incense',bell:'bell',lampstand:'lamp'};
  function add(name, part) {
    if (/^scrub1(38|60)$/.test(name)) clearDeck(part);
    const {geometry,x,y,z}=part;
    const mesh=new T.Mesh(geometry,name==='lake'?light.lake:/^(hall|pineHall|peakHall|terrain|lha|stupa|drum|chorten|bell|burner|lampstand|pagoda)/.test(name)?light.mat:flat);
    mesh.name=name;
    if (name.startsWith('drum')) drums.push(mesh);
    mesh.position.set(x,y,z);
    mesh.receiveShadow=true;
    mesh.castShadow=!/^(terrain|lake|ridges|forest|scrub|leaves|court|mid|peak|platform|forecourt)/.test(name);
    scene.add(mesh);
    if (!always.test(name)) distant.push(mesh);
    if (occluders.test(name)) {
      const bounds=geometry.boundingBox.clone().translate(mesh.position);
      buildings.push({mesh,bounds});
    }
    if (Object.hasOwn(actions,name)) {
      mesh.userData.kind=actions[name];
      objects.push(mesh);
    }
    extras[name]?.(part);
  }
  // 跟着构件一起出现的：池水、匾额
  const extras={
    pool:pondWater,
    // 塔院西边通往佛光寺的石板路，和路尽头的松（用塔院原有那棵的形体）
    chortenE:()=>{ put(samyeTrail(flat),'samye-trail'); put(dawnMesh(flat),'dawn-terrace'); }, // 藏寺前院东边：通往桑耶寺的石板路；通往净琉璃世界的日出台
    hutW:()=>put(songyueTrail(flat),'songyue-trail'), // 菩提林北边通往嵩岳寺的小路
    path:()=>put(deckMesh(flat),'sunset-deck'), // 湖岸西头通往极乐世界的落日台：底下是水，要跟着地面第一批到
    garden:()=>put(mogaoTrail(flat),'mogao-trail'), // 松风院南边通往莫高窟的小路
    peak:()=>put(new T.Mesh(trailGeometry(),flat),'foguang-trail'),
    stupa:()=>put(new T.Mesh(northTrail(),flat),'jingshan-trail'), // 佛塔后面往径山寺的山路
    tree10:({geometry})=>{ for(const [x,z,ry,s] of PINES){ const mesh=new T.Mesh(geometry,flat); mesh.position.set(x,elevation(x,z)-.25,z); mesh.rotation.y=ry; mesh.scale.setScalar(s); put(mesh,'foguang-pine'); mesh.updateMatrixWorld(); buildings.push({mesh,bounds:geometry.boundingBox.clone().applyMatrix4(mesh.matrixWorld)}); } },
    hall:()=>plaqueAt('靜 山 寺',0,5.25,-11.89,1),
    pineHall:()=>plaqueAt('松 風 院',-44,13.25,-7.89,1),
    peakHall:()=>plaqueAt('雲 頂 院',-80,18.78,-18.29,.72),
  };
  function put(mesh,name){ mesh.name=name; mesh.castShadow=mesh.receiveShadow=true; scene.add(mesh); distant.push(mesh); }
  // The pool shares the lake shader, with its own water level.
  function pondWater() {
  const pond=new T.Mesh(new T.CircleGeometry(1,32),light.lake);
  pond.scale.set(2.32,1.54,1);
  pond.rotation.x=-Math.PI/2;
  pond.position.set(-8,.055,11);
  scene.add(pond);
  }
  function plaqueAt(label,x,y,z,scale) {
  const sign=document.createElement('canvas');
  sign.width=640; sign.height=180;
  const ctx=sign.getContext('2d');
  ctx.fillStyle='#f7ca75'; ctx.textAlign='center'; ctx.font='bold 138px "Songti SC",serif';
  ctx.fillText(label,320,141);
  const map=new T.CanvasTexture(sign); map.colorSpace=T.SRGBColorSpace;
  const plaque=new T.Mesh(new T.PlaneGeometry(2.82,.89),new T.MeshBasicMaterial({map,transparent:true}));
  plaque.position.set(x,y,z); plaque.scale.setScalar(scale);
  scene.add(plaque);
  }
  for (const [name, part] of parts) add(name, part);
  for (const [x,y,z] of [[0,3.1,-11.3],[-5,1.7,-4.8],[9,2.6,7],[-44,11,-7.6],[141,8,-10]]) {
    const lamp=new T.PointLight(0xffa146,15,8);
    lamp.position.set(x,y,z);
    scene.add(lamp);
  }
  const sight=new T.Raycaster(), dir=new T.Vector3();
  function clearView(camera,focus) {
    for (const mesh of distant) mesh.visible=drawn(mesh.name,mesh.position.x,focus.x);
    dir.subVectors(focus,camera.position);
    sight.far=dir.length()-.1;
    sight.set(camera.position,dir.normalize());
    for (const {mesh,bounds} of buildings) {
      if (!mesh.visible) continue;
      mesh.visible = !(mesh.name==='gate' && camera.position.z>15 && focus.z<16.5 || bounds.containsPoint(camera.position) ||
        (sight.ray.intersectsBox(bounds) && sight.intersectObject(mesh,false).length));
    }
  }
  function turnWheels(z,ms) {
    for (const drum of drums) {
      if (Math.abs(drum.position.z-z)>.64) continue;
      const dt=ms-(drum.userData.last ?? ms);
      if (dt<240) drum.rotation.y-=dt*.004;
      drum.userData.last=ms;
    }
  }
  return {add,objects,clearView,turnWheels};
}

// First crossing of the trail, including slopes where y=0 picking would miss.
export function trailHit(origin, direction) {
  const gap = d => origin.y+d*direction.y-elevation(origin.x+d*direction.x,origin.z+d*direction.z);
  if (gap(0)<=0) return null;
  for (let end=.4;end<180;end+=.4) {
    if (gap(end)>0) continue;
    let start=end-.4;
    for (let i=0;i<11;i++) {
      const mid=(start+end)/2;
      if (gap(mid)>0) start=mid; else end=mid;
    }
    return { x:Math.round((origin.x+end*direction.x)*100)/100, z:Math.round((origin.z+end*direction.z)*100)/100 };
  }
  return null;
}
