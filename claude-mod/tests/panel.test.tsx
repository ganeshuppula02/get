import { expect, test } from 'claude-code/testing'

const PANE = {
  plugin: 'undoable',
  component: 'Pane',
  requestId: 'undoable',
  props: { title: 'Undoable', isFocused: false, bodyColumns: 60, placement: 'dock', scroll: { offset: 0, bodyRows: 30 }, view: {} },
} as const

const STATUS = {
  project: 'test-shop',
  actions: [
    { id: 's2', at: '2026-11-26T10:01:00Z', what: 'rm -rf ~', state: 'asked you', reason: 'Deletes ~', canUndo: false },
    { id: 's1', at: '2026-11-26T10:00:00Z', what: 'rm -rf build', state: 'backed up', reason: 'Deletes build', canUndo: true },
  ],
  pending: [{ id: 'r1', what: 'git push --force', reason: 'Force-push', why: 'Ship the fix' }],
  lastSession: { id: 'abc', actions: 2 },
  week: { checked: 2, backedUp: 1, waiting: 1, stopped: 0, undone: 0, promptsSaved: 0 },
}

/** Without the way it was started: node <plugin>/dist/cli.js undo s1 → undo s1 */
const asked = (ran: string[][]) => ran.filter(a => /dist\/cli\.js$/.test(a[1] ?? '')).map(a => a.slice(2).join(' '))

function engine(on: any, node = 'v22.1.0') {
  const stored: Record<string, unknown> = {}
  const opened: string[] = []
  const toasts: string[] = []
  const ran: string[][] = []
  const status: (string | undefined)[] = []
  on('command.register', () => ({ value: { command: 'undoable' } }))
  on('ui.open', (_: unknown, e: any) => {
    opened.push(e.id)
    return { value: { isPlaced: true } }
  })
  on('store.get', (_: unknown, e: any) => ({ value: stored[e.key] }))
  on('store.set', (_: unknown, e: any) => {
    stored[e.key] = e.value
    return { value: undefined }
  })
  on('session.start', (_: unknown, e: any) => ({ cwd: e.cwd }))
  on('tool.call', () => ({ result: {} }))
  on('session.cwd', () => ({ value: '/proj' }))
  on('ui.status', (_: unknown, e: any) => {
    status.push(e.text)
    return { value: undefined }
  })
  on('ui.toast', (_: unknown, e: any) => {
    toasts.push(e.text)
    return { value: undefined }
  })
  on('process.run', (_: unknown, e: any) => {
    ran.push([...e.argv])
    if (e.argv[1] === '--version') return { value: { exitCode: node ? 0 : 1, stdout: node, stderr: '' } }
    const isStatus = e.argv.join(' ').includes('status')
    return { value: { exitCode: 0, stdout: isStatus ? JSON.stringify(STATUS) : '↶ Undone s1: rm -rf build\nChanged your mind? undoable undo s2', stderr: '' } }
  })
  return { ran, status, stored, opened, toasts }
}

test('the panel shows what Undoable did, with Undo, Approve and Block buttons', async ($, on) => {
  const { ran, status } = engine(on)
  await $.session.start({ cwd: '/proj', surface: 'terminal', isInteractive: true })
  await $.tool.call({ tool: 'Bash', command: 'rm -rf build' })
  await $.command.run({ command: 'undoable', args: '', origin: { kind: 'composer' } } as never) // reads the status and waits for it

  expect(asked(ran).includes('status --json')).toBe(true)
  expect(status.filter(Boolean).at(-1)).toBe('🛡️ Undoable on · 1 backed up · 1 waiting for you')

  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
  expect((await ui.find({ type: 'Text', text: /rm -rf build/ }))?.text).toMatch(/💾 s1 rm -rf build/)
  expect(await ui.find({ type: 'Button', key: 'undo-s2' })).toBeUndefined() // can't be undone: no button
  expect(await ui.find({ type: 'Button', key: 'approve-r1' })).toBeDefined()

  await ui.press({ key: 'undo-s1' })
  expect(asked(ran).includes('undo s1 --yes')).toBe(true)
  await ui.unmount()
})

test('undoing a whole session asks to confirm first', async ($, on) => {
  const { ran } = engine(on)
  await $.session.start({ cwd: '/proj', surface: 'desktop', isInteractive: true })
  await $.command.run({ command: 'undoable', args: '', origin: { kind: 'composer' } } as never)
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  await ui.press({ key: 'session' })
  expect(ran.some(a => a.includes('--session'))).toBe(false)
  await ui.press({ key: 'session-yes' })
  expect(asked(ran).includes('undo --session last --yes')).toBe(true)
  await ui.unmount()
})

const type = ($: any, args: string, kind = 'composer') => $.command.run({ command: 'undoable', args, origin: { kind } } as never) as Promise<{ text?: string }>

test('commands typed in the chat run the same program', async ($, on) => {
  const { ran } = engine(on)
  await $.session.start({ cwd: '/proj', surface: 'terminal', isInteractive: true })
  const said = await type($, `undo t3 "my file.txt"`)
  expect(asked(ran).includes('undo t3 my file.txt --yes')).toBe(true)
  expect(said.text).toMatch(/Changed your mind\? \/undoable undo s2/)
  await type($, 'receipts')
  expect(asked(ran).includes('receipts')).toBe(true)
  expect((await type($, 'help')).text).toMatch(/\/undoable undo turn/)
})

test('anything else is refused, and so is anyone but the person', async ($, on) => {
  const { ran } = engine(on)
  await $.session.start({ cwd: '/proj', surface: 'terminal', isInteractive: true })
  for (const c of ['run claude', 'remove', 'start', 'export']) await type($, c)
  for (const kind of ['peer', 'plugin', 'scheduled-trigger']) expect((await type($, 'approve r1', kind)).text).toMatch(/only takes this command from you/)
  expect(asked(ran).every(a => a === 'status --json')).toBe(true)
})

test('it opens by itself once, after installing', async ($, on) => {
  const { opened, toasts, stored } = engine(on)
  await $.session.start({ cwd: '/proj', surface: 'terminal', isInteractive: true })
  await type($, 'status')
  expect(opened.length).toBe(1)
  expect(toasts.some(t => /Undoable is on/.test(t))).toBe(true)
  expect(stored.welcomed).toBe(true)
  await $.session.start({ cwd: '/proj', surface: 'terminal', isInteractive: true })
  await type($, 'status')
  expect(opened.length).toBe(1)
})

for (const node of ['', 'v18.2.0']) {
  test(`without a new enough Node.js (${node || 'none'}) it says it is NOT protecting`, async ($, on) => {
    const { status, toasts, ran } = engine(on, node)
    await $.session.start({ cwd: '/proj', surface: 'terminal', isInteractive: true })
    expect((await type($, 'undo')).text).toMatch(/NOT protecting you yet/)
    await type($, '')
    expect(status.at(-1)).toMatch(/NOT protecting/)
    expect(toasts.some(t => /NOT protecting/.test(t))).toBe(true)
    expect(asked(ran).length).toBe(0)
  })
}
