// 查高精度件载入用：忉利天、须弥山各一段（#788）
import traya from '../../video/scenes/trayastrimsa.mjs'; import sumeru from '../../video/scenes/sumeru.mjs';
export default { map: 'trayastrimsa', shots: [{ ...traya.shots[0], secs: 2 }, { ...sumeru.shots[0], map: 'sumeru', secs: 2 }] };
