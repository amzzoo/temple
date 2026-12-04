// 线上开发、测试访客的身份标识（#579，窗口1 Fable 7409940674）：后台签一次性短期票，hello 带着票、新建人物时兑换。
// - 票是 randomBytes(16) 的 base64url，只放在主进程的内存：不写存档、opstats、日志（改动记录只写"签发 测试 1 张，hh:mm 前用"）
// - 10 分钟没用作废；待用的最多 20 张，多了拒绝；用过一次就删掉
// - 兑换的规则在 server/main.js 的 admit：只有这次 hello 新建人物才算，其余（无效、过期、用过、回来的人、观礼）一律照普通访客，不回错误
import crypto from 'node:crypto';

export const BADGE_KINDS = Object.freeze({ test: 1, maint: 2 }); // 人物上的 tg：1 测试、2 维护
export const BADGE_NAMES = Object.freeze({ 1: '测试', 2: '维护' });
const TICKET = /^[A-Za-z0-9_-]{22}$/;

export function createBadges({ now = Date.now, ttlMs = 600_000, max = 20 } = {}) {
  const live = new Map(); // 票 → { tag, until }
  const sweep = () => { const t = now(); for (const [k, v] of live) if (v.until <= t) live.delete(k); };
  const peek = (ticket) => {
    if (typeof ticket !== 'string' || !TICKET.test(ticket)) return 0;
    const v = live.get(ticket); if (!v) return 0;
    if (v.until <= now()) { live.delete(ticket); return 0; }
    return v.tag;
  };
  return {
    issue(kind) {
      const tag = typeof kind === 'string' && Object.hasOwn(BADGE_KINDS, kind) ? BADGE_KINDS[kind] : 0; // 先验字符串、自有键：对象当键会抛错、toString 会被当真（#583 Codex）
      if (!tag) return { error: 'kind' };
      sweep(); if (live.size >= max) return { error: 'full' };
      const ticket = crypto.randomBytes(16).toString('base64url'), until = now() + ttlMs;
      live.set(ticket, { tag, until });
      return { ticket, redeemBy: until, tag };
    },
    peek,                                                    // 有效就回 tg（不消掉），不然 0
    take(ticket) { const tag = peek(ticket); if (tag) live.delete(ticket); return tag; }, // 兑换：有效就消掉、回 tg
    size() { sweep(); return live.size; },
  };
}
