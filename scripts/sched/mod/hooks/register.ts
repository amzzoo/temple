import type { Register } from 'claude-code'
import { decideSubmit, decideClear, limitedBy, nextDone, owedAfterTurn } from './decide.mjs'

// #444 Mod 调度（实验 7358492964，Fable 审查 7358748435 第 1 阶段）。载入：claude --bg --plugin-dir scripts/sched/mod …
// （--resume 会带回同样的参数）。每 5 秒看一次：待办档、pause、真实的忙闲、额度、上下文；交不交、清不清由 decide.mjs 定。
// 只管 ~/.claude/sched/config.json 里登记的 job（scripts/sched/install.mjs --add）；同一个 job 不能同时登记在叫醒 hook。
// pause 和 hook 共用 ~/.claude/wake/state/<job>/pause（人工暂停不会被复活）；记录写 ~/.claude/sched/state/<job>/mod.log。

const DEFAULT_PROMPT = (todo: string) =>
  `待办档 ${todo} 里有现在就能做的事。照 CLAUDE.md 处理第一件（空行、# 注解、等： 开头的不算），做完删掉那一行，接着做下一件；在等别人的改成「等：」开头。`

const RESUME_PROMPT = (todo: string) =>
  `额度恢复了。上一轮结束时额度已经用完，可能被打断：先看交接档和待办档 ${todo}，接着做被打断的事；没有被打断的事就照待办做，都没有就结束。`

const inst = Math.random().toString(36).slice(2, 8)
let timer: { cancel: () => void } | undefined
let ctx: { job: string; todo: string; handoff?: string; prompt?: string; boot?: string; cfg?: any; pause: string; log: string; clearNow: string } | null | undefined
let state = 'idle'
let waitingFor: string | undefined
let idleSince: number | undefined
let ticks = 0
let lastWhy = ''
let outstanding: { at: number; snap: string; sawBusy: boolean } | null = null
let lastDone: { snap: string; at: number; streak: number } | null = null
let owed: { kind: 'resume' | 'boot'; due: number } | null = null
let limitedSince: number | undefined
let lastStatus = 'idle'
const MAX_LOG_LINES = 2000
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
    // $.fs 没有追加：读出来、加一行、只留最后 MAX_LOG_LINES 行再写回（Fable 7359158443 建议）
    const lines = `${old}${t} [${inst}] ${msg}\n`.split('\n')
    await $.fs.write(file, lines.slice(Math.max(0, lines.length - 1 - MAX_LOG_LINES)).join('\n'))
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
  return { job, todo: c.todo, handoff: c.handoff, prompt: c.prompt, boot: c.boot, cfg: c.cfg,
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

// 清空以后：登记里给了 boot（开机提示）就欠一次，马上交（后台命令会不会被清空停掉见 #444 A4(c)）
function afterClear(now: number) {
  lastClear = now
  outstanding = null
  if (ctx?.boot) owed = { kind: 'boot', due: now }
}

async function tick($: any) {
  ticks++
  // 没登记：每分钟重读一次登记档，会话开着时 --add 也能接上（不用重开）
  if (!ctx) {
    if (ticks % 12 === 1) {
      ctx = await load($).catch(() => null)
      if (ctx) await log($, `registered: job=${ctx.job} sid=${await $.session.id().catch(() => '?')}`)
    }
    if (!ctx) return
  }
  const now = await $.clock.now()
  const info = await $.session.info().catch(() => ({} as any))
  const status = info?.state?.status ?? state
  const paused = await $.fs.exists(ctx.pause).catch(() => false)
  const todoText = await read($, ctx.todo)
  const u = await $.session.usage().catch(() => ({} as any))

  // 一轮结束（不管是不是 Mod 交的）：额度用完了就欠一次「恢复后接着做」（Fable 7359158443 第 3 项）
  if (status === 'idle' && lastStatus !== 'idle') {
    const o = owedAfterTurn(u?.rateLimits, now, ctx.cfg)
    if (o && (!owed || owed.kind !== 'boot')) { owed = o; await log($, `turn ended at quota limit: owe one resume at ${new Date(o.due).toISOString()}`) }
  }
  lastStatus = status
  if (outstanding && outstanding.sawBusy && status === 'idle') {
    lastDone = nextDone(lastDone, outstanding.snap, now)
    outstanding = null
    await log($, `consumed: the submitted turn ran and the session is idle again (same-items streak ${lastDone.streak})`)
  }

  // 人工要求清（实测用）：state 目录放 clear-now，内容 command（默认）或 load
  if (await $.fs.exists(ctx.clearNow).catch(() => false)) {
    const how = (await read($, ctx.clearNow)).trim() || 'command'
    try { await $.fs.remove(ctx.clearNow) } catch {}
    if (await clearNow($, how)) afterClear(now)
    return
  }

  const cl = decideClear({ now, paused, tokens: u?.context?.tokens, status, idleSince, todoText,
    handoffMtime: await mtime($, ctx.handoff), lastClear, cfg: ctx.cfg })
  if (cl.clear) {
    await log($, `auto clear: ctx=${u?.context?.tokens}`)
    if ((await clearNow($, 'command')) || (await clearNow($, 'load'))) afterClear(now)
    return
  }

  const lim = limitedBy(u?.rateLimits, now)
  if (lim && !lim.resetsAt) limitedSince ??= now
  else limitedSince = undefined
  const d = decideSubmit({ now, paused, todoText, status, waitingFor, outstanding, rateLimits: u?.rateLimits, lastDone, owed, limitedSince, cfg: ctx.cfg })
  if (d.drop) { outstanding = null; await log($, 'submitted prompt never turned busy: dropped, may submit again') }
  const rl = (u?.rateLimits ?? []).map((r: any) => `${r.kind}=${r.percentUsed}%`).join(',')
  if (d.why !== lastWhy || ticks % 120 === 0 || d.submit)
    await log($, `tick ${ticks} status=${status} items=${d.items} ctx=${u?.context?.tokens ?? '-'} rl=${rl || '-'} clear=${cl.why} -> ${d.why}`)
  lastWhy = d.why
  if (!d.submit) return
  outstanding = { at: now, snap: d.snap, sawBusy: false }
  if (d.why.includes('quota-retry')) limitedSince = now
  const text = d.owed && owed
    ? (owed.kind === 'boot' ? (ctx.boot as string) : RESUME_PROMPT(ctx.todo))
    : (ctx.prompt || DEFAULT_PROMPT(ctx.todo))
  if (d.owed) owed = null
  try {
    const r = await $.prompt.submit({ text })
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
    idleSince ??= await $.clock.now()
    // 没登记的会话（包括维护者自己开的）不交、不清，只每分钟看一次登记档
    if (ctx) await log($, `session.start surface=${e.surface} job=${ctx.job} sid=${await $.session.id().catch(() => '?')} timer=${timer ? 'already' : 'new'}`)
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
    // 忙闲一律记（晚登记的 job 也要知道闲了多久）；没登记的不写记录
    if (e.status === 'idle' && state !== 'idle') idleSince = await $.clock.now()
    if (e.status !== 'idle') idleSince = undefined
    state = e.status
    waitingFor = (e as any).waitingFor
    if (e.status === 'busy' && outstanding) outstanding.sawBusy = true
    if (ctx) await log($, `session.state ${e.status}${waitingFor ? ' ' + waitingFor : ''}`)
    return next(e)
  })
}
