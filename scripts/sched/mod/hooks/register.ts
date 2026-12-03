import type { Register } from 'claude-code'
import { createScheduler } from './scheduler.mjs'

// #444 Mod 调度（实验 7358492964，Fable 审查 7358748435 第 1 阶段；#547 照维护者 2026-12-03 改清空规则）。
// 载入：claude --bg --plugin-dir <Mod 的复制> …（--resume 会带回同样的参数；怎么换到已有的 job 见 scripts/sched/README.md「载入」）。
// 这里只接事件；状态、每 5 秒那一圈都在 scheduler.mjs（测试用假的 $ 跑那一份），交不交、清不清由 decide.mjs 定。
// 只管 ~/.claude/sched/config.json 里登记的 job（scripts/sched/install.mjs --add）；同一个 job 不能同时登记在叫醒 hook。
// pause 和 hook 共用 ~/.claude/wake/state/<job>/pause（人工暂停不会被复活）；记录写 ~/.claude/sched/state/<job>/mod.log。

const sch = createScheduler()
let timer: { cancel: () => void } | undefined

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    const r = await next(e)
    await sch.onStart($, e.surface)
    if (!timer) {
      let running = false
      timer = $.clock.every(5000, async () => {
        if (running) return
        running = true
        try { await sch.tick($) } catch (err: any) { await sch.error($, err) } finally { running = false }
      })
    }
    return r
  })

  on('session.state', async ($, e, next) => {
    await sch.onState($, e.status, (e as any).waitingFor)
    return next(e)
  })
}
