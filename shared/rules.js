// 静山寺 · 唯一的规则表
// 服务器、浏览器（演示模式）、测试都读这一个文件。改规则只改这里。

export const PROTOCOL = 2;          // 协议版本：前后端不一致时，服务器会请旧页面刷新
export const SEATS = 50;            // 蒲团数 = 同时在寺最多人数
export const GRACE_MS = 60_000;     // 断线后保留座位和静坐状态的时间（显示为"暂离"）
export const TOLERANCE_MS = 1_000;  // 冷却判断的容差，吸收网络抖动
export const BOW_BACK_MS = 30_000;  // 被鞠躬后多久内鞠躬回去算"回礼"

// 三类动作：
//   offering 供奉物：占一个位置、有寿命（香、灯，以后的花、水、果）
//   gesture  动作：瞬时、没有状态（钟、礼拜、鞠躬）
//   counter  计数：累加（念珠）
// 新增一种供奉物 = 在这里加一行 + scene.js 画它 + i18n.js 加词条。
export const ACTIONS = {
  incense: { kind: 'offering', cooldown: 30_000, ttl: 10 * 60_000, slots: SEATS, perPerson: 1 },
  lamp:    { kind: 'offering', cooldown: 60_000, ttl: 60 * 60_000, slots: 60, perPerson: 1 },
  bell:    { kind: 'gesture',  cooldown: 15_000, roomCooldown: 8_000 },
  worship: { kind: 'gesture',  cooldown: 10_000 },
  bow:     { kind: 'gesture',  cooldown: 4_000, target: true, pairCooldown: 60_000 },
  beads:   { kind: 'counter',  maxPerSec: 8, burst: 80 },
};

// 每个连接的消息总量上限（令牌桶）：超出就断开，防止广播风暴
export const MSG_RATE = 5;          // 每秒补充
export const MSG_BURST = 20;        // 最多攒这么多
