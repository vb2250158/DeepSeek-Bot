import assert from 'node:assert/strict'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { runInNewContext } from 'node:vm'
import { build } from 'esbuild'
import { randomUUID } from 'node:crypto'
import { createRabiWorkspaceStore } from '../src/client/rabi-workspace-store.js'

const { outputFiles } = await build({
  entryPoints: [fileURLToPath(new URL('../src/client/schedules.js', import.meta.url))],
  bundle: true, format: 'cjs', platform: 'browser', write: false, logLevel: 'silent',
  external: ['react', 'react-dom', '@deepseek-ai/dsh-client-ui-primitives'],
})
let view
let hooks = null, hookIndex = 0
const react = {
  createElement: (type, props, ...children) => ({ type, props: { ...props, children } }),
  Fragment: 'fragment', useState: initial => {
    if (!hooks) return [initial === null ? view : typeof initial === 'function' ? initial() : initial, () => {}]
    const state = hooks, index = hookIndex++
    if (!(index in state)) state[index] = typeof initial === 'function' ? initial() : initial
    return [state[index], value => { state[index] = typeof value === 'function' ? value(state[index]) : value }]
  },
  useEffect() {}, useLayoutEffect() {}, useRef: current => {
    if (!hooks) return { current }
    const index = hookIndex++
    return hooks[index] ??= { current }
  },
  useMemo: make => make(), useCallback: fn => fn, useId: () => 'id',
  useSyncExternalStore: (subscribe, read) => read(),
  createContext: value => ({ value, Provider: () => null }), useContext: context => context.value,
}
const module = { exports: {} }
runInNewContext(outputFiles[0].text, {
  module, exports: module.exports,
  AbortSignal, crypto: { randomUUID },
  require: name => (name === 'react' ? react : name === 'react-dom' ? { createPortal: node => node } : { Button: 'button', Input: 'input', InlineEditor: 'textarea', Modal: 'dialog', Switch: 'switch', Menu: 'menu' }),
})
const { scheduleRuns, resolveScheduleRun, timingText, BotSchedules, RabiSchedules, ScheduleSummary, SchedulesPage, RabiScheduleForm, RabiScheduleRow, RabiPendingWrite, TaskForm } = module.exports
const text = node => node == null ? '' : Array.isArray(node) ? node.map(text).join('') : typeof node === 'object' ? text(node.props?.children) : String(node)
const expand = node => node == null ? node : Array.isArray(node) ? node.map(expand) : typeof node !== 'object' ? node : typeof node.type === 'function' ? expand(node.type(node.props)) : { ...node, props: { ...node.props, children: expand(node.props.children) } }
function all(node, className) {
  if (node == null || typeof node !== 'object') return []
  if (Array.isArray(node)) return node.flatMap(entry => all(entry, className))
  return [...((node.props?.className ?? '').split(' ').includes(className) ? [node] : []), ...all(node.props?.children, className)]
}
const nodes = node => node == null || typeof node !== 'object' ? [] : Array.isArray(node) ? node.flatMap(nodes) : [node, ...nodes(node.props?.children)]
const render = (component, props) => {
  const state = []
  return () => {
    hooks = state; hookIndex = 0
    try { return component(props) } finally { hooks = null }
  }
}
const flush = () => new Promise(resolve => setImmediate(resolve))

test('schedule history uses task names, preserves batch ids and opens the exact task', async () => {
  const title = 'QA 验收'
  const rabi = scheduleRuns('schedule_id_json: "occurrence-id"\nreminder_prompt_json: '
    + JSON.stringify('定时计划触发：'+title+' [用户模板补充] 周一到六 09:00 核对表格'))[0]
  assert.equal(rabi.title, title)
  assert.equal(rabi.rabi, true)
  const native = scheduleRuns('reminders_json: '+JSON.stringify([
    { schedule_id: 'same-owner', reminder_prompt: 'Old title\nMore' },
    { schedule_id: 'other', reminder_prompt: 'Other' },
  ]))
  assert.equal(native[0].title, 'Old title')
  assert.equal(native[0].id, 'same-owner')
  assert.equal(native[1].id, 'other')
  const entry = await resolveScheduleRun({ entry: native[0], sessionId:'session', actions:{ schedules: async () => ({
    tasks: [{ id:'other', sessionId:'session', title:'Old title' }, { id:'same-owner', sessionId:'session', title:'Renamed task' }],
  }) } })
  assert.equal(entry.task.title, 'Renamed task')
  const task = { title, rawRuleId:'exact-rule', sourceRoleId:'exact-role' }
  const calls = []
  const actions = { rabiConnection: async (endpoint, body) => {
    calls.push([endpoint, body])
    if (endpoint === 'rabi-schedule-read') return { items:[task], revision:'current' }
    return { items:body.cursor ? [task] : [], nextCursor:body.cursor ? null : 'next' }
  } }
  const opened = await resolveScheduleRun({ entry:rabi, bot:{ id:'bot' }, sessionId:'session', actions })
  assert.equal(opened.task, task)
  assert.equal(calls[2][1].id, 'exact-rule')
  assert.equal(calls[2][1].sourceRoleId, 'exact-role')
  actions.rabiConnection = async () => ({ items:[task, { ...task, rawRuleId:'other-rule' }] })
  await assert.rejects(resolveScheduleRun({ entry:rabi, bot:{ id:'bot' }, sessionId:'session', actions }), /Several tasks/)
})

