import type { Register } from 'claude-code'
import { createScheduler } from './scheduler.mjs'

// #444 Mod 调度（实验 7358492964，Fable 审查 7358748435 第 1 阶段；#547 照维护者 2026-12-03 改清空规则）。
// 载入：claude --bg --plugin-dir <Mod 的复制> …（--resume 会带回同样的参数；怎么换到已有的 job 见 scripts/sched/README.md「载入」）。
// 这里只接事件；状态、每 5 秒那一圈都在 scheduler.mjs（测试用假的 io 跑那一份），交不交、清不清由 decide.mjs 定。
// 只管 ~/.claude/sched/config.json 里登记的 job（scripts/sched/install.mjs --add）；同一个 job 不能同时登记在叫醒 hook。
// pause 和 hook 共用 ~/.claude/wake/state/<job>/pause（人工暂停不会被复活）；记录写 ~/.claude/sched/state/<job>/mod.log。
//
// **$ 本身不能传出去**（引擎拒绝载入整个模组，2026-12-03 547 版因此一行记录都没有，#549）：$ 只能在呼叫的地方写成 $.名词.方法(...)。
// 所以这里组一个 io，每个方法都直接呼叫 $，scheduler.mjs 只收 io。改了这个档，换版本前先跑 claude plugin validate <Mod 文件夹>。

const sch = createScheduler()
let io: any
let timer: { cancel: () => void } | undefined

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    const r = await next(e)
    io ??= {
      // $.env.get 只收字面的名字（引擎要能列出模组读哪些变量）：scheduler 只读这三个
      env: { get: (k: string) => k === 'CLAUDE_JOB_DIR' ? $.env.get('CLAUDE_JOB_DIR') : k === 'USERPROFILE' ? $.env.get('USERPROFILE') : k === 'HOME' ? $.env.get('HOME') : undefined },
      clock: { now: () => $.clock.now() },
      fs: {
        read: (p: string) => $.fs.read(p),
        write: (p: string, s: string) => $.fs.write(p, s),
        exists: (p: string) => $.fs.exists(p),
        stat: (p: string) => $.fs.stat(p),
        remove: (p: string) => $.fs.remove(p),
      },
      session: {
        info: () => $.session.info(),
        usage: () => $.session.usage(),
        id: () => $.session.id(),
        load: (a: any) => $.session.load(a),
      },
      command: { run: (a: any) => $.command.run(a) },
      prompt: { submit: (a: any) => $.prompt.submit(a) },
    }
    await sch.onStart(io, e.surface)
    if (!timer) {
      let running = false
      timer = $.clock.every(5000, async () => {
        if (running) return
        running = true
        try { await sch.tick(io) } catch (err: any) { await sch.error(io, err) } finally { running = false }
      })
    }
    return r
  })

  on('session.state', async ($, e, next) => {
    if (io) await sch.onState(io, e.status, (e as any).waitingFor)
    return next(e)
  })
}
