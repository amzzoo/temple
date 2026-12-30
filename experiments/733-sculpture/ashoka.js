import {lions} from './lion.js';
export {light} from './carving.js';
export const views={front:[.88,.81,2.71,0,.68,0,34],side:[1.81,.61,1.97,0,.69,0,37],far:[2.8,1.31,6,0,.67,0,23]};
export const build=T=>lions(T,true,false);
export const buildFar=T=>lions(T,true,true);