test('Rabi schedule summary counts distinct loaded tasks and marks partially read pages', async () => {
  const bot = { id: 'bot', name: 'Fixture' }
  const scope = { botId: bot.id, roleId: '', resource: 'schedules' }
  const first = { id: 'first', source: 'rabi' }
  const second = { id: 'second', source: 'rabi' }
  const pages = {
    '': { items: [], total: 50, nextCursor: 'next' },
    next: { items: [first], total: 49, nextCursor: 'last' },
    last: { items: [first, second], total: 48, nextCursor: null },
  }
  const requests = []
  const store = createRabiWorkspaceStore(({ cursor = '' }) => {
    requests.push(cursor)
    return { roleId: '', warnings: [], ...pages[cursor] }
  })
  const actions = { rabiWorkspace: store }
  const show = render(RabiSchedules, { bot, actions, summary: true })
  const heading = tree => text(all(tree, 'bt-section-title')[0])
  const more = tree => nodes(tree).find(node => node.type === 'button' && text(node) === 'Load more')

  assert.equal(heading(show()), 'Scheduled tasks')
  await store.visit(scope)
  assert.equal(heading(show()), 'Scheduled tasks · ≥0')
  assert.doesNotMatch(text(show()), /No scheduled tasks yet/)
  assert.deepEqual(requests, [''])

  more(show()).props.onClick()
  await store.more(scope)
  assert.equal(heading(show()), 'Scheduled tasks · ≥1')
  assert.deepEqual(requests, ['', 'next'])

  more(show()).props.onClick()
  await store.more(scope)
  assert.equal(heading(show()), 'Scheduled tasks · 2')
  assert.equal(more(show()), undefined)
  assert.deepEqual(requests, ['', 'next', 'last'])
  const withNative = render(RabiSchedules, { bot, actions, summary: true, tasks: [{ id: 'native', title: 'Native task' }] })
  assert.equal(heading(withNative()), 'Scheduled tasks · 3')

  pages[''].warnings = [{ code: 'RABI_PRIMARY_SCHEDULES_UNAVAILABLE' }]
  await store.refresh(scope)
  await store.more(scope)
  await store.more(scope)
  assert.equal(heading(show()), 'Scheduled tasks · ≥2')
  assert.match(text(show()), /Some Rabi schedules could not be read/)
  pages[''].warnings = []
  await store.visit(scope)
  assert.equal(heading(show()), 'Scheduled tasks · 2')
  assert.doesNotMatch(text(show()), /Some Rabi schedules could not be read/)

  store.accept(scope, { roleId: '', items: [], warnings: [{ code: 'RABI_PRIMARY_SCHEDULES_UNAVAILABLE' }], nextCursor: null })
  assert.equal(heading(show()), 'Scheduled tasks · ≥0')
  assert.doesNotMatch(text(show()), /No scheduled tasks yet/)
  store.accept(scope, { roleId: '', items: [], warnings: [], nextCursor: null })
  assert.equal(heading(show()), 'Scheduled tasks · 0')
  assert.match(text(show()), /No scheduled tasks yet/)
  store.dispose()
})

test('canonical recurrence rules remain visible in task descriptions', () => {
  const rrule = 'DTSTART;TZID=Asia/Shanghai:20300101T090000\nRRULE:FREQ=DAILY'
  assert.equal(timingText({ kind: 'rrule', rrule }), `On the schedule ${rrule}`)
})

