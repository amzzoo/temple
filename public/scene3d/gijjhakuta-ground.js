// 灵鹫山山坡的高度（画面用，不管哪里走得到）；近处的画面和 art/vista/gijjhakuta.py 都从这里拿。
import {station} from '../shared/gijjhakuta.js';

const {sin,cos,abs,max,min}=Math, mix=(a,b,t)=>a+(b-a)*t;
export function ground(x,z){
  const {d,y}=station(x,z), t=max(0,min(1,(d-4)/10));
  const hill=20-z*.37-.013*max(abs(x)-29,0)**2-.06*max(-z-53,0)**2;
  const cut=max(0,min(1,(-x-13)/27))*max(0,min(1,(d-4)/6));
  const h=mix(y-.7-.13*d,hill+2*sin(x*.19+z*.06)+sin(z*.34)+.36*cos(z*.79+x*.33),t*t*(3-2*t))-cut*19, k=(h+1.6)/.4; // 低过谷底的地方平平地接到谷里
  return k>9?h:-1.6+.4*Math.log(1+Math.exp(k));
}
