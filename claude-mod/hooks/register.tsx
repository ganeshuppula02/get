import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import type { PanelStatus, View } from '../types'

/**
 * Undoable in the chat: the panel and the /undoable commands. (The protection itself is the command hooks in
 * hooks.json, which run dist/cli.js.) Reads `undoable status --json` after every tool call and shows what was
 * backed up, what asked you, what your rules stopped and what's waiting for your OK, with Undo,
 * Approve and Block buttons. It never changes how Undoable decides anything.
 */

const PANE = 'undoable'
const empty: View = { status: null, problem: null, message: null, isConfirmingSession: false }
const view = atom({ plugin: 'undoable', key: 'view' } as const, empty, { shape: 'view-1' })

const ICON: Record<string, string> = {
  'backed up': '💾',
  ran: '✓',
  'asked you': '✋',
  stopped: '🚫',
  undone: '↶',
  expired: '·',
}

// The program is inside the plugin, next to this file; the hooks in hooks.json run the same one.
let nodeProblem: string | null | undefined // undefined: not looked at yet

const NEEDS_NODE = 'Undoable is NOT protecting you yet: it needs Node.js 20 or newer. Install it from https://nodejs.org, then start Claude Code from a new terminal.'

/** The hooks are started with node: without it Claude Code carries on unchecked, so say so loudly. */
async function checkNode($: EngineInterface): Promise<string | null> {
  if (nodeProblem === undefined || nodeProblem !== null) {
    try {
      const ran = await $.process.run(['node', '--version'], { timeoutMs: 20_000 })
      const major = Number(/^v(\d+)/.exec(ran.stdout.trim())?.[1] ?? 0)
      nodeProblem = ran.exitCode === 0 && major >= 20 ? null : major ? `${NEEDS_NODE} (This computer has ${ran.stdout.trim()}.)` : NEEDS_NODE
    } catch {
      nodeProblem = NEEDS_NODE
    }
  }
  return nodeProblem
}

async function undoable($: EngineInterface, args: string[]) {
  const problem = await checkNode($)
  if (problem) throw new Error(problem)
  return $.process.run(['node', `${$.plugin.root}/dist/cli.js`, ...args], { cwd: await $.session.cwd(), timeoutMs: 120_000 })
}

/** Read Undoable's status for the panel and the status line. */
async function refresh($: EngineInterface) {
  let problem: string | null = null
  let ran: Awaited<ReturnType<typeof undoable>> | null = null
  try {
    ran = await undoable($, ['status', '--json'])
    if (ran.exitCode !== 0 || !ran.stdout.trim().startsWith('{')) problem = `Undoable didn't answer: ${`${ran.stdout}${ran.stderr}`.trim().slice(0, 200)}`
  } catch (e) {
    problem = (e as Error).message
  }
  if (problem || !ran) {
    await update($, view, v => ({ ...v, status: null, problem }))
    $.ui.status(nodeProblem ? '⚠️ Undoable is NOT protecting you: Node.js 20+ needed' : undefined)
    return
  }
  const status = JSON.parse(ran.stdout) as PanelStatus
  await update($, view, v => ({ ...v, status, problem: null }))
  const w = status.week
  const waiting = status.pending.length
  $.ui.status(`🛡️ Undoable on · ${w.backedUp} backed up${w.stopped ? ` · ${w.stopped} stopped` : ''}${waiting ? ` · ${waiting} waiting for you` : ''}`)
}

/** The first session after installing: say that it works, and show the panel once. Later it opens with /undoable. */
async function welcome($: EngineInterface) {
  const problem = await checkNode($)
  if (problem) {
    $.ui.toast(problem)
    return
  }
  if (await $.store.get('welcomed')) return
  await $.store.set('welcomed', true)
  $.ui.toast('🛡️ Undoable is on: changes are backed up first. /undoable help')
  void $.ui.open({ id: PANE, title: 'Undoable' })
}

let isBusy = false // a second press while one runs (a double click) is ignored

/** A button: run the same undoable command a person would type, show its answer, then refresh. */
async function act($: EngineInterface, args: string[]) {
  if (isBusy) return
  isBusy = true
  try {
    const ran = await undoable($, [...args, '--yes'])
    const said = (ran.stdout + ran.stderr).trim().split('\n').slice(0, 3).join('\n')
    const ok = ran.exitCode === 0
    const message = inChat(`${ok ? '✅' : '⚠️'} ${said.replace(/^[✅↶🛑❌⚠️\s]+/u, '') || (ok ? 'Done.' : "It didn't work.")}`)
    await update($, view, v => ({ ...v, message, isConfirmingSession: false }))
    $.ui.toast(message.split('\n')[0] ?? message)
    await refresh($)
  } finally {
    isBusy = false
  }
}

// What can be typed as  /undoable <command> …  Anything that needs a terminal, starts another program or sets
// Undoable up isn't here.
const CHAT = ['undo', 'approve', 'reject', 'receipt', 'receipts', 'worktrees', 'stop', 'resume', 'status', 'scan', 'timeline', 'doctor', 'selftest', 'lock', 'unlock', 'creds'] as const
const ASKS = new Set(['undo', 'approve', 'reject', 'unlock']) // they'd ask y/N in a terminal: typing them here is the answer

const HELP = `Undoable commands you can type here:
  /undoable                    the panel: what was backed up, what's waiting, Undo buttons
  /undoable undo               put the latest thing back
  /undoable undo turn          put back everything from the last turn (undo t3, undo s39: that one)
  /undoable receipts           what every turn really changed
  /undoable worktrees          agents' separate copies; bring a deleted one back
  /undoable approve r1         let a stopped action run once
  /undoable stop | resume      stop every agent, and let them work again
  /undoable scan               what your agents already did that couldn't be undone
  /undoable doctor             check that everything works`