test('paused Host tasks show Paused while ended and overdue tasks retain their states', () => {
  const bot = { id: 'chief', name: 'Chief' }
  const base = { botId: bot.id, sessionId: bot.id, kind: 'rrule', rrule: 'DTSTART:20300101T090000Z\nRRULE:FREQ=DAILY', title: 'Briefing', prompt: 'Check', scheduledAt: '2030-01-01T09:00:00.000Z' }
  view = { available: true, tasks: [
    { ...base, id: 'paused', status: 'paused', state: 'paused' },
    { ...base, id: 'ended', status: 'ended', state: 'finished' },
    { ...base, id: 'late', status: 'active', state: 'overdue', scheduledAt: '2020-01-01T09:00:00.000Z' },
  ] }
  const tree = expand(BotSchedules({ bot, roster: { roomsById: {} }, actions: {} }))
  const labels = all(tree, 'bt-task-next').map(text)
  assert.equal(labels[0], 'Paused')
  assert.equal(labels[1], 'Finished')
  assert.match(labels[2], /^Overdue:/)
  assert.equal(all(tree, 'bt-set-hint').filter(node => text(node).includes(base.rrule)).length, 3)
})

test('legacy recurrence descriptions remain readable', () => {
  assert.equal(timingText({ kind: 'every', everySeconds: 3600 }), 'Every hour')
  assert.match(timingText({ kind: 'daily', time: '09:00:00' }), /Every day at 09:00/)
  assert.match(timingText({ kind: 'weekly', time: '10:15:00', weekdays: [1, 2, 3, 4, 5] }), /Every weekday at 10:15/)
  assert.equal(timingText({ kind: 'cron', expression: '0 9 * * *' }), 'On the schedule 0 9 * * *')
})

test('Rabi schedules appear beside local tasks with status and no DSH delete action', () => {
  const bot = { id: 'chief', name: 'Chief', rabiPersona: { roleId: 'fixture' } }
  const items = [{ id: 'same', source: 'rabi', title: 'Remote check', kind: 'rabi', status: 'paused', schedule: { type: 'daily_time', timeOfDay: '09:00' } }]
  const scopes = []
  const actions = { rabiWorkspace: { write: () => null, writeActivity: () => undefined, writes: () => [], snapshot(scope) { scopes.push(scope); return { value: { items }, pending: false, error: null } }, subscribe: () => () => {} } }
  view = { available: true, tasks: [{ id: 'same', botId: 'chief', title: 'Local check', kind: 'every', everySeconds: 600, status: 'active' }] }
  const summary = expand(ScheduleSummary({ bot, actions }))
  assert.match(text(summary), /Scheduled tasks · 2/)
  assert.match(text(summary), /Local check/)
  assert.match(text(summary), /Remote check.*09:00.*Paused in Rabi/)
  assert.ok(scopes.every(scope => scope.botId === bot.id && scope.roleId === '' && scope.resource === 'schedules'))
  const rows = expand(RabiSchedules({ bot, actions, roster: { roomsById: {} } }))
  assert.equal(all(rows, 'bt-task-remove').length, 0)
  assert.match(text(rows), /Paused in Rabi/)
  view = { available: false, tasks: [] }
  const page = expand(SchedulesPage({ roster: { bots: [bot], rooms: [] }, actions, start: 'bot:chief' }))
  assert.match(text(page), /Remote check/)
  assert.match(text(page), /Turn on Automation tasks in DSH/)
})

test('read-only schedule summaries show the Rabi rows and block task changes', () => {
  const bot = { id: 'chief', name: 'Chief' }
  const task = { id: 'rule', source: 'rabi', title: 'Remote check', kind: 'rabi', status: 'active', schedule: { type: 'daily_time', timeOfDay: '09:00' } }
  const store = createRabiWorkspaceStore(async () => ({ roleId: '', items: [task] }))
  store.accept({ botId: bot.id, roleId: '', resource: 'schedules' }, { roleId: '', items: [task] })
  const opened = []
  const actions = { rabiWorkspace: store, openSettings: (...args) => opened.push(args), rabiConnection() { assert.fail('Cannot change Rabi tasks from a read-only window') } }
  const tree = expand(ScheduleSummary({ bot, actions, roster: { readOnly: true } }))
  assert.match(text(tree), /Remote check.*09:00.*Enabled in Rabi/)
  const controls = nodes(tree)
  const showAll = controls.find(node => node.type === 'button' && text(node) === 'Show all')
  assert.equal(showAll.props.disabled, undefined)
  showAll.props.onClick()
  assert.deepEqual(opened, [['schedules', 'bot:chief']])
  assert.equal(controls.find(node => node.type === 'button' && /New task/.test(text(node))).props.disabled, true)
  const toggle = controls.find(node => node.type === 'switch' && node.props.label === 'Activate Remote check')
  assert.equal(toggle.props.disabled, true)
  toggle.props.onChange(false)
  store.dispose()
})

