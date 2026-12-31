// 查接缝用：龙宫短片里「城门」和「大殿里」两段（#788）
import film from '../../video/scenes/naga.mjs';
export default { map: 'naga', shots: [film.shots[2], film.shots[4]].map((s) => ({ ...s, secs: 4 })) };
