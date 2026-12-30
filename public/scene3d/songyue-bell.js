// 静山寺 · 嵩岳寺食堂前的铁钟和木架（#763）：Codex 作的 E9，提交 831eb46a7ed6d2d4ceefb3b6f64ac1768319a32e（experiments/733-e9/model.js）。碑：「食堂前古鐵鍾者，重千斤，函二十石，正光年中寺僧之所造也」。
// 钟形、木架都是设计，钟上没有字。搬进来时只改了：木架、石垫放进本场景的木、石，钟体用本场景的材质（锈斑在 songyue-look.js 的 iron）。造型、尺寸没有改。+Z 是正面。
import * as T from '../vendor/three.module.min.js';
import { place } from './foguang-kit.js';
import { tools } from './songyue-hall.js';

export function bell(S,body){ // body：钟体自己的一桶
 const {cos,sin}=Math,t=tools(S),cast=tools({low:S.low,wood:body,stone:body,wall:body,roof:body});let {box,lathe,rod}=t;
 const put=(g,c,x,y,z,tilt=0,yaw=0,roll=0)=>now.put(g,c,place(x,y,z,yaw,tilt,roll));let now=t;
 const wood=0x68402b,dark=0x462d21,iron=0x514b45,edge=0x75665a;
 for(const s of [-1,1]){
   const x=s*1.14;
   box(x,.092,0,.55,.18,1.91,0xb4a592);
   box(x,.293,0,.32,.24,1.84,wood);
   box(x,1.777,0,.266,2.89,.266,wood);
   for(const f of [-1,1]){
     put(new T.BoxGeometry(.145,.164,1.02),wood,x,.751,f*.436,f*.87);
     rod([x,.712,f*.124],[x,.712,f*.154],.038,.038,dark,8)
   }
   box(x,2.92,0,.38,.162,.35,dark);
   box(x,3.266,0,.162,.14,.17,wood);
   put(new T.BoxGeometry(.167,.85,.165),wood,s*.846,2.65,0,0,0,s*.785)
 }
 box(0,3.114,0,3.03,.265,.288,wood);
 now=cast;({box,lathe,rod}=cast);
 // 连续外壁、唇边和内腔。轮廓及壁厚均为设计。
 const shell=[[.691,.84],[.703,.851],[.703,.893],[.682,.912],[.657,1.02],
 [.638,1.17],[.606,1.67],[.592,1.98],[.581,2.111],[.554,2.21],[.496,2.285],
 [.39,2.348],[.234,2.39],[.106,2.403],[0,2.403]];
 lathe(0,0,0,shell.concat([[0,2.327],[.22,2.312],[.36,2.277],[.45,2.22],
 [.51,2.122],[.538,1.96],[.555,1.67],[.589,1.17],[.61,1],[.633,.84],[.691,.84]]),iron,48);
 for(const [y,r] of [[1.013,.664],[1.054,.658],[1.99,.598],[2.028,.596],[2.131,.582]]){
   put(new T.TorusGeometry(r,.008,5,48),edge,0,y,0,Math.PI/2)
 }
 for(const a of [.68,.68+Math.PI]){
   for(let i=1;i<shell.length-1;i++){
     const at=([r,y])=>[r*sin(a),y,r*cos(a)];
     rod(at(shell[i-1]),at(shell[i]),.006,.006,edge,5)
   }
 }
 for(const s of [-1,1]){
   const disc=(r,d,z,c)=>put(new T.CylinderGeometry(r,r,d,32),c,0,1.32,z*s,Math.PI/2);
   disc(.163,.069,.626,iron);disc(.119,.028,.665,edge);disc(.092,.022,.683,iron);
   put(new T.TorusGeometry(.142,.011,6,32),edge,0,1.32,.662*s)
 }
 lathe(0,2.386,0,[[.21,0],[.183,.045],[.09,.061],[0,.061]],edge,24);
 put(new T.TorusGeometry(.161,.045,8,28),iron,0,2.44,0);
 // 环扣在钟钮内穿过，两脚跨梁。
 for(const f of [-1,1]){
   box(0,2.96,.16*f,.08,.61,.035,iron);
   box(0,2.655,.118*f,.08,.042,.11,edge)
 }
 box(0,3.27,0,.08,.036,.354,iron);
 box(0,2.542,0,.068,.035,.203,iron);
 for(const f of [-1,1])box(0,2.59,f*.084,.068,.139,.035,iron);
}