test('Rabi timing preserves one-off dates and interval windows', () => {
  assert.match(timingText({ kind: 'rabi', schedule: { type: 'once_at', onceAt: '2030-01-01T09:00:00' } }), /^Once, /)
  assert.equal(timingText({ kind: 'rabi', schedule: { type: 'interval', intervalSeconds: 1800, windowStartTime: '09:00', windowEndTime: '20:30' } }), 'Every 30 minutes · 09:00–20:30')
})

test('Rabi switches write the original persona and retain the same request after uncertainty', async () => {
  const bot = { id: 'bot', rabiPersona: { roleId: 'fixture' } }
  const task = { id: 'one', rawRuleId: 'one', sourceRoleId: 'fixture', source: 'rabi', title: 'Check', status: 'active', kind: 'rabi', schedule: { type: 'daily_time', timeOfDay: '09:00' } }
  const store = createRabiWorkspaceStore(async () => ({ roleId: '', revision: 'r1', items: [task] }))
  const scope = { botId: 'bot', roleId: '', resource: 'schedules' }
  await store.visit(scope)
  const calls = []
  let reply
  const firstWrite = new Promise((_, reject) => { reply = reject })
  const actions = { rabiWorkspace: store, rabiConnection: async (endpoint, body) => {
    if (endpoint === 'rabi-schedule-read') return { revision: 'r1', items: [task] }
    calls.push({ endpoint, body })
    if (calls.length === 1) return firstWrite
    return { roleId: '', revision: 'r2', items: [{ ...task, status: 'paused' }] }
  } }
  const props = { task, bot, actions, onView: async () => {}, onEdit() {} }
  const draw = render(RabiScheduleRow, props)
  const control = draw => nodes(draw()).find(node => node.type === 'switch')
  control(draw).props.onChange(false)
  assert.match(text(draw()), /Pausing task…/)
  assert.equal(control(draw).props.checked, false)
  const reopened = render(RabiScheduleRow, props)
  assert.equal(control(reopened).props.disabled, true)
  assert.equal(control(reopened).props.checked, false)
  control(reopened).props.onChange(false)
  reply(Object.assign(new Error('unknown'), { code: 'bot/rabi-uncertain' }))
  await flush()
  assert.match(text(reopened()), /Pause not confirmed/)
  assert.equal(control(reopened).props.checked, false)
  const retry = nodes(reopened()).find(node => node.type === 'button' && text(node) === 'Retry pause')
  assert.ok(retry)
  retry.props.onClick()
  await flush()
  assert.equal(calls.length, 2)
  assert.equal(calls[0].endpoint, 'rabi-schedule-toggle')
  assert.equal(calls[0].body.expectedRoleId, 'fixture')
  assert.equal(calls[0].body.enabled, false)
  assert.equal(calls[0].body.operationId, calls[1].body.operationId)
  assert.equal(store.snapshot(scope).value.items[0].status, 'paused')
  store.dispose()
})

test('an uncertain toggle reads the task before asking for a retry and preserves other rows', async () => {
  const bot = { id: 'bot' }
  const scope = { botId: 'bot', roleId: '', resource: 'schedules' }
  const task = { id: 'one', rawRuleId: 'one', sourceRoleId: 'fixture', status: 'paused', kind: 'rabi', title: 'Check', schedule: { type: 'interval', intervalSeconds: 60 } }
  const other = { ...task, id: 'two' }
  const store = createRabiWorkspaceStore(async ({ cursor }) => ({ roleId: '', items: cursor ? [task] : [other], nextCursor: cursor ? null : 'second' }))
  await store.visit(scope)
  await store.more(scope)
  let writes = 0
  let confirm
  const readback = new Promise(resolve => { confirm = resolve })
  const actions = { rabiWorkspace: store, rabiConnection: async (endpoint, body, signal) => {
    if (endpoint === 'rabi-schedule-read') return signal ? readback : { revision: 'r1', items: [task] }
    writes++
    assert.equal(body.enabled, true)
    throw Object.assign(new Error('unknown'), { code: 'bot/rabi-uncertain' })
  } }
  const draw = render(RabiScheduleRow, { bot, task, actions, onEdit() {} })
  const control = () => nodes(draw()).find(node => node.type === 'switch')
  control().props.onChange(true)
  assert.match(text(draw()), /Resuming task…/)
  assert.equal(control().props.checked, true)
  await flush()
  assert.match(text(draw()), /Checking task status…/)
  assert.equal(control().props.checked, true)
  confirm({ revision: 'r2', items: [{ ...task, status: 'active' }] })
  await flush()
  assert.equal(writes, 1)
  assert.equal(store.writes(scope).length, 0)
  assert.deepEqual(store.snapshot(scope).value.items, [other, { ...task, status: 'active' }])
  assert.doesNotMatch(text(draw()), /Retry/)
  store.dispose()
})