/** "undo t3 'my file.txt'" → ["undo", "t3", "my file.txt"] */
const split = (text: string) => [...text.matchAll(/"([^"]*)"|'([^']*)'|(\S+)/g)].map(m => m[1] ?? m[2] ?? m[3] ?? '')

/** The program says "undoable undo t2"; here that's typed as /undoable undo t2. */
const inChat = (text: string) => text.replace(new RegExp(`(^|[^\\w/\\\\.@-])undoable (${CHAT.join('|')})\\b`, 'gm'), '$1/undoable $2')

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    const started = await next(e)
    await $.command.register({ name: 'undoable', description: "Undo, receipts and Undoable's panel", argumentHint: '[undo | undo turn | receipts | stop | help]' })
    void welcome($)
    void refresh($)
    return started
  })

  on('command.run', { command: 'undoable' }, async ($, e) => {
    const args = split(e.args)
    const cmd = args[0]
    if (!cmd || cmd === 'panel') {
      await $.ui.open({ id: PANE, title: 'Undoable' })
      await refresh($)
      return { text: 'Undoable panel opened. Everything else: /undoable help' }
    }
    if (cmd === 'help') return { text: HELP, isTextDisplayOnly: true }
    // Only for the person: not for another plugin, another agent's message or a scheduled prompt.
    if (!['composer', 'bridge', 'sdk'].includes(e.origin?.kind)) return { text: 'Undoable only takes this command from you, typed in the chat.' }
    if (!(CHAT as readonly string[]).includes(cmd)) return { text: `"${cmd}" isn't something Undoable can do from the chat.\n\n${HELP}`, isTextDisplayOnly: true }
    try {
      const ran = await undoable($, [...args, ...(ASKS.has(cmd) && !args.includes('--yes') ? ['--yes'] : [])])
      await refresh($)
      return { text: inChat(`${ran.stdout}${ran.stderr}`.trim()) || 'Done.' }
    } catch (err) {
      return { text: `⚠️ ${(err as Error).message}` }
    }
  })

  // After every tool call: what did Undoable just do? (Read without slowing the agent down.)
  on('tool.call', async ($, e, next) => {
    const ran = await next(e)
    void refresh($)
    return ran
  }).catch(($, e, next) => next(e)) // the panel failing must never stop the agent's tool call

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const { Box, Text, Button } = $.ui.resolve(e)
    const v = await read($, view)
    const room = Math.max(3, (e.viewport?.rows ?? 30) - 14)

    if (v.problem) {
      return (
        <Box flexDirection="column">
          <Text bold>🛡️ Undoable</Text>
          <Text>{v.problem}</Text>
          <Button key="refresh" label="Check again" onPress={() => refresh($)} />
        </Box>
      )
    }
    const st = v.status
    if (!st) return <Text dimColor>🛡️ Reading Undoable…</Text>
    const w = st.week

    return (
      <Box flexDirection="column">
        <Text bold>🛡️ Undoable · {st.project}</Text>
        <Text dimColor>
          This week: {w.checked} checked · {w.backedUp} backed up · {w.waiting} asked · {w.stopped} stopped · {w.undone} undone
          {w.promptsSaved ? ` · ${w.promptsSaved} prompts saved` : ''}
        </Text>

        {st.pending.length > 0 && <Text bold>Waiting for your OK</Text>}
        {st.pending.map(r => (
          <Box key={`p-${r.id}`} flexDirection="column">
            <Text>
              ✋ {r.id} {r.what.length > 70 ? `${r.what.slice(0, 69)}…` : r.what}
            </Text>
            <Text dimColor>   {r.reason}{r.why ? ` · why: ${r.why}` : ''}</Text>
            <Box>
              <Button key={`approve-${r.id}`} label={`Approve ${r.id}`} onPress={() => act($, ['approve', r.id])} />
              <Button key={`block-${r.id}`} label={`Block ${r.id}`} onPress={() => act($, ['reject', r.id])} />
            </Box>
          </Box>
        ))}

        <Text bold>Recent</Text>
        {st.actions.length === 0 && <Text dimColor>Nothing yet: Undoable records from the moment it's set up.</Text>}
        {st.actions.slice(0, room).map(a => (
          <Box key={`a-${a.id}`}>
            <Text dimColor={a.state === 'ran' || a.state === 'undone' || a.state === 'expired'}>
              {ICON[a.state] ?? '·'} {a.id} {a.what.length > 48 ? `${a.what.slice(0, 47)}…` : a.what}
              {a.helper ? ` (helper: ${a.helper})` : ''}{' '}
            </Text>
            {a.canUndo && <Button key={`undo-${a.id}`} label={`Undo ${a.id}`} onPress={() => act($, ['undo', a.id])} />}
          </Box>
        ))}

        {st.lastSession && (
          <Box>
            {v.isConfirmingSession ? (
              <>
                <Text>Put back everything from the last session ({st.lastSession.actions} actions)? </Text>
                <Button key="session-yes" label="Yes, undo it" onPress={() => act($, ['undo', '--session', 'last'])} />
                <Button key="session-no" label="Cancel" onPress={() => update($, view, x => ({ ...x, isConfirmingSession: false }))} />
              </>
            ) : (
              <Button key="session" label="Undo this session" onPress={() => update($, view, x => ({ ...x, isConfirmingSession: true }))} />
            )}
          </Box>
        )}
        {v.message && <Text dimColor>{v.message}</Text>}
        <Button key="refresh" label="Refresh" onPress={() => refresh($)} />
      </Box>
    )
  })
}
