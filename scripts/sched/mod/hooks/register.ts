import type { Register } from 'claude-code'
import { decideSubmit, decideClear } from './decide.mjs'

// #444 Mod 调度（实验 7358492964，Fable 审查 7358748435 第 1 阶段）。载入：claude --bg --plugin-dir scripts/sched/mod …
// （--resume 会带回同样的参数）。每 5 秒看一次：待办档、pause、真实的忙闲、额度、上下文；交不交、清不清由 decide.mjs 定。
// 只管 ~/.claude/sched/config.json 里登记的 job（scripts/sched/install.mjs --add）；同一个 job 不能同时登记在叫醒 hook。
// pause 和 hook 共用 ~/.claude/wake/state/<job>/pause（人工暂停不会被复活）；记录写 ~/.claude/sched/state/<job>/mod.log。

const DEFAULT_PROMPT = (todo: string) =>
  `待办档 ${todo} 里有现在就能做的事。照 CLAUDE.md 处理第一件（空行、# 注解、等： 开头的不算），做完删掉那一行，接着做下一件；在等别人的改成「等：」开头。`

const inst = Math.random().toString(36).slice(2, 8)
let timer: { cancel: () => void } | undefined
let ctx: { job: string; todo: string; handoff?: string; prompt?: string; cfg?: any; pause: string; log: string; clearNow: string } | null | undefined
let state = 'idle'
let waitingFor: string | undefined
let idleSince: number | undefined
let ticks = 0
let lastWhy = ''
let outstanding: { at: number; snap: string; sawBusy: boolean } | null = null
let lastDone: { snap: string; at: number } | null = null
let lastClear: number | undefined
let logChain: Promise<unknown> = Promise.resolve()

function fwd(p: string) { return p.replace(/\\/g, '/').replace(/\/+$/, '') }

function log($: any, msg: string) {
  if (!ctx) return logChain
  const file = ctx.log
  logChain = logChain.then(async () => {
    const t = new Date(await $.clock.now()).toISOString()
    let old = ''
    try { old = await $.fs.read(file) } catch {}
    await $.fs.write(file, `${old}${t} [${inst}] ${msg}\n`)
  }).catch(() => {})
  return logChain
}

async function load($: any) {
  const jobDir = await $.env.get('CLAUDE_JOB_DIR')
  const home = (await $.env.get('USERPROFILE')) || (await $.env.get('HOME'))
  if (!jobDir || !home) return null
  const job = fwd(jobDir).split('/').pop() as string
  const base = `${fwd(home)}/.claude`
  let cfg: any
  try { cfg = JSON.parse(await $.fs.read(`${base}/sched/config.json`)) } catch { return null }
  const c = cfg?.jobs?.[job]
  if (!c?.todo) return null
  return { job, todo: c.todo, handoff: c.handoff, prompt: c.prompt, cfg: c.cfg,
    pause: `${base}/wake/state/${job}/pause`, log: `${base}/sched/state/${job}/mod.log`, clearNow: `${base}/sched/state/${job}/clear-now` }
}

async function read($: any, p: string) { try { return await $.fs.read(p) } catch { return '' } }
async function mtime($: any, p?: string) { if (!p) return undefined; try { return (await $.fs.stat(p)).mtimeMs } catch { return undefined } }

async function clearNow($: any, how: string) {
  try {
    const r = how === 'load' ? await $.session.load({ messages: [] }) : await $.command.run({ command: 'clear' })
    await log($, `clear via ${how}: ${JSON.stringify(r).slice(0, 160)}`)
    return true
  } catch (err: any) {
    await log($, `clear via ${how} rejected: ${String(err?.message ?? err)}`)
    return false
  }
}

async function tick($: any) {
  if (!ctx) return
  ticks++
  const now = await $.clock.now()
  const info = await $.session.info().catch(() => ({} as any))
  const status = info?.state?.status ?? state
  const paused = await $.fs.exists(ctx.pause).catch(() => false)
  const todoText = await read($, ctx.todo)
  const u = await $.session.usage().catch(() => ({} as any))

  if (outstanding && outstanding.sawBusy && status === 'idle') {
    lastDone = { snap: outstanding.snap, at: now }
    outstanding = null
    await log($, 'consumed: the submitted turn ran and the session is idle again')
  }

  // 人工要求清（实测用）：state 目录放 clear-now，内容 command（默认）或 load
  if (await $.fs.exists(ctx.clearNow).catch(() => false)) {
    const how = (await read($, ctx.clearNow)).trim() || 'command'
    try { await $.fs.remove(ctx.clearNow) } catch {}
    if (await clearNow($, how)) { lastClear = now; outstanding = null }
    return
  }

  const cl = decideClear({ now, paused, tokens: u?.context?.tokens, status, idleSince, todoText,
    handoffMtime: await mtime($, ctx.handoff), lastClear, cfg: ctx.cfg })
  if (cl.clear) {
    await log($, `auto clear: ctx=${u?.context?.tokens}`)
    if ((await clearNow($, 'command')) || (await clearNow($, 'load'))) { lastClear = now; outstanding = null }
    return
  }

  const d = decideSubmit({ now, paused, todoText, status, waitingFor, outstanding, rateLimits: u?.rateLimits, lastDone, cfg: ctx.cfg })
  if (d.drop) { outstanding = null; await log($, 'submitted prompt never turned busy: dropped, may submit again') }
  const rl = (u?.rateLimits ?? []).map((r: any) => `${r.kind}=${r.percentUsed}%`).join(',')
  if (d.why !== lastWhy || ticks % 120 === 0 || d.submit)
    await log($, `tick ${ticks} status=${status} items=${d.items} ctx=${u?.context?.tokens ?? '-'} rl=${rl || '-'} clear=${cl.why} -> ${d.why}`)
  lastWhy = d.why
  if (!d.submit) return
  outstanding = { at: now, snap: d.snap, sawBusy: false }
  try {
    const r = await $.prompt.submit({ text: ctx.prompt || DEFAULT_PROMPT(ctx.todo) })
    await log($, `submit resolved: ${JSON.stringify(r).slice(0, 160)}`)
  } catch (err: any) {
    outstanding = null
    await log($, `submit rejected: ${String(err?.message ?? err)}`)
  }
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    const r = await next(e)
    if (ctx === undefined) ctx = await load($).catch(() => null)
    if (!ctx) return r // 没登记的会话（包括维护者自己开的）什么都不做
    idleSince ??= await $.clock.now()
    await log($, `session.start surface=${e.surface} job=${ctx.job} sid=${await $.session.id().catch(() => '?')} timer=${timer ? 'already' : 'new'}`)
    if (!timer) {
      let running = false
      timer = $.clock.every(5000, async () => {
        if (running) return
        running = true
        try { await tick($) } catch (err: any) { await log($, `tick error ${String(err?.message ?? err)}`) } finally { running = false }
      })
    }
    return r
  })

  on('session.state', async ($, e, next) => {
    if (ctx) {
      if (e.status === 'idle' && state !== 'idle') idleSince = await $.clock.now()
      if (e.status !== 'idle') idleSince = undefined
      state = e.status
      waitingFor = (e as any).waitingFor
      if (e.status === 'busy' && outstanding) outstanding.sawBusy = true
      await log($, `session.state ${e.status}${waitingFor ? ' ' + waitingFor : ''}`)
    }
    return next(e)
  })
}