test('a rejected toggle unlocks the switch and shows the action that failed', async () => {
  const bot = { id: 'bot' }
  const task = { id: 'one', rawRuleId: 'one', sourceRoleId: 'fixture', source: 'rabi', status: 'active', kind: 'rabi', title: 'Check', schedule: { type: 'interval', intervalSeconds: 60 } }
  const store = createRabiWorkspaceStore(async () => ({ roleId: '', items: [task] }))
  let reads = 0
  let refreshes = 0
  const actions = { rabiWorkspace: store, rabiConnection: async endpoint => {
    if (endpoint === 'rabi-schedule-read') { reads++; return { revision: 'r1', items: [task] } }
    throw Object.assign(new Error('stale configuration'), { code: 'bot/rabi-revision-conflict' })
  } }
  const draw = render(RabiScheduleRow, { bot, task, actions, onView: async () => { refreshes++ }, onEdit() {} })
  const control = () => nodes(draw()).find(node => node.type === 'switch')
  control().props.onChange(false)
  assert.equal(control().props.checked, false)
  await flush()
  assert.match(text(draw()), /Could not pause task/)
  assert.equal(control().props.disabled, false)
  assert.equal(control().props.checked, true)
  assert.equal(reads, 1)
  assert.equal(refreshes, 1)
  store.dispose()
})

test('personal creation chooses Rabi and group creation keeps the DSH form', () => {
  const bot = { id: 'bot', name: 'Persona', rabiPersona: { roleId: 'fixture' } }
  const roster = { bots: [bot], rooms: [{ id: 'room', name: 'Group' }] }
  const personal = TaskForm({ roster, actions: { rabiWorkspace: {} }, start: 'bot' })
  assert.equal(personal.type.name, 'NewRabiSchedule')
  const group = TaskForm({ roster, actions: {}, start: 'room' })
  assert.equal(group.type, 'form')
})

test('a Rabi read failure still lets the user select a group and create its DSH task', () => {
  const bot = { id: 'bot', name: 'Persona', rabiPersona: { roleId: 'fixture' } }
  const roster = { bots: [bot], rooms: [{ id: 'room', name: 'Group' }] }
  const actions = { rabiWorkspace: { snapshot: () => ({ value: null, error: new Error('offline') }), subscribe() {} } }
  const draw = render(TaskForm, { roster, actions, start: bot.id })
  const personal = draw()
  const loading = personal.type(personal.props)
  const picker = nodes(loading).find(node => node.type === 'menu')
  assert.ok(picker.props.items.some(item => item.id === 'room'))
  picker.props.onSelect('room')
  assert.equal(draw().type, 'form')
})

test('a revision conflict preserves form edits and lets the user retry against the reread revision', async () => {
  const bot = { id: 'bot', name: 'Persona', rabiPersona: { roleId: 'fixture' } }
  const task = { id: 'one', rawRuleId: 'one', sourceRoleId: 'fixture', title: 'Check', message: 'Original message', status: 'active', kind: 'rabi', schedule: { type: 'daily_time', timeOfDay: '09:00' } }
  const store = createRabiWorkspaceStore(async () => ({ roleId: '', revision: 'new', items: [{ ...task, title: 'Changed remotely', schedule: { type: 'daily_time', timeOfDays: ['10:00', '14:00', '18:00'] } }] }))
  const calls = []
  let done = 0
  const actions = { rabiWorkspace: store, rabiConnection: async (endpoint, body) => {
    if (endpoint === 'rabi-schedule-read') return { revision: 'new', items: [{ ...task, title: 'Changed remotely', schedule: { type: 'daily_time', timeOfDays: ['10:00', '14:00', '18:00'] } }] }
    calls.push({ endpoint, body })
    if (calls.length === 1) throw Object.assign(new Error('conflict'), { code: 'bot/rabi-revision-conflict' })
    return { roleId: '', revision: 'saved', items: [{ ...task, title: body.title }] }
  } }
  const draw = render(RabiScheduleForm, { bot, task, actions, revision: 'old', onDone: () => { done++ }, onCancel() {} })
  let tree = draw()
  nodes(tree).find(node => node.type === 'input' && node.props.value === 'Check').props.onChange({ target: { value: 'My draft' } })
  nodes(draw()).find(node => node.type === 'form').props.onSubmit({ preventDefault() {} })
  await flush()
  tree = draw()
  assert.match(text(tree), /Changed remotely/)
  assert.match(text(tree), /10:00, 14:00, 18:00/)
  assert.equal(nodes(tree).find(node => node.type === 'input' && node.props.value === 'My draft').props.disabled, false)
  nodes(tree).find(node => node.type === 'form').props.onSubmit({ preventDefault() {} })
  await flush()
  assert.equal(calls[1].body.revision, 'new')
  assert.equal(calls[1].body.title, 'My draft')
  assert.notEqual(calls[0].body.operationId, calls[1].body.operationId)
  assert.equal(done, 1)
  store.dispose()
})

