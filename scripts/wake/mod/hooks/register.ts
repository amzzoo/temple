import type { Register } from 'claude-code'

// #444: a Mod as the only scheduler (tested 2026-12-02, Claude Code 2.1.334, #444 7358492964).
// Every 5 s: todo.txt, pause, real busy/idle, quota, context; submit ONE prompt only when there is
// an actionable line, the session is idle and quota is available. Every decision goes to mod.log.
// Load without touching settings: claude --bg --plugin-dir <this folder> ... (--resume keeps it).
// To reuse: change DIR (one folder per session: todo.txt, pause, clear-now, mod.log) and PROMPT.
const DIR = 'C:/temple/chan-exp-mod'
const TODO = `${DIR}/todo.txt`
const PAUSE = `${DIR}/pause`
const CLEAR = `${DIR}/clear-now` // content: "load" or "command" -> clear through the Mod
const LOG = `${DIR}/mod.log`
const PROMPT = `处理待办档里的一行，做完删掉那一行。（只用 Read 读 ${TODO}，挑第一行可做的：不是空行、不是 # 注释（#数字 开头的算任务）、不是 等： 开头；照做；再用 Edit 删掉那一行。不用 Bash 查文件，不做别的，做完一句话结束。）`
const STUCK_MS = 300_000

const inst = Math.random().toString(36).slice(2, 8) // which module environment wrote a line

// actionable: non-empty, not "#" (but "#<digit>" is a task), not "等："
function actionable(text: string): string[] {
  return text.split(/\r?\n/).map(l => l.trim()).filter(l =>
    l !== '' && !l.startsWith('等：') && (!l.startsWith('#') || /^#\d/.test(l)))
}

let timer: { cancel: () => void } | undefined
let state = 'idle'
let ticks = 0
let lastWhy = ''
// outstanding: submitted and not yet consumed (no busy seen since) / running (busy seen, not idle yet)
let outstanding: { at: number; snap: string; sawBusy: boolean } | undefined
let lastDone: { snap: string; at: number } | undefined
let logChain: Promise<unknown> = Promise.resolve()

  function log($: any, msg: string) {
    logChain = logChain.then(async () => {
      const t = new Date(await $.clock.now()).toISOString()
      let old = ''
      try { old = await $.fs.read(LOG) } catch {}
      await $.fs.write(LOG, `${old}${t} [${inst}] ${msg}\n`)
    }).catch(() => {})
    return logChain
  }
  async function exists($: any, p: string) { try { await $.fs.stat(p); return true } catch { return false } }

  async function tick($: any) {
    ticks++
    let why: string
    let submit = false
    const sid = await $.session.id().catch(() => '?')
    const info = await $.session.info().catch(() => ({} as any))
    const status = info?.state?.status ?? state
    let text = ''
    try { text = await $.fs.read(TODO) } catch {}
    const items = actionable(text)
    const snap = items.join('\n')
    const u = await $.session.usage().catch((err: any) => ({ err: String(err) } as any))
    const tokens = u?.context?.tokens
    const now = await $.clock.now()
    const limited = (u?.rateLimits ?? []).find((r: any) => r.percentUsed >= 100 && (!r.resetsAt || Date.parse(r.resetsAt) > now))
    const rl = (u?.rateLimits ?? []).map((r: any) => `${r.kind}=${r.percentUsed}%`).join(',')

    if (outstanding && outstanding.sawBusy && status === 'idle') {
      lastDone = { snap: outstanding.snap, at: now }
      await log($, `consumed: prompt of ${new Date(outstanding.at).toISOString()} ran and the session is idle again`)
      outstanding = undefined
    }

    if (await exists($, CLEAR)) {
      let how = 'load'
      try { how = (await $.fs.read(CLEAR)).trim() || 'load' } catch {}
      try { await $.fs.remove(CLEAR) } catch {}
      await log($, `clear requested via ${how}; session ${sid} status ${status}`)
      try {
        const r = how === 'command'
          ? await $.command.run({ command: 'clear' })
          : await $.session.load({ messages: [] })
        await log($, `clear result ${JSON.stringify(r)}; session now ${await $.session.id().catch(() => '?')}`)
      } catch (err: any) {
        await log($, `clear rejected: ${String(err?.message ?? err)}`)
      }
      outstanding = undefined
      return
    }

    if (await exists($, PAUSE)) why = 'pause file present'
    else if (items.length === 0) why = text.trim() ? 'only waiting/comment lines' : 'todo empty'
    else if (outstanding && !outstanding.sawBusy) why = 'previous prompt not consumed yet'
    else if (outstanding) why = 'turn running for previous prompt'
    else if (status !== 'idle') why = `session ${status}${info?.state?.waitingFor ? ' (' + info.state.waitingFor + ')' : ''}`
    else if (limited) why = `quota: ${limited.kind} ${limited.percentUsed}% until ${limited.resetsAt}`
    else if (lastDone && lastDone.snap === snap && now - lastDone.at < STUCK_MS) why = 'same items as the last finished turn: back off'
    else { why = `SUBMIT (${items.length} item(s))`; submit = true }

    const line = `tick ${ticks} sid=${sid} status=${status} items=${items.length} ctx=${tokens ?? '-'} rl=${rl || '-'} -> ${why}`
    if (why !== lastWhy || ticks % 12 === 0 || submit) await log($, line)
    lastWhy = why

    if (submit) {
      outstanding = { at: now, snap, sawBusy: false }
      try {
        const r = await $.prompt.submit({ text: PROMPT })
        await log($, `submit resolved: ${JSON.stringify(r).slice(0, 200)}`)
      } catch (err: any) {
        await log($, `submit rejected: ${String(err?.message ?? err)}`)
        outstanding = undefined
      }
    }
  }

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    const r = await next(e)
    await log($, `session.start cwd=${e.cwd} surface=${e.surface} interactive=${e.isInteractive} sid=${await $.session.id().catch(() => '?')} timer=${timer ? 'already' : 'new'}`)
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
    state = e.status
    if (e.status === 'busy' && outstanding) outstanding.sawBusy = true
    await log($, `session.state ${e.status}${e.waitingFor ? ' ' + e.waitingFor : ''}`)
    return next(e)
  })

  on('prompt.submit', async ($, e, next) => {
    const r = await next(e)
    await log($, `prompt.submit origin=${JSON.stringify(e.origin)} text=${JSON.stringify(e.text).slice(0, 60)} -> ${'drop' in r && r.drop ? 'dropped' : 'entered'}`)
    return r
  })

  on('session.load', async ($, e, next) => {
    const r = await next(e)
    await log($, `session.load id=${(e as any).id ?? '-'} messages=${(e as any).messages ? (e as any).messages.length : '-'} -> ${JSON.stringify(r)}`)
    return r
  })
}
