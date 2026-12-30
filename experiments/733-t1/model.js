import {hall} from '../733-t1/hall.js';
export {light} from '../733-t1/kit.js';
export const views={front:[0,3.7,56,0,6.3,0,31],side:[37,6.5,43,0,6,0,36],inside:[0,2.58,4.95,0,3.32,-2.3,68]};
export const walls=[];
hall(null,false,false,walls);
export const build=T=>hall(T,false,false);
export const buildFar=T=>hall(T,false,true);