test('a pending delete keeps its recovery entry after the remote task disappears', async () => {
  const bot = { id: 'bot', name: 'Persona', rabiPersona: { roleId: 'fixture' } }
  const scope = { botId: bot.id, roleId: '', resource: 'schedules' }
  const store = createRabiWorkspaceStore(async () => ({ roleId: '', revision: 'r2', items: [] }))
  const operation = { endpoint: 'rabi-schedule-delete', body: { botId: bot.id, expectedRoleId: 'fixture', id: 'gone', revision: 'r1', operationId: 'original-delete' } }
  store.retainWrite({ ...scope, itemId: 'gone' }, operation)
  await store.visit(scope)
  const calls = []
  const actions = { rabiWorkspace: store, rabiConnection: async (endpoint, body) => { calls.push({ endpoint, body }); return { roleId: '', revision: 'r2', items: [] } } }
  const tree = RabiSchedules({ bot, actions })
  const recovery = nodes(tree).find(node => node.type === RabiPendingWrite)
  assert.ok(recovery)
  const drawn = render(RabiPendingWrite, recovery.props)()
  nodes(drawn).find(node => node.type === 'button').props.onClick()
  await flush()
  assert.equal(calls[0].body.operationId, 'original-delete')
  assert.equal(store.writes(scope).length, 0)
  store.dispose()
})

test('daily editor adds and removes times and saves one sorted deduplicated rule', async () => {
  const bot = { id: 'bot', name: 'Persona', rabiPersona: { roleId: 'fixture' } }
  const task = { id: 'daily', rawRuleId: 'daily', sourceRoleId: 'fixture', title: 'Daily', message: 'Check', schedule: { type: 'daily_time', timeOfDay: '09:00:07' } }
  const store = createRabiWorkspaceStore(async () => ({ roleId: '', revision: 'r1', items: [task] }))
  const calls = []
  const actions = { rabiWorkspace: store, rabiConnection: async (endpoint, body) => { calls.push(body); return { roleId: '', revision: 'r2', items: [task] } } }
  const draw = render(RabiScheduleForm, { bot, task, actions, revision: 'r1', onDone() {}, onCancel() {} })
  const button = label => nodes(draw()).find(node => node.type === 'button' && text(node) === label)
  const time = number => nodes(draw()).find(node => node.type === 'input' && node.props['aria-label'] === `Time ${number}`)
  assert.equal(time(1).props.value, '09:00:07')
  time(1).props.onChange({ target: { value: '18:00' } })
  button('Add time').props.onClick()
  time(2).props.onChange({ target: { value: '10:00' } })
  button('Add time').props.onClick()
  time(3).props.onChange({ target: { value: '14:00' } })
  button('Add time').props.onClick()
  time(4).props.onChange({ target: { value: '10:00:00' } })
  button('Add time').props.onClick()
  nodes(draw()).find(node => node.props['aria-label'] === 'Remove time 5').props.onClick()
  nodes(draw()).find(node => node.type === 'form').props.onSubmit({ preventDefault() {} })
  await flush()
  assert.equal(calls.length, 1)
  assert.equal(calls[0].id, 'daily')
  assert.deepEqual(Array.from(calls[0].schedule.timeOfDays), ['10:00', '14:00', '18:00'])
  assert.match(timingText({ kind: 'rabi', schedule: calls[0].schedule }), /10:00, 14:00, 18:00/)
  store.dispose()
})

