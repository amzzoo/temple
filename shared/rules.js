// 静山寺 · 唯一的规则表
// 服务器、浏览器（演示模式）、测试都读这一个文件。改规则只改这里。

import { buildWorld } from './world.js';

export const PROTOCOL = 13;         // 协议版本：前后端不一致时，服务器会请旧页面刷新
export const SEATS = 1000;          // 蒲团数 = 同时在寺最多人数（#73：大殿默认 1,000 个蒲团；名字表 32 × 32 装得下；上线前维护者在后台照机器调）
export const GRACE_MS = 60_000;     // 断线后保留座位和静坐状态的时间（显示为"暂离"）
export const TOLERANCE_MS = 1_000;  // 冷却判断的容差，吸收网络抖动
export const BOW_BACK_MS = 30_000;  // 被鞠躬后多久内鞠躬回去算"回礼"

// ---------- 寺院地图（单位：米；x 向东，z 向山门，hall 在 z 负方向） ----------
// 可走范围 = walk 多边形之内，且不在任何 blocks 多边形里。服务器用它检查每一次移动。
// 走路过程不同步：服务器和各个画面都按 WALK_SPEED 沿直线补出来。
export const WALK_SPEED = 2.4;      // 米/秒
export const MOVE_PER_SEC = 4;      // 每人每秒最多几次移动消息（任意 1 秒内）
export const REACH_SLACK = 0.5;     // 距离检查的容差（米），吸收网络延迟
// 地图由 shared/world.js 产生（#73：参考那烂陀寺放大，院落数是后台设定 courts，默认 COURTS）
// WORLD 是 let：院落数是后台设定（courts），服务器启动时、浏览器拿到 cfg 时用 setWorld() 换成那个院落数的地图。
// 载入 WORLD 的人看到的永远是最新的（ES 模块的 live binding）；用它算出东西存起来的（room.js 的障碍外框……）要自己看 WORLD 有没有换。
export let WORLD = buildWorld();
export function setWorld(opts) { WORLD = buildWorld(opts); return WORLD; }

// ---------- 随机名字（#7：只用随机法名，不能自己取名） ----------
// 服务器给每人一个编号 n（0 ≤ n < NAME_ADJ × NAME_NOUN，在寺中不重复）。
// 各语言在 i18n.js 里有两张表 name_adj（NAME_ADJ 个）和 name_noun（NAME_NOUN 个），
// 按 adj[n % NAME_ADJ] + noun[floor(n / NAME_ADJ)] 组合。
// 中文（简、繁）、日文、韩文是两个字的法名：adj 是第一个字，noun 是第二个字（例如 慧 + 明 = 慧明，韩文 혜명）；
// 英文、泰文、越南文是自然词（形容词 + 名词）。同一个编号在各语言里对应同一组字。
// 测试会检查表的长度、不重复、不是真实佛菩萨或历史人物的名号。
export const NAME_ADJ = 32;
export const NAME_NOUN = 32;

// 三类动作：
//   offering 供奉物：占一个位置、有寿命（香、灯，以后的花、水、果）
//   gesture  动作：瞬时、没有状态（钟、礼拜、鞠躬、合掌、木鱼）
//   counter  计数：累加（念珠）
// near: 要站在 WORLD.objects 里这个物件旁边才能做（服务器检查距离）
// reach: 有目标的动作（鞠躬），离目标几米内才能做（服务器检查距离，加 REACH_SLACK 容差）
// dur:  这个人做这个动作的动画有多长（毫秒）。这段时间内，快照和 join 里的人会带上 act{a, t0, to?}，
//       后进来的人从正确的进度开始播放（例如三拜已经拜到第二下）。
// ui: 界面信息，一处定义、三处使用（动作栏、快捷键、斜杠命令）
//     icon 图标名；key 默认快捷键（访客可以在本机改）；slash 英文斜杠命令，各种语言都能用。
//     各语言自己的斜杠别名在 i18n.js 的 sl_动作名（用 | 分开）。
// 新增一种供奉物 = 在这里加一行 + 画面里画它 + i18n.js 加词条。
export const ACTIONS = {
  incense: { kind: 'offering', cooldown: 30_000, ttl: 10 * 60_000, slots: SEATS, perPerson: 1, near: 'burner', dur: 3_000, ui: { icon: 'incense', key: '1', slash: ['incense', 'offer'] } },
  bell:    { kind: 'gesture',  cooldown: 15_000, roomCooldown: 8_000, near: 'bell', dur: 2_000, ui: { icon: 'bell', key: '2', slash: ['bell', 'ring'] } },
  worship: { kind: 'gesture',  cooldown: 10_000, dur: 6_000, ui: { icon: 'worship', key: '3', slash: ['worship', 'prostrate'] } },   // 三拜
  gassho:  { kind: 'gesture',  cooldown: 3_000, dur: 2_500, ui: { icon: 'gassho', key: '4', slash: ['gassho', 'palms'] } },   // 合掌
  muyu:    { kind: 'gesture',  cooldown: 5_000, dur: 4_000, ui: { icon: 'muyu', key: '5', slash: ['muyu', 'woodenfish'] } }, // 敲木鱼（一次是一小段）
  bow:     { kind: 'gesture',  cooldown: 4_000, target: true, pairCooldown: 60_000, reach: 4, dur: 1_900, ui: { icon: 'bow', key: '6', slash: ['bow'] } }, // reach：离对方几米内才能鞠躬
  beads:   { kind: 'counter',  maxPerSec: 8, burst: 80, ui: { icon: 'beads', key: '7', slash: ['beads'] } },
  lamp:    { kind: 'offering', cooldown: 60_000, ttl: 60 * 60_000, slots: 60, perPerson: 1, near: 'lampstand', dur: 2_500, ui: { icon: 'lamp', key: '8', slash: ['lamp', 'light'] } },
};
// 静坐是"状态"（state.sitting），不是动作，但也要有快捷键和斜杠命令
export const UI_ONLY = {
  sit: { ui: { icon: 'sit', key: '9', slash: ['sit', 'meditate'] } },
};

// 兴趣范围（格子订阅，#122，server/interest.js 开头）：每人只收到周围几格里的人的移动、状态和个人动作（钟声、供奉物、人数照常发给所有人）
//   格子边长：殿、讲堂里 cellIn 米，外面 cellOut 米。看得到 3×3 格里的人，出了 5×5 格才移除（粘性）。
//   3×3 里不到 core 人就往外补到 core（尽量人人可见）；名单的硬上限是 max（含鞠躬固定的人）。人太密时最近的四分之三 max 人一定在，
//   其余原来就看得到的人离你不超过 max(stayX × 那一名的距离, 那一名 + stayM 米) 就留着（粘性迟滞，#72）。
//   每 everyMs 毫秒（分 5 批）重算有变动的人。有人向你鞠躬时，pinMs 毫秒内让你看得到他；名单满了就不固定，鞠躬照样送到你。
//   doorM：殿、讲堂的门里门外几米内的人互相看得到（区域化，#75）。core、max、cellIn、cellOut、everyMs 是后台设定（near.*）
export const NEAR = { max: 80, core: 12, cellIn: 4, cellOut: 8, stayX: 2, stayM: 3, everyMs: 500, pinMs: 10_000, doorM: 3 };

// 每个连接的消息总量上限（令牌桶）：超出就断开，防止广播风暴
export const MSG_RATE = 5;          // 每秒补充
export const MSG_BURST = 20;        // 最多攒这么多