test('invalid daily input stays editable and uncertain full lists survive remount and retry', async () => {
  const bot = { id: 'bot', name: 'Persona', rabiPersona: { roleId: 'fixture' } }
  const task = { id: 'daily', rawRuleId: 'daily', sourceRoleId: 'fixture', title: 'Daily', message: 'Check', schedule: { type: 'daily_time', timeOfDays: ['10:00', '14:00', '18:00'] } }
  const store = createRabiWorkspaceStore(async () => ({ roleId: '', revision: 'r1', items: [task] }))
  const calls = []
  const actions = { rabiWorkspace: store, rabiConnection: async (endpoint, body) => { calls.push(body); throw new Error('unknown') } }
  const props = { bot, task, actions, revision: 'r1', onDone() {}, onCancel() {} }
  let draw = render(RabiScheduleForm, props)
  const first = () => nodes(draw()).find(node => node.props['aria-label'] === 'Time 1')
  first().props.onChange({ target: { value: '99:00' } })
  nodes(draw()).find(node => node.type === 'form').props.onSubmit({ preventDefault() {} })
  await flush()
  assert.equal(calls.length, 0)
  assert.equal(first().props.disabled, false)
  assert.match(text(draw()), /Enter each time/)
  first().props.onChange({ target: { value: '10:00' } })
  nodes(draw()).find(node => node.type === 'form').props.onSubmit({ preventDefault() {} })
  await flush()
  draw = render(RabiScheduleForm, props)
  assert.deepEqual(nodes(draw()).filter(node => /^Time [0-9]+$/.test(node.props['aria-label'] ?? '')).map(node => node.props.value), ['10:00', '14:00', '18:00'])
  nodes(draw()).find(node => node.type === 'form').props.onSubmit({ preventDefault() {} })
  await flush()
  assert.equal(calls.length, 2)
  assert.equal(calls[0], calls[1])
  store.dispose()
})


test('long daily editors use the Modal scroll region and modal-owned initial focus', () => {
  const bot = { id: 'bot', name: 'Persona', rabiPersona: { roleId: 'fixture' } }
  const times = Array.from({ length: 8 }, (_, index) => `${String(index + 10).padStart(2, '0')}:00`)
  const task = { id: 'daily', rawRuleId: 'daily', sourceRoleId: 'fixture', title: 'Daily', message: 'Check', schedule: { type: 'daily_time', timeOfDays: times } }
  const tree = render(RabiScheduleForm, { bot, task, revision: 'r1', actions: { rabiWorkspace: { write: () => null } }, onDone() {}, onCancel() {} })()
  assert.equal(tree.props.className, 'bt-rabi-task-dialog')
  assert.equal(tree.props.contentClassName, 'bt-rabi-task-content')
  assert.equal(nodes(tree).filter(node => /^Time [0-9]+$/.test(node.props['aria-label'] ?? '')).length, 8)
  const name = nodes(tree).find(node => node.type === 'input' && node.props.value === 'Daily')
  assert.equal(name.props['data-modal-autofocus'], true)
  assert.equal(name.props.autoFocus, undefined)
  assert.ok(nodes(tree).some(node => node.type === 'button' && text(node) === 'Save'))
})

test('a known HTTP method rejection releases the pending form without replaying it', async () => {
  const bot = { id: 'bot', name: 'Persona', rabiPersona: { roleId: 'fixture' } }
  const task = { id: 'daily', rawRuleId: 'daily', sourceRoleId: 'fixture', title: 'Daily', message: 'Check', schedule: { type: 'daily_time', timeOfDays: ['10:00', '14:00', '18:00'] } }
  const store = createRabiWorkspaceStore(async () => ({ roleId: '', revision: 'r1', items: [task] }))
  let calls = 0
  const actions = { rabiWorkspace: store, rabiConnection: async () => { calls++; throw Object.assign(new Error('Method rejected'), { code: 'bot/rabi-method-not-allowed' }) } }
  const draw = render(RabiScheduleForm, { bot, task, actions, revision: 'r1', onDone() {}, onCancel() {} })
  nodes(draw()).find(node => node.type === 'form').props.onSubmit({ preventDefault() {} })
  await flush()
  assert.equal(calls, 1)
  assert.equal(store.writes({ botId: 'bot', roleId: '', resource: 'schedules' }).length, 0)
  const fields = nodes(draw()).filter(node => /^Time [0-9]+$/.test(node.props['aria-label'] ?? ''))
  assert.deepEqual(fields.map(field => field.props.value), ['10:00', '14:00', '18:00'])
  assert.ok(fields.every(field => !field.props.disabled))
  store.dispose()
})


test('an ordinary Bot requires an explicit storage role and uses that role CAS for a new rule', async () => {
  const bot = { id: 'ordinary', name: 'Ordinary' }
  const store = createRabiWorkspaceStore(async () => ({ roleId: '', revision: 'catalog-hash', items: [] }))
  const calls = []
  const actions = { rabiWorkspace: store, rabiConnection: async (endpoint, body) => {
    calls.push({ endpoint, body })
    return endpoint === 'rabi-schedule-read' ? { roleId: '', revision: 'source-revision', items: [] } : { roleId: '', revision: 'new-catalog', items: [] }
  } }
  const draw = render(RabiScheduleForm, { bot, actions, roles: [{ id: 'other-role', name: 'Other' }], onDone() {}, onCancel() {} })
  nodes(draw()).find(node => node.type === 'input' && node.props.maxLength === 120).props.onChange({ target: { value: 'Personal check' } })
  nodes(draw()).find(node => node.type === 'textarea').props.onChange('Check the report')
  nodes(draw()).find(node => node.type === 'form').props.onSubmit({ preventDefault() {} })
  await flush()
  assert.equal(calls.length, 0)
  assert.match(text(draw()), /Choose a Rabi role/)
  nodes(draw()).find(node => node.type === 'menu').props.onSelect('other-role')
  nodes(draw()).find(node => node.type === 'form').props.onSubmit({ preventDefault() {} })
  await flush()
  assert.deepEqual(calls.map(call => call.endpoint), ['rabi-schedule-read', 'rabi-schedule-save'])
  assert.equal(calls[1].body.sourceRoleId, 'other-role')
  assert.equal(calls[1].body.expectedRoleId, 'other-role')
  assert.equal(calls[1].body.revision, 'source-revision')
  assert.equal(calls[1].body.botId, 'ordinary')
  assert.deepEqual(Array.from(calls[1].body.schedule.timeOfDays), ['09:00'])
  assert.equal(bot.rabiPersona, undefined)
  store.dispose()
})

test('a failed self-destination refresh retains assigned rules and exposes the failure', async () => {
  const scope = { botId: 'ordinary', roleId: '', resource: 'schedules' }
  const task = { id: 'assigned', title: 'Existing', sourceRoleId: 'another-role' }
  let unavailable = false
  const store = createRabiWorkspaceStore(async () => {
    if (unavailable) throw new Error('DS Bot owner unavailable')
    return { roleId: '', revision: 'catalog', items: [task] }
  })
  await store.visit(scope)
  unavailable = true
  await store.visit(scope)
  assert.deepEqual(store.snapshot(scope).value.items, [task])
  assert.match(store.snapshot(scope).error.message, /owner unavailable/)
  store.dispose()
})


test('personal Rabi creation remains visible when DSH Automation tasks are off', () => {
  const bot = { id: 'ordinary', name: 'Ordinary' }
  view = { available: false, tasks: [] }
  const actions = { rabiWorkspace: createRabiWorkspaceStore(async () => ({ items: [] })) }
  const tree = SchedulesPage({ roster: { bots: [bot], rooms: [] }, actions, start: bot.id })
  assert.ok(nodes(tree).some(node => node.type === RabiSchedules))
  assert.ok(nodes(tree).some(node => node.type === TaskForm))
})

test('a first destination preflight failure releases a form but does not settle an earlier unknown write', async () => {
  const bot = { id: 'bot', name: 'Persona', rabiPersona: { roleId: 'fixture' } }
  const task = { id: 'daily', rawRuleId: 'daily', sourceRoleId: 'fixture', title: 'Daily', message: 'Check', schedule: { type: 'daily_time', timeOfDays: ['10:00', '14:00'] } }
  const store = createRabiWorkspaceStore(async () => ({ roleId: '', items: [] }))
  const scope = { botId: 'bot', roleId: '', resource: 'schedules', itemId: 'daily' }
  let code = 'bot/rabi-destination-unavailable'
  const actions = { rabiWorkspace: store, rabiConnection: async () => { throw Object.assign(new Error('Unavailable'), { code }) } }
  const props = { bot, task, actions, revision: 'r1', onDone() {}, onCancel() {} }
  let draw = render(RabiScheduleForm, props)
  nodes(draw()).find(node => node.type === 'form').props.onSubmit({ preventDefault() {} })
  await flush()
  assert.equal(store.write(scope), null)
  code = 'bot/rabi-uncertain'
  nodes(draw()).find(node => node.type === 'form').props.onSubmit({ preventDefault() {} })
  await flush()
  const original = store.write(scope)
  assert.ok(original)
  code = 'bot/rabi-destination-unavailable'
  draw = render(RabiScheduleForm, props)
  nodes(draw()).find(node => node.type === 'form').props.onSubmit({ preventDefault() {} })
  await flush()
  assert.equal(store.write(scope), original)
  store.dispose()
})
