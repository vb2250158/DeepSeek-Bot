// Scheduled tasks: Settings → Scheduled tasks, a Bot's card in its settings, and the
// line in its details panel. DSH runs the tasks (see src/host/schedules.js); a task
// sends its prompt to the Bot's chat when it is due.
import { createElement as h, Fragment, useCallback, useEffect, useId, useRef, useState, useSyncExternalStore } from 'react'
import { Button, Input, InlineEditor, Menu, Modal, Switch } from './dsh-primitives.js'
import { BotAvatar, RoomAvatar } from './mark.js'
import { ClockIcon, ChevronRightIcon, CodeIcon, PauseIcon, PencilIcon, PlusIcon, RefreshIcon, ResumeIcon, TrashIcon } from './icons.js'
import { Segmented, reducedMotion } from './motion.js'
import { SelectMenu } from './select-menu.js'
import { dateLocale, hostText, t } from './i18n.js'
import { rabiDailyTimes } from '../shared/rabi-daily-times.js'

const POLL_MS = 30_000
const PENDING_POLL_MS = 1_000

// One view for every surface that shows tasks; each asks again when it mounts.
let shared = null
let publishSeq = 0
const listeners = new Set()
const rescheduleListeners = new Set()
function publish(view) {
  publishSeq += 1
  shared = view
  for (const listener of listeners) listener(view)
  for (const listener of rescheduleListeners) listener(view)
}
export function useSchedulesState(actions) {
  const [view, setView] = useState(shared)
  const [error, setError] = useState('')
  const loadRef = useRef(null)
  useEffect(() => {
    listeners.add(setView)
    let stopped = false
    let inFlight = false
    let timer
    const schedule = (nextView) => {
      clearTimeout(timer)
      if (stopped || (typeof document !== 'undefined' && document.hidden)) return
      timer = setTimeout(load, nextView?.pending === true ? PENDING_POLL_MS : POLL_MS)
    }
    const onPublish = (nextView) => {
      if (!stopped && !inFlight && nextView?.pending === true) schedule(nextView)
    }
    rescheduleListeners.add(onPublish)
    const load = () => {
      if (stopped || inFlight) return
      if (typeof document !== 'undefined' && document.hidden) return
      inFlight = true
      const seq = publishSeq
      let latest = shared
      Promise.resolve(actions.schedules?.())
        .then((next) => {
          if (stopped) return
          setError('')
          if (next !== undefined && publishSeq === seq) {
            latest = next
            publish(next)
          } else {
            latest = shared
          }
        })
        .catch((failure) => {
          if (!stopped && publishSeq === seq) setError(hostText(failure?.message ?? String(failure)))
          latest = shared
        })
        .finally(() => { inFlight = false; schedule(latest) })
    }
    loadRef.current = load
    const onVisibility = () => {
      if (document.hidden) clearTimeout(timer)
      else if (!stopped) load()
    }
    if (typeof document !== 'undefined') document.addEventListener('visibilitychange', onVisibility)
    load()
    return () => {
      stopped = true
      loadRef.current = null
      clearTimeout(timer)
      if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', onVisibility)
      listeners.delete(setView)
      rescheduleListeners.delete(onPublish)
    }
  }, [])
  return { view, error, retry: () => { setError(''); loadRef.current?.() } }
}
export function useSchedules(actions) {
  return useSchedulesState(actions).view
}

const localZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone
// The time of day as the service keeps it, HH:mm:ss.SSS: whole minutes show as HH:mm, and a
// task set to a second past the minute keeps its seconds, so the row says when it fires.
const clock = (time) => {
  const text = String(time ?? '')
  const [, minutes, seconds] = /^(\d\d:\d\d)(?::(\d\d))?/.exec(text) ?? []
  if (minutes === undefined) return text.slice(0, 5)
  return seconds === undefined || seconds === '00' ? minutes : `${minutes}:${seconds}`
}
const when = (ms, options) => new Intl.DateTimeFormat(dateLocale(), options).format(ms)
function dayAndTime(ms) {
  const sameYear = new Date(ms).getFullYear() === new Date().getFullYear()
  return when(ms, { ...(sameYear ? {} : { year: 'numeric' }), month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
}
function weekdayNames(days) {
  const names = days.map(day => when(Date.UTC(2024, 0, day), { weekday: 'short', timeZone: 'UTC' }))
  return names.join(dateLocale().startsWith('zh') || dateLocale().startsWith('ja') ? '、' : ', ')
}
function everyText(seconds) {
  if (seconds % 86400 === 0) return seconds === 86400 ? t('Every day') : t('Every {count} days', { count: seconds / 86400 })
  if (seconds % 3600 === 0) return seconds === 3600 ? t('Every hour') : t('Every {count} hours', { count: seconds / 3600 })
  return t('Every {count} minutes', { count: Math.round(seconds / 60) })
}

// How often a task runs, in the user's words.
export function timingText(task) {
  if (task.kind === 'rabi') {
    const schedule = task.schedule
    const text = schedule.type === 'daily_time' ? t('Every day at {time}', { time: (rabiDailyTimes(schedule) ?? []).join(dateLocale().startsWith('zh') ? '、' : ', ') })
      : schedule.type === 'once_at' ? t('Once, {time}', { time: dayAndTime(Date.parse(schedule.onceAt)) }) : everyText(schedule.intervalSeconds)
    return schedule.windowStartTime && schedule.windowEndTime ? `${text} · ${schedule.windowStartTime}–${schedule.windowEndTime}` : text
  }
  const zone = task.timeZone && task.timeZone !== localZone() ? ` (${task.timeZone})` : ''
  switch (task.kind) {
    case 'after':
    case 'at': return t('Once, {time}', { time: dayAndTime(Date.parse(task.scheduledAt)) })
    case 'every': return everyText(task.everySeconds)
    case 'daily': return `${t('Every day at {time}', { time: clock(task.time) })}${zone}`
    case 'weekly': {
      const days = (task.weekdays ?? []).join()
      const text = days === '1,2,3,4,5' ? t('Every weekday at {time}', { time: clock(task.time) })
        : days === '6,7' ? t('Every weekend at {time}', { time: clock(task.time) })
          : days === '1,2,3,4,5,6,7' ? t('Every day at {time}', { time: clock(task.time) })
            : t('Every {days} at {time}', { days: weekdayNames(task.weekdays ?? []), time: clock(task.time) })
      return `${text}${zone}`
    }
    case 'cron': return `${t('On the schedule {expression}', { expression: task.expression })}${zone}`
    case 'rrule': return task.rrule ? t('On the schedule {expression}', { expression: task.rrule }) : t('Custom schedule')
    default: return ''
  }
}
export const nextText = (task) => {
  if (task.source === 'rabi') return task.status === 'paused' ? t('Paused in Rabi') : t('Enabled in Rabi')
  if (task.state === 'overdue' || (task.state === undefined && task.status === 'active' && Date.parse(task.scheduledAt) <= Date.now())) return t('Overdue: {time}', { time: dayAndTime(Date.parse(task.scheduledAt)) })
  if (task.status === 'paused') return t('Paused')
  return task.status === 'active' ? t('Next: {time}', { time: dayAndTime(Date.parse(task.scheduledAt)) }) : t('Finished')
}

// A one-time task whose time has passed has nothing to resume to, so it is not paused
// either: it could only be deleted afterwards.
const lateOnce = task => (task.kind === 'at' || task.kind === 'after') && Date.parse(task.scheduledAt) <= Date.now()
const canPauseTask = task => (task.status === 'active' || task.status === 'paused') && !lateOnce(task)

function formatCheckOutcome(result) {
  if (!result) return ''
  const ms = Number.isFinite(result.durationMs) ? ` · ${result.durationMs} ms` : ''
  if (result.outcome === 'noop') {
    return `${t('No action needed · 0 tokens')}${result.summary ? ` · ${result.summary}` : ''}${ms}`
  }
  if (result.outcome === 'triggered') {
    const label = result.dryRun ? t('Would wake Bot') : t('Woke Bot')
    return `${label}${result.summary ? `: ${result.summary}` : ''}${ms}`
  }
  if (result.outcome === 'busy') return t('Check is already running')
  if (result.error) return hostText(result.error)
  return ''
}

function scriptHintParts(task) {
  if (task.mode !== 'script') return []
  const parts = []
  if ((task.checkCount ?? 0) > 0) {
    parts.push(t('Checked {checked} · Woke {triggered}', { checked: task.checkCount, triggered: task.triggerCount ?? 0 }))
  }
  if (task.pausedReason === 'error_limit') {
    parts.push(t('Paused after repeated errors'))
  }
  return parts
}

function TaskRow({ task, actions, onView, showBot, roster, canPause, initiallyExpanded = false }) {
  const readOnly = Boolean(roster?.readOnly)
  const isScript = task.mode === 'script'
  const [confirming, setConfirming] = useState(false)
  const [expanded, setExpanded] = useState(initiallyExpanded)
  const [busy, setBusy] = useState(false)
  const [running, setRunning] = useState(false)
  const [runNote, setRunNote] = useState(null)
  useEffect(() => {
    if (!confirming) return undefined
    const timer = setTimeout(() => setConfirming(false), 3000)
    return () => clearTimeout(timer)
  }, [confirming])
  const remove = () => {
    if (readOnly) return
    if (!confirming) { setConfirming(true); return }
    setBusy(true)
    void actions.scheduleDelete(task.sessionId, task.id).then(onView, () => setBusy(false))
  }
  const [failed, setFailed] = useState('')
  const toggle = () => {
    if (readOnly) return
    setBusy(true)
    setFailed('')
    void actions.schedulePause(task.sessionId, task.id, task.status !== 'active').then((next) => { setBusy(false); onView(next) }, (failure) => {
      setBusy(false)
      setFailed(hostText(failure?.message ?? String(failure)))
      // The task may have ended or changed meanwhile: show it as it is now.
      void actions.schedules?.().then(onView, () => {})
    })
  }
  const runNow = () => {
    if (readOnly || !isScript || running || typeof actions.scheduleRun !== 'function') return
    setRunning(true)
    setFailed('')
    setRunNote(null)
    void actions.scheduleRun(task.id, false).then((payload) => {
      setRunning(false)
      if (payload?.view !== undefined) onView(payload.view)
      const outcome = payload?.result
      if (outcome?.outcome === 'error') {
        setFailed(formatCheckOutcome(outcome))
      } else if (outcome) {
        setRunNote({ kind: outcome.outcome, text: formatCheckOutcome(outcome) })
      }
    }, (failure) => {
      setRunning(false)
      setFailed(hostText(failure?.message ?? String(failure)))
    })
  }
  const pausable = (canPause || isScript) && canPauseTask(task)
  const room = task.roomId ? roster.roomsById[task.roomId] : undefined
  const hintLine = [timingText(task), room ? t('in {name}', { name: room.name }) : '', ...scriptHintParts(task)].filter(Boolean).join(' · ')
  // The reason a pause or resume failed goes on a line of its own: not inside the row's
  // expand button, and not dimmed with a paused row.
  return h(Fragment, null, h('div', { className: 'bt-set-row bt-task', 'data-done': task.status === 'active' ? undefined : '', 'data-busy': busy || undefined },
    showBot ? h(BotAvatar, { bot: roster.byId[task.botId], size: 28, badge: false, live: false }) : null,
    h('button', { type: 'button', className: 'bt-set-copy bt-task-copy', 'aria-expanded': expanded || undefined, onClick: () => setExpanded(open => !open) },
      h('span', { className: 'bt-task-title-line' },
        h('span', { className: 'bt-task-title' }, task.title),
        isScript ? h('span', { className: 'bt-task-badge' }, h(CodeIcon), t('Check script')) : null),
      h('span', { className: 'bt-set-hint' }, hintLine),
      isScript
        ? (!expanded
            ? (task.lastError
                ? h('span', { className: 'bt-danger bt-task-prompt' }, task.lastError.split(/\r?\n/, 1)[0])
                : task.lastSummary
                  ? h('span', { className: 'bt-task-prompt' }, task.lastSummary)
                  : null)
            : null)
        : (task.prompt && task.prompt !== task.title ? h('span', { className: 'bt-task-prompt', 'data-open': expanded || undefined }, task.prompt) : null)),
    h('span', { className: 'bt-task-next', 'data-state': task.state === 'overdue' || task.pausedReason === 'error_limit' ? 'overdue' : undefined }, nextText(task)),
    isScript && typeof actions.scheduleRun === 'function' ? h('button', {
      type: 'button', className: 'bt-mini bt-task-remove bt-task-run', disabled: busy || running || readOnly,
      'aria-label': t('Run check now'), title: t('Run check now'), onClick: runNow,
    }, h(RefreshIcon)) : null,
    pausable ? h('button', {
      type: 'button', className: 'bt-mini bt-task-remove bt-task-pause', disabled: busy || readOnly,
      'aria-label': task.status === 'active' ? t('Pause task') : t('Resume task'), title: task.status === 'active' ? t('Pause task') : t('Resume task'), onClick: toggle,
    }, task.status === 'active' ? h(PauseIcon) : h(ResumeIcon)) : null,
    task.source === 'rabi' ? null : h('button', {
      type: 'button', className: 'bt-mini bt-task-remove', 'data-confirm': confirming || undefined, disabled: busy || readOnly,
      'aria-label': confirming ? t('Click again to delete') : t('Delete task'), title: confirming ? undefined : t('Delete task'), onClick: remove,
    }, confirming ? t('Delete') : h(TrashIcon))),
  isScript && expanded ? h('div', { className: 'bt-set-row bt-task-script-detail' },
    task.lastSummary ? h('span', { className: 'bt-set-hint' }, `${t('Last check')}: ${task.lastSummary}`) : null,
    task.lastError ? h('span', { className: 'bt-danger bt-set-hint' }, `${t('Last error')}: ${task.lastError}`) : null,
    task.script ? h('pre', { className: 'bt-task-code-preview' }, task.script) : null) : null,
  runNote ? h('div', { className: 'bt-set-row bt-task-outcome', 'data-kind': runNote.kind }, h('span', { className: 'bt-set-hint' }, runNote.text)) : null,
  failed ? h('div', { className: 'bt-set-row bt-task-failed', role: 'alert' }, h('span', { className: 'bt-danger bt-set-hint' }, failed)) : null)
}

function scheduleRunTitle(prompt) {
  return prompt.trim().split(/\r?\n/, 1)[0].replace(/^定时计划触发[:：]\s*/u, '').split(/\s*\[用户模板补充\]/u, 1)[0].trim()
}

export function scheduleRuns(content, fallback) {
  const single = /^reminder_prompt_json: (.*)$/m.exec(content ?? '')
  const id = /^schedule_id_json: (.*)$/m.exec(content ?? '')
  const batch = /^reminders_json: (.*)$/m.exec(content ?? '')
  try {
    const records = batch ? JSON.parse(batch[1]) : single
      ? [{ schedule_id: id ? JSON.parse(id[1]) : undefined, reminder_prompt: JSON.parse(single[1]) }]
      : [{ reminder_prompt: fallback }]
    if (!Array.isArray(records)) return []
    return records.filter(record => typeof record?.reminder_prompt === 'string' && record.reminder_prompt.trim())
      .map(record => ({
        id: typeof record.schedule_id === 'string' ? record.schedule_id : undefined,
        title: scheduleRunTitle(record.reminder_prompt),
        prompt: record.reminder_prompt,
        rabi: /^定时计划触发[:：]/u.test(record.reminder_prompt.trimStart()),
      }))
  } catch { return [] }
}

export async function resolveScheduleRun({ entry, bot, sessionId, actions }) {
  const owns = task => task.sessionId === sessionId || task.roomId === sessionId || (bot && task.botId === bot.id)
  if (!entry.rabi) {
    const view = await actions.schedules()
    const ownerTasks = (view?.tasks ?? []).filter(owns)
    const matches = ownerTasks.filter(task => entry.id ? task.id === entry.id : task.title === entry.title)
    if (matches.length === 1) return { native: true, task: matches[0], canPause: view?.canPause === true }
    if (matches.length > 1) throw new Error(t('Several tasks have this name.'))
  }
  if (bot && actions.rabiConnection) {
    const matches = []
    const cursors = new Set()
    let cursor
    do {
      if (cursors.has(cursor)) throw new Error(t('This task is no longer available.'))
      cursors.add(cursor)
      const view = await actions.rabiConnection('rabi-bot-view', { botId: bot.id, resource: 'schedules', ...(cursor ? { cursor } : {}) })
      if (view.warnings?.length) throw new Error(t('Some Rabi schedules could not be read. Check them in Rabi.'))
      matches.push(...view.items.filter(task => task.title === entry.title || task.message === entry.prompt))
      cursor = view.nextCursor
    } while (cursor && matches.length < 2)
    if (matches.length > 1) throw new Error(t('Several tasks have this name.'))
    if (matches.length === 1) {
      const { sourceRoleId, rawRuleId } = matches[0]
      const detail = await actions.rabiConnection('rabi-schedule-read', { botId: bot.id, sourceRoleId, id: rawRuleId })
      const task = detail.items.find(item => item.rawRuleId === rawRuleId && item.sourceRoleId === sourceRoleId)
      if (task) return { task, revision: detail.revision, roles: detail.roles ?? [] }
    }
  }
  throw new Error(t('This task is no longer available.'))
}

function ScheduleRunButton({ entry, bot, roster, sessionId, actions }) {
  const [open, setOpen] = useState(false)
  const label = t('Task: {name}', { name: entry.title || t('Scheduled task') })
  return h('div', { className: 'bt-event' },
    h('button', { type: 'button', className: 'bt-event-whole bt-scheduled-trigger', title: label,
      'aria-haspopup': 'dialog', onClick: () => setOpen(true) },
    h(ClockIcon), h('span', { className: 'bt-event-name' }, label), h(ChevronRightIcon)),
    open ? h(ScheduleRunSettings, { entry, bot, roster, sessionId, actions, close: () => setOpen(false) }) : null)
}

function ScheduleRunSettings({ entry, bot, roster, sessionId, actions, close }) {
  const [result, setResult] = useState(null)
  useEffect(() => {
    let active = true
    void resolveScheduleRun({ entry, bot, sessionId, actions }).then(
      value => { if (active) setResult(value) },
      error => { if (active) setResult({ error: hostText(error.message) }) },
    )
    return () => { active = false }
  }, [entry.id, entry.title, entry.prompt, entry.rabi, bot?.id, sessionId, actions])
  return h(Modal, { open: true, title: t('Task settings'), closeLabel: t('Close Chat'), onClose: close },
    result === null ? h('p', { role: 'status' }, t('Loading…'))
      : result.error ? h('p', { role: 'alert' }, result.error)
      : result.native ? h(TaskRow, { task: result.task, actions, roster, canPause: result.canPause, onView: close, initiallyExpanded: true })
      : Boolean(roster?.readOnly) || result.task.editable === false ? h(TaskRow, { task: result.task, actions, roster, onView: close, initiallyExpanded: true })
      : h(RabiScheduleForm, { bot, actions, task: result.task, revision: result.revision, roles: result.roles, onDone: close, onCancel: close }))
}

const scheduleLookups = new WeakMap()
function scheduleCatalog(actions) {
  const cached = scheduleLookups.get(actions)
  if (cached && Date.now() - cached.time < POLL_MS) return cached.pending
  const pending = actions.schedules().catch(error => {
    if (scheduleLookups.get(actions)?.pending === pending) scheduleLookups.delete(actions)
    throw error
  })
  scheduleLookups.set(actions, { pending, time: Date.now() })
  return pending
}

export function ScheduleTrigger({ content, fallback, roster, sessionId, actions }) {
  const entries = scheduleRuns(content, fallback)
  const resolveNames = entries.some(entry => !entry.rabi && entry.id)
  const [tasks, setTasks] = useState([])
  useEffect(() => {
    if (!resolveNames || !actions.schedules) return undefined
    let active = true
    void scheduleCatalog(actions).then(view => { if (active) setTasks(view.tasks) }, () => {})
    return () => { active = false }
  }, [actions, resolveNames])
  if (!entries.length) return h('div', { className: 'bt-event' }, t('Routine started'))
  const bot = roster.byId[sessionId]
  return entries.map((entry, index) => {
    const task = !entry.rabi && tasks.find(task => task.id === entry.id && (task.sessionId === sessionId || task.roomId === sessionId || (bot && task.botId === bot.id)))
    return h(ScheduleRunButton, { key: entry.id ?? index, entry: task ? { ...entry, title: task.title } : entry, bot, roster, sessionId, actions })
  })
}

/** Reads schedules assigned to this Bot; source roles remain owned by Rabi. */
export function RabiSchedules({ bot, actions, tasks = [], roster, summary = false }) {
  const store = actions.rabiWorkspace
  const roleId = ''
  const readOnly = Boolean(roster?.readOnly)
  const scope = { botId: bot.id, roleId, resource: 'schedules' }
  const subscribe = useCallback(listener => store.subscribe(scope, listener), [store, bot.id, roleId])
  const snapshot = useCallback(() => store.snapshot(scope), [store, bot.id, roleId])
  const { value, pending, error } = useSyncExternalStore(subscribe, snapshot)
  const [editing, setEditing] = useState(null)
  const [opening, setOpening] = useState(false)
  const [editError, setEditError] = useState('')
  const openEditor = async task => {
    if (readOnly) return
    setOpening(true); setEditError('')
    try {
      const detail = await actions.rabiConnection('rabi-schedule-read', { botId: bot.id, ...(task ? { sourceRoleId: task.sourceRoleId, id: task.rawRuleId } : {}) })
      const current = task ? detail.items.find(item => item.sourceRoleId === task.sourceRoleId && item.rawRuleId === task.rawRuleId) : undefined
      if (task && !current) throw new Error(t('No such task'))
      setEditing({ task: current, revision: task ? detail.revision : undefined, roles: detail.roles ?? [] })
    } catch (failure) { setEditError(hostText(failure.message)) }
    finally { setOpening(false) }
  }
  const refresh = () => store.refresh(scope)
  useEffect(() => {
    let stopped = false
    let inFlight = false
    let timer
    const load = () => {
      clearTimeout(timer)
      if (stopped || inFlight || (typeof document !== 'undefined' && document.hidden)) return
      inFlight = true
      void store.visit(scope).finally(() => {
        inFlight = false
        if (!stopped && (typeof document === 'undefined' || !document.hidden)) timer = setTimeout(load, POLL_MS)
      })
    }
    load()
    if (typeof document !== 'undefined') document.addEventListener('visibilitychange', load)
    return () => {
      stopped = true
      clearTimeout(timer)
      if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', load)
    }
  }, [store, bot.id, roleId])
  const all = [...tasks, ...(value?.items ?? [])]
  const incomplete = Boolean(value?.nextCursor || value?.warnings?.length)
  const count = incomplete ? `≥${all.length}` : all.length
  const title = value ? t('Scheduled tasks · {count}', { count }) : t('Scheduled tasks')
  const pendingWrites = store.writes(scope).filter(entry => !value?.items.some(item => item.id === entry.scope.itemId))
  return h('section', { className: 'bt-set-section', 'aria-busy': pending },
    h('div', { className: 'bt-rabi-task-heading' },
      h('div', { className: 'bt-section-title' }, summary ? title : `${bot.name} · Rabi`),
      h('div', { className: 'bt-rabi-task-actions' },
        summary ? h(Button, { variant: 'ghost', onClick: () => actions.openSettings('schedules', 'bot:' + bot.id) }, t('Show all')) : null,
        h(Button, { variant: 'ghost', disabled: readOnly || !value || pending || opening, onClick: () => void openEditor() }, h(PlusIcon), t('New task')))),
    !value && !error ? h('div', { className: 'bt-mem-skel', 'aria-label': t('Loading…') }, h('span'), h('span')) : null,
    error ? h('div', { role: 'alert', className: 'bt-error' }, hostText(error.message), ' ', h('button', { type: 'button', className: 'bt-more', disabled: pending, onClick: () => void store.visit(scope) }, t('Retry'))) : null,
    editError ? h('p', { role: 'alert', className: 'bt-error' }, editError) : null,
    value?.warnings?.length ? h('p', { className: 'bt-set-hint' }, t('Some Rabi schedules could not be read. Check them in Rabi.')) : null,
    ...pendingWrites.map(entry => h(RabiPendingWrite, { key: entry.operation.body.operationId, entry, actions, readOnly })),
    value && !incomplete && all.length === 0 ? h('p', { className: 'bt-set-hint' }, t('No scheduled tasks yet.')) : null,
    editing && !readOnly ? h(RabiScheduleForm, { key: `${bot.id}:${roleId}:${editing.task?.id ?? 'new'}`, bot, actions, ...editing,
      onDone: () => setEditing(null), onCancel: () => setEditing(null) }) : null,
    value?.nextCursor ? h(Button, { variant: 'ghost', disabled: pending, onClick: () => void store.more(scope) }, t('Load more')) : null,
    h('div', { className: summary ? 'bt-task-list' : 'bt-set-card' }, all.map(task => task.source === 'rabi'
      ? h(RabiScheduleRow, { key: `rabi:${task.id}`, task, bot, actions, summary, readOnly, onView: refresh, onEdit: () => void openEditor(task) }) : summary
      ? h('button', { key: `${task.source ?? 'dsh'}:${task.id}`, type: 'button', className: 'bt-task-line', onClick: () => actions.openSettings('schedules', `bot:${bot.id}`) },
          task.mode === 'script' ? h(CodeIcon) : h(ClockIcon), h('span', { className: 'bt-task-line-title' }, task.title), h('span', { className: 'bt-task-line-when' }, task.source === 'rabi' ? `${timingText(task)} · ${nextText(task)}` : timingText(task)))
      : h(TaskRow, { key: task.id, task, actions, roster, onView: publish }))))
}

export function RabiPendingWrite({ entry, actions, readOnly = false }) {
  const [error, setError] = useState('')
  const store = actions.rabiWorkspace
  const busy = Boolean(store.writeActivity(entry.scope))
  const retry = () => store.runWrite(entry.scope, { endpoint: entry.operation.endpoint, checking: true }, async () => {
    if (readOnly || store.write(entry.scope) !== entry.operation) return
    setError('')
    try {
      const result = await actions.rabiConnection(entry.operation.endpoint, entry.operation.body)
      store.accept({ ...entry.scope, itemId: undefined }, result)
      store.clearWrite(entry.scope)
    } catch (failure) { setError(hostText(failure.message)) }
  })
  return h('div', { className: 'bt-set-card bt-rabi-pending', role: 'alert' },
    h('span', null, entry.operation.body.title ?? t('Scheduled task')),
    h('span', { className: 'bt-set-hint' }, error || t('This operation needs confirmation. Retry the original request.')),
    h(Button, { disabled: readOnly || busy, onClick: () => { if (!readOnly) void retry() } }, t('Retry')))
}

export function RabiScheduleRow({ task, bot, actions, onView, onEdit, summary, readOnly = false }) {
  const [confirming, setConfirming] = useState(false)
  const [error, setError] = useState(null)
  const statusId = useId()
  const store = actions.rabiWorkspace
  const listScope = { botId: bot.id, roleId: '', resource: 'schedules' }
  const scope = { ...listScope, itemId: task.id }
  const activity = store.writeActivity(scope)
  const retained = store.write(scope)
  const locked = readOnly || Boolean(activity || retained)
  const readBody = { botId: bot.id, sourceRoleId: task.sourceRoleId, id: task.rawRuleId }
  const run = (endpoint, enabled) => {
    if (readOnly) return
    const retained = store.write(scope)
    if (endpoint ? retained : !retained) return
    const intent = retained ? { endpoint: retained.endpoint, enabled: retained.body.enabled, checking: true, retrying: true } : { endpoint, enabled }
    return store.runWrite(scope, intent, async show => {
      const toggle = intent.endpoint === 'rabi-schedule-toggle'
      let operation = retained
      const confirmToggle = async () => {
        // A read can settle the requested switch state without sending another write.
        const detail = await actions.rabiConnection('rabi-schedule-read', readBody, AbortSignal.timeout(5000)).catch(() => null)
        const item = detail?.items.find(item => item.id === task.id)
        if (item?.status !== (intent.enabled ? 'active' : 'paused')) return false
        store.updateSchedule(listScope, item)
        store.clearWrite(scope)
        return true
      }
      setError(null)
      try {
        if (toggle && retained && await confirmToggle()) return
        if (!operation) {
          const detail = await actions.rabiConnection('rabi-schedule-read', readBody)
          operation = store.retainWrite(scope, { endpoint, body: { ...readBody, expectedRoleId: task.sourceRoleId, revision: detail.revision, operationId: crypto.randomUUID(), ...(toggle ? { enabled } : {}) } })
        }
        const result = await actions.rabiConnection(operation.endpoint, operation.body)
        const item = toggle && result.items.find(item => item.id === task.id)
        if (item) store.updateSchedule(listScope, item)
        else store.accept(listScope, result)
        store.clearWrite(scope)
        setConfirming(false)
      } catch (failure) {
        const rejected = ['bot/rabi-revision-conflict', 'bot/rabi-validation', 'bot/rabi-binding-conflict', 'bot/rabi-method-not-allowed'].includes(failure.code)
        if (rejected) {
          store.clearWrite(scope)
          operation = null
          void onView().catch(() => {})
        }
        if (toggle && operation) {
          show({ ...intent, checking: true })
          if (await confirmToggle()) return
        }
        setError({ message: hostText(failure.message), ...(toggle ? { enabled: intent.enabled } : {}) })
      }
    })
  }
  const togglePending = (activity?.endpoint ?? retained?.endpoint) === 'rabi-schedule-toggle'
  const requested = activity?.enabled ?? retained?.body.enabled
  const toggleFailed = !locked && typeof error?.enabled === 'boolean'
  let status
  if (togglePending) {
    if (!activity) status = t(requested ? 'Resume not confirmed' : 'Pause not confirmed')
    else if (activity.checking) status = t('Checking task status…')
    else status = t(requested ? 'Resuming task…' : 'Pausing task…')
  } else if (toggleFailed) status = t(error.enabled ? 'Could not resume task' : 'Could not pause task')
  else status = nextText(task)
  if (task.inheritedPrimary) return h('div', { className: summary ? 'bt-task-line' : 'bt-set-row bt-task bt-rabi-task-row' },
    h(ClockIcon), h('div', { className: 'bt-rabi-task-main' },
      h('span', { className: 'bt-task-title' }, task.title),
      h('span', { className: 'bt-set-hint' }, timingText(task), ' · ', status, ' · ', t('Managed in Rabi'))))
  return h('div', { className: 'bt-rabi-task' },
    h('div', { className: summary ? 'bt-task-line' : 'bt-set-row bt-task bt-rabi-task-row' },
      h(ClockIcon),
      h('div', { className: 'bt-rabi-task-main' },
        h(Button, { variant: 'ghost', className: 'bt-rabi-task-copy', onClick: onEdit, disabled: locked, 'aria-label': task.title },
          h('span', { className: 'bt-task-title' }, task.title),
          h('span', { className: 'bt-set-hint' }, timingText(task), ' ',
            h('span', { className: 'bt-rabi-task-status' },
              h('span', { 'aria-hidden': true }, '· '),
              h('span', { id: statusId, role: 'status', title: toggleFailed ? error.message : undefined }, status)))),
        togglePending && retained && (!activity || activity.retrying)
          ? h(Button, { variant: 'ghost', size: 'sm', className: 'bt-rabi-task-retry', disabled: readOnly || Boolean(activity), onClick: () => void run() }, t(requested ? 'Retry resume' : 'Retry pause')) : null),
      h('div', { className: 'bt-rabi-task-actions' },
        h(Switch, { checked: togglePending ? requested : task.status === 'active', disabled: locked, label: t('Activate {name}', { name: task.title }), describedBy: statusId, onChange: enabled => void run('rabi-schedule-toggle', enabled) }),
        !summary ? h(Button, { variant: 'ghost', size: 'sm', disabled: locked, onClick: onEdit, 'aria-label': t('Edit task') }, h(PencilIcon)) : null,
        !summary ? h(Button, { variant: 'ghost', size: 'sm', className: 'bt-rabi-task-delete', disabled: locked, onClick: () => confirming ? void run('rabi-schedule-delete') : setConfirming(true), 'aria-label': t('Delete task') }, confirming ? t('Click again to delete') : h(TrashIcon)) : null)),
    !togglePending && !toggleFailed && (error || retained) ? h('div', { role: 'alert', className: 'bt-error' }, error?.message || t('This operation needs confirmation. Retry the original request.'), retained ? h(Button, { disabled: readOnly || Boolean(activity), onClick: () => void run() }, t('Retry')) : null) : null)
}

/** Saves the original request key on retries; timing remains interpreted by Rabi. */
export function RabiScheduleForm({ bot, actions, task, revision, roles = [], onDone, onCancel, roster, onTarget }) {
  const scope = { botId: bot.id, roleId: '', resource: 'schedules', itemId: task?.id ?? 'new' }
  const held = actions.rabiWorkspace.write(scope)
  const schedule = held?.body.schedule ?? task?.schedule
  const [sourceRoleId, setSourceRoleId] = useState(held?.body.sourceRoleId ?? task?.sourceRoleId ?? bot.rabiPersona?.roleId ?? '')
  const [choosingRole, setChoosingRole] = useState(false)
  const [title, setTitle] = useState(held?.body.title ?? task?.title ?? '')
  const [message, setMessage] = useState(held?.body.message ?? task?.message ?? '')
  const [template, setTemplate] = useState(held?.body.template ?? task?.template ?? '')
  const [kind, setKind] = useState(schedule?.type ?? 'daily_time')
  const [times, setTimes] = useState(() => schedule?.type === 'daily_time' ? (rabiDailyTimes(schedule) ?? ['']) : ['09:00'])
  const [at, setAt] = useState(schedule?.onceAt ?? inAnHour())
  const [seconds, setSeconds] = useState(schedule?.intervalSeconds ?? 600)
  const [windowStart, setWindowStart] = useState(schedule?.windowStartTime ?? '')
  const [windowEnd, setWindowEnd] = useState(schedule?.windowEndTime ?? '')
  const [enabled, setEnabled] = useState(held?.body.enabled ?? task?.status !== 'paused')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [choosing, setChoosing] = useState(false)
  const [expectedRevision, setExpectedRevision] = useState(revision)
  const [conflict, setConflict] = useState(null)
  const operation = useRef(held)
  const locked = busy || Boolean(operation.current)
  const submit = async event => {
    event?.preventDefault()
    if (busy) return
    const retrying = Boolean(operation.current)
    const dailyTimes = kind === 'daily_time' ? rabiDailyTimes({ timeOfDays: times }) : null
    if (!operation.current && kind === 'daily_time' && !dailyTimes) { setError(t('Enter each time as HH:mm or HH:mm:ss.')); return }
    if (!operation.current && !sourceRoleId) { setError(t('Choose a Rabi role to store this rule.')); return }
    const capture = roleRevision => actions.rabiWorkspace.retainWrite(scope, { endpoint: 'rabi-schedule-save', body: { botId: bot.id, sourceRoleId, expectedRoleId: sourceRoleId, ...(task ? { id: task.rawRuleId ?? task.id } : {}), ...(task?.template ? { template } : {}), revision: roleRevision, operationId: crypto.randomUUID(), title, message, enabled,
      schedule: { type: kind, ...(kind === 'daily_time' ? { timeOfDays: dailyTimes } : kind === 'once_at' ? { onceAt: at } : { intervalSeconds: Number(seconds), windowStartTime: windowStart, windowEndTime: windowEnd }) } } })
    setBusy(true); setError('')
    try {
      if (!operation.current) {
        const detail = expectedRevision ? null : await actions.rabiConnection('rabi-schedule-read', { botId: bot.id, sourceRoleId, ...(task ? { id: task.rawRuleId ?? task.id } : {}) })
        operation.current = capture(expectedRevision ?? detail.revision)
      }
      const result = await actions.rabiConnection(operation.current.endpoint, operation.current.body)
      actions.rabiWorkspace.accept({ botId: bot.id, roleId: scope.roleId, resource: 'schedules' }, result)
      actions.rabiWorkspace.clearWrite(scope); operation.current = null
      await onDone()
    }
    catch (failure) {
      if (['bot/rabi-revision-conflict', 'bot/rabi-validation', 'bot/rabi-binding-conflict', 'bot/rabi-method-not-allowed'].includes(failure.code)) {
        actions.rabiWorkspace.clearWrite(scope); operation.current = null
      }
      if (failure.code === 'bot/rabi-destination-unavailable' && !retrying) { actions.rabiWorkspace.clearWrite(scope); operation.current = null }
      if (failure.code === 'bot/rabi-revision-conflict') {
        const latest = await actions.rabiConnection('rabi-schedule-read', { botId: bot.id, sourceRoleId, ...(task ? { id: task.rawRuleId ?? task.id } : {}) }).catch(() => null)
        if (latest) { setExpectedRevision(latest.revision); setConflict(latest.items.find(item => item.rawRuleId === (task?.rawRuleId ?? task?.id)) ?? { title: t('No such task') }) }
      }
      setError(hostText(failure.message))
    }
    finally { setBusy(false) }
  }
  const input = (label, value, change, extra = {}) => h('label', { className: 'bt-rabi-task-field' }, h('span', null, t(label)), h(Input, { value, disabled: locked, onChange: event => change(event.target.value), ...extra }))
  return h(Modal, { open: true, title: `${bot.name} · ${t(task ? 'Edit task' : 'New task')} · Rabi`, closeLabel: t('Close'), onClose: busy ? () => {} : onCancel, className: 'bt-rabi-task-dialog', contentClassName: 'bt-rabi-task-content' },
    h('form', { className: 'bt-rabi-task-form', onSubmit: event => void submit(event) },
      onTarget ? h(Menu, { open: choosing, portal: true, onClose: () => setChoosing(false), selectedId: bot.id,
        anchor: h(Button, { type: 'button', disabled: locked, onClick: () => setChoosing(true) }, t('Send to'), ' · ', bot.name),
        items: [...roster.bots, ...roster.rooms].map(item => ({ id: item.id, label: item.name })), onSelect: id => { setChoosing(false); onTarget(id) } }) : null,
      !task ? h(Menu, { open: choosingRole, portal: true, onClose: () => setChoosingRole(false), selectedId: sourceRoleId, anchor: h(Button, { type: 'button', disabled: locked, onClick: () => setChoosingRole(true) }, t('Store rule in Rabi role'), ' · ', roles.find(role => role.id === sourceRoleId)?.name ?? (sourceRoleId || t('Choose a role'))), items: roles.map(role => ({ id: role.id, label: role.name })), onSelect: id => { setSourceRoleId(id); setExpectedRevision(undefined); setChoosingRole(false) } }) : h('p', { className: 'bt-set-hint' }, t('Store rule in Rabi role'), ' · ', sourceRoleId),
      input('Name', title, setTitle, { required: true, maxLength: 120, 'data-modal-autofocus': true }),
      task?.actionType === 'run_script' ? h('p', { className: 'bt-set-hint' }, t('This task runs a script. Its action stays in Rabi.')) : h('div', { className: 'bt-rabi-task-field' }, h('span', null, t('What to do')),
        locked ? h('div', { className: 'bt-rabi-document' }, message) : h(InlineEditor, { value: message, label: t('What to do'), onChange: setMessage, onSave: () => void submit(), onCancel })),
      task?.template && task.actionType !== 'run_script' ? h('div', { className: 'bt-rabi-task-field' }, h('span', null, t('Instructions template')),
        locked ? h('div', { className: 'bt-rabi-document' }, template) : h(InlineEditor, { value: template, label: t('Instructions template'), onChange: setTemplate, onSave: () => void submit(), onCancel })) : null,
      h('div', { className: 'bt-rabi-task-kinds' }, [['daily_time', 'Every day'], ['interval', 'Repeat'], ['once_at', 'Once']].map(([value, label]) => h(Button, { key: value, type: 'button', disabled: locked, 'aria-pressed': kind === value, onClick: () => setKind(value) }, t(label)))),
      kind === 'daily_time' ? h('div', { className: 'bt-rabi-task-field' },
        ...times.map((time, index) => h('div', { key: index, className: 'bt-rabi-task-field' },
          input('Time', time, value => setTimes(current => current.map((item, position) => position === index ? value : item)), { placeholder: '09:00', 'aria-label': t('Time {number}', { number: index + 1 }), required: true }),
          times.length > 1 ? h(Button, { type: 'button', variant: 'ghost', disabled: locked, onClick: () => setTimes(current => current.filter((_, position) => position !== index)), 'aria-label': t('Remove time {number}', { number: index + 1 }) }, t('Remove time')) : null)),
        h(Button, { type: 'button', variant: 'ghost', disabled: locked, onClick: () => setTimes(current => [...current, '09:00']) }, h(PlusIcon), t('Add time')),
        h('span', { className: 'bt-set-hint' }, t('Duplicate times are combined when saved.'))) : null,
      kind === 'once_at' ? input('Date and time', at, setAt, { placeholder: '2030-01-01T09:00:00', required: true }) : null,
      kind === 'interval' ? h(Fragment, null, input('Interval in seconds', seconds, setSeconds, { type: 'number', min: 1, required: true }), input('Window start', windowStart, setWindowStart, { placeholder: '09:00' }), input('Window end', windowEnd, setWindowEnd, { placeholder: '20:30' })) : null,
      h('label', { className: 'bt-rabi-task-enabled' }, t('Enabled in Rabi'), h(Switch, { checked: enabled, label: t('Enabled in Rabi'), disabled: locked, onChange: setEnabled })),
      h('p', { className: 'bt-set-hint' }, t('Times use the Rabi host time zone.')),
      conflict ? h('div', { className: 'bt-set-card' }, t('Current rule in Rabi. Review before saving your edits.'), h('p', null, conflict.title), h('p', null, conflict.message), h('p', null, conflict.template), conflict.schedule ? timingText(conflict) : null) : null,
      error || operation.current ? h('p', { role: 'alert', className: 'bt-error' }, error || t('This operation needs confirmation. Retry the original request.')) : null,
      h('div', { className: 'bt-actions' }, h(Button, { type: 'button', disabled: busy, onClick: onCancel }, t('Cancel')), h(Button, { type: 'submit', disabled: busy || !title.trim(), variant: 'primary' }, t(operation.current && error ? 'Retry' : 'Save')))))
}

function NewRabiSchedule({ bot, roster, actions, onTarget, onCancel }) {
  const [setup, setSetup] = useState(() => null)
  const [error, setError] = useState('')
  const [choosing, setChoosing] = useState(false)
  const load = () => { setError(''); return actions.rabiConnection('rabi-schedule-read', { botId: bot.id }).then(setSetup, failure => setError(hostText(failure.message))) }
  useEffect(() => { void load() }, [bot.id])
  if (!setup) return h('div', { role: error ? 'alert' : 'status', className: error ? 'bt-error' : 'bt-set-hint' },
    h(Menu, { open: choosing, portal: true, onClose: () => setChoosing(false), selectedId: bot.id,
      anchor: h(Button, { type: 'button', onClick: () => setChoosing(true) }, t('Send to'), ' · ', bot.name),
      items: [...roster.bots, ...roster.rooms].map(item => ({ id: item.id, label: item.name })), onSelect: id => { setChoosing(false); onTarget(id) } }),
    error || t('Loading…'), error ? h(Button, { onClick: () => void load() }, t('Retry')) : null,
    h(Button, { onClick: onCancel }, t('Cancel')))
  return h(RabiScheduleForm, { bot, roster, actions, roles: setup.roles, onTarget, onCancel, onDone: onCancel })
}

const pad = number => String(number).padStart(2, '0')
function inAnHour() {
  const date = new Date(Date.now() + 3600_000)
  date.setMinutes(0, 0, 0)
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:00`
}
const KINDS = [['at', 'Once'], ['daily', 'Every day'], ['weekly', 'Every week'], ['every', 'Repeat']]
const UNITS = [['minutes', 1, 'minutes'], ['hours', 60, 'hours'], ['days', 1440, 'days']]
const SCRIPT_PLACEHOLDER = 'const res = await tools.web_fetch({ url: "https://example.com/status" });\nif (!res.body.content.includes("ERROR")) return null;\nreturn "Service check failed — inspect latest status.";'

export function TaskForm({ roster, actions, start, canPrompt = true, canScript = false, onDone, onCancel }) {
  // A task goes to a Bot's chat or to a group chat, where it reads as your message.
  const [mode, setMode] = useState(() => (!canPrompt && canScript ? 'script' : 'prompt'))
  const [target, setTarget] = useState(start ?? roster.bots[0]?.id ?? '')
  const [title, setTitle] = useState('')
  const [prompt, setPrompt] = useState('')
  const [script, setScript] = useState('')
  const [kind, setKind] = useState(() => (!canPrompt && canScript ? 'every' : 'daily'))
  const [kindTouched, setKindTouched] = useState(false)
  const [at, setAt] = useState(inAnHour)
  const [time, setTime] = useState('09:00')
  const [weekdays, setWeekdays] = useState([1, 2, 3, 4, 5])
  const [count, setCount] = useState(() => (!canPrompt && canScript ? 5 : 1))
  const [unit, setUnit] = useState(() => (!canPrompt && canScript ? 'minutes' : 'hours'))
  const [busy, setBusy] = useState(false)
  const [testing, setTesting] = useState(false)
  const [testResult, setTestResult] = useState(null)
  const [error, setError] = useState('')
  const formRef = useRef(null)
  useEffect(() => { formRef.current?.scrollIntoView?.({ block: 'nearest', behavior: reducedMotion() ? 'auto' : 'smooth' }) }, [])
  const switchMode = (nextMode) => {
    setMode(nextMode)
    setError('')
    setTestResult(null)
    if (!kindTouched) {
      if (nextMode === 'script') {
        setKind('every')
        setCount(5)
        setUnit('minutes')
      } else {
        setKind('daily')
      }
    }
  }
  const validAt = kind !== 'at' || (at !== '' && Number.isFinite(Date.parse(at)))
  const validDays = kind !== 'weekly' || weekdays.length > 0
  const validEvery = kind !== 'every' || (Number.isFinite(Number(count)) && Number(count) >= 1)
  const validBody = mode === 'script' ? script.trim() !== '' : prompt.trim() !== ''
  const timing = () => {
    if (kind === 'at') {
      const parsed = new Date(at)
      if (!Number.isFinite(parsed.getTime())) throw new Error('invalid date')
      return { kind, at: parsed.toISOString() }
    }
    if (kind === 'every') {
      const minutes = Math.round(Number(count) * UNITS.find(([id]) => id === unit)[1])
      if (!Number.isFinite(minutes) || minutes < 1) throw new Error('invalid interval')
      return { kind, minutes }
    }
    if (kind === 'weekly' && weekdays.length === 0) throw new Error('pick a day')
    return { kind, time, timeZone: localZone(), ...(kind === 'weekly' ? { weekdays } : {}) }
  }
  const testScript = () => {
    if (testing || !target || script.trim() === '' || typeof actions.scheduleTest !== 'function') return
    setTesting(true)
    setError('')
    setTestResult(null)
    void actions.scheduleTest({ target, title: title.trim() || 'Check draft', script, prompt })
      .then((payload) => {
        setTesting(false)
        const outcome = payload?.result
        if (!outcome) return
        if (outcome.outcome === 'error') {
          setError(formatCheckOutcome(outcome))
        } else {
          setTestResult({ kind: outcome.outcome, text: formatCheckOutcome({ ...outcome, dryRun: true }) })
        }
      }, (failure) => {
        setTesting(false)
        setError(hostText(failure?.message ?? String(failure)))
      })
  }
  const submit = (event) => {
    event.preventDefault()
    if (busy) return
    setBusy(true)
    setError('')
    let when
    try { when = timing() } catch { setError(kind === 'weekly' ? t('Pick at least one day') : t('Pick a date and time')); setBusy(false); return }
    const payload = mode === 'script'
      ? { mode: 'script', target, title, script, prompt, when }
      : { target, title, prompt, when }
    void actions.scheduleCreate(payload)
      .then(onDone, (failure) => { setError(hostText(failure?.message ?? String(failure))); setBusy(false) })
  }
  const toggleDay = day => setWeekdays(days => (days.includes(day) ? days.filter(item => item !== day) : [...days, day].sort()))
  const rabiBot = roster.bots.find(bot => bot.id === target)
  const rabiPrompt = Boolean(rabiBot && actions.rabiWorkspace)
  const modeChoice = (canPrompt || rabiPrompt) && canScript ? h('div', { className: 'bt-set-row bt-bs-row' },
      h('span', { className: 'bt-set-copy' }, h('span', { className: 'bt-bs-label' }, t('Mode'))),
      h(Segmented, { label: t('Mode'), value: mode }, [
        h('button', { key: 'prompt', type: 'button', 'aria-pressed': mode === 'prompt', onClick: () => switchMode('prompt') }, t('Prompt')),
        h('button', { key: 'script', type: 'button', 'aria-pressed': mode === 'script', onClick: () => switchMode('script') }, t('Check script')),
      ])) : null
  if (rabiPrompt && mode === 'prompt') {
    const form = h(NewRabiSchedule, { key: rabiBot.id, bot: rabiBot, roster, actions, onTarget: setTarget, onCancel })
    return modeChoice === null ? form : h(Fragment, null, modeChoice, form)
  }
  return h('form', { ref: formRef, className: 'bt-set-card bt-task-form', onSubmit: submit },
    modeChoice,
    h('div', { className: 'bt-set-row bt-bs-row' },
      h('span', { className: 'bt-set-copy' }, h('span', { className: 'bt-bs-label' }, t('Send to'))),
      h(SelectMenu, {
        className: 'bt-task-bot',
        'aria-label': t('Send to'),
        value: target,
        options: [
          { group: t('Bots'), options: roster.bots.map(bot => ({ value: bot.id, label: bot.name })) },
          ...(roster.rooms.length > 0 ? [{ group: t('Group chats'), options: roster.rooms.map(room => ({ value: room.id, label: room.name })) }] : []),
        ],
        onChange: setTarget,
      })),
    h('label', { className: 'bt-set-row bt-bs-row' },
      h('span', { className: 'bt-set-copy' }, h('span', { className: 'bt-bs-label' }, t('Name'))),
      h('input', { className: 'bt-bs-input', value: title, maxLength: 120, placeholder: mode === 'script' ? t('Check CI status') : t('Morning briefing'), autoFocus: true, onChange: event => setTitle(event.target.value) })),
    mode === 'script'
      ? h(Fragment, null,
          h('label', { className: 'bt-set-row bt-bs-row bt-bs-stack' },
            h('span', { className: 'bt-set-copy' }, h('span', { className: 'bt-bs-label' }, t('Check script'))),
            h('textarea', {
              className: 'bt-bs-input bt-bs-area bt-task-code',
              value: script,
              rows: 5,
              spellCheck: false,
              placeholder: SCRIPT_PLACEHOLDER,
              onChange: event => setScript(event.target.value),
            })),
          h('label', { className: 'bt-set-row bt-bs-row' },
            h('span', { className: 'bt-set-copy' }, h('span', { className: 'bt-bs-label' }, t('Fallback prompt'))),
            h('input', { className: 'bt-bs-input', value: prompt, placeholder: t('Optional, used if script returns true'), onChange: event => setPrompt(event.target.value) })))
      : h('label', { className: 'bt-set-row bt-bs-row bt-bs-stack' },
          h('span', { className: 'bt-set-copy' }, h('span', { className: 'bt-bs-label' }, t('What to do'))),
          h('textarea', { className: 'bt-bs-input bt-bs-area', value: prompt, rows: 3, placeholder: t('Sum up what changed since yesterday and what needs me today.'), onChange: event => setPrompt(event.target.value) })),
    h('div', { className: 'bt-set-row bt-bs-row bt-bs-stack' },
      h('span', { className: 'bt-set-copy' }, h('span', { className: 'bt-bs-label' }, t('When'))),
      h(Segmented, { label: t('When'), value: kind }, KINDS.map(([id, label]) => h('button', { key: id, type: 'button', 'aria-pressed': kind === id, onClick: () => { setKindTouched(true); setKind(id) } }, t(label)))),
      h('div', { key: kind, className: 'bt-task-when bt-veil' },
        kind === 'at' ? h('input', { className: 'bt-input', type: 'datetime-local', value: at, 'aria-label': t('Date and time'), onChange: event => setAt(event.target.value) }) : null,
        kind === 'weekly' ? h('div', { className: 'bt-task-days', role: 'group', 'aria-label': t('Days') }, [1, 2, 3, 4, 5, 6, 7].map(day => h('button', {
          key: day, type: 'button', className: 'bt-task-day', 'aria-pressed': weekdays.includes(day), onClick: () => toggleDay(day),
        }, when(Date.UTC(2024, 0, day), { weekday: 'narrow', timeZone: 'UTC' })))) : null,
        kind === 'daily' || kind === 'weekly' ? h('input', { className: 'bt-input bt-task-time', type: 'time', value: time, 'aria-label': t('Time'), onChange: event => setTime(event.target.value) }) : null,
        kind === 'every' ? h(Fragment, null,
          h('span', { className: 'bt-task-every' }, t('Every')),
          h('input', { className: 'bt-input bt-task-count', type: 'number', min: 1, value: count, 'aria-label': t('How many'), onChange: event => setCount(event.target.value) }),
          h(SelectMenu, {
            className: 'bt-task-unit',
            'aria-label': t('Unit'),
            value: unit,
            options: UNITS.map(([id, , label]) => ({ value: id, label: t(label) })),
            onChange: setUnit,
          })) : null)),
    testResult ? h('div', { className: 'bt-set-row bt-task-outcome', 'data-kind': testResult.kind }, h('span', { className: 'bt-set-hint' }, testResult.text)) : null,
    error ? h('div', { className: 'bt-set-row' }, h('span', { className: 'bt-danger bt-set-hint' }, error)) : null,
    h('div', { className: 'bt-set-row bt-task-foot' },
      mode === 'script' && typeof actions.scheduleTest === 'function'
        ? h('button', { type: 'button', className: 'bt-soft bt-soft-sm', disabled: busy || testing || !target || script.trim() === '', onClick: testScript }, testing ? t('Testing…') : t('Test check'))
        : null,
      h('button', { type: 'button', className: 'bt-soft bt-soft-sm', onClick: onCancel }, t('Cancel')),
      h('button', { type: 'submit', className: 'bt-send bt-soft-sm', disabled: busy || !target || title.trim() === '' || !validBody || !validAt || !validDays || !validEvery }, busy ? t('Creating…') : t('Create task'))))
}

// Settings has no schedule service to show: either the DSH schedule plugin is off
// (and can be enabled directly on DSH 0.2.2+), waiting for a restart, failed to start,
// or needs the older DSH Plugins page to turn on Automation tasks.
function AutomationOff({ view, actions, readOnly, onEnabled, onRetry }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const restartRequired = view?.restartRequired === true
  const canEnable = !restartRequired && view?.canEnable === true && typeof actions.scheduleEnable === 'function'
  const failed = view?.reason === 'error'
  const lockedDisabled = !restartRequired && !canEnable && view?.reason === 'disabled'
  const enable = () => {
    if (busy || !canEnable || readOnly) return
    setBusy(true)
    setError('')
    void Promise.resolve(actions.scheduleEnable())
      .then((next) => {
        setBusy(false)
        if (next?.error) setError(hostText(next.error))
        if (next !== undefined) onEnabled?.(next)
      }, (failure) => {
        setBusy(false)
        setError(hostText(failure?.message ?? String(failure)))
      })
  }
  if (restartRequired) {
    return h('div', { className: 'bt-set-card bt-task-off' },
      h('span', { className: 'bt-task-off-mark' }, h(ClockIcon)),
      h('span', { className: 'bt-task-off-title' }, t('Scheduled tasks are off')),
      h('span', { className: 'bt-set-hint' }, t('Restart DS Bot for scheduled tasks to take effect.')))
  }
  if (canEnable) {
    return h('div', { className: 'bt-set-card bt-task-off' },
      h('span', { className: 'bt-task-off-mark' }, h(ClockIcon)),
      h('span', { className: 'bt-task-off-title' }, t('Scheduled tasks are off')),
      h('span', { className: 'bt-set-hint' }, t('Turn on scheduled tasks to run prompts automatically on a schedule.')),
      error ? h('span', { className: 'bt-danger bt-set-hint', role: 'alert' }, error) : null,
      h('button', { type: 'button', className: 'bt-send bt-soft-sm', 'data-tour': 'open-plugins', disabled: busy || readOnly, onClick: enable }, busy ? t('Turning on…') : t('Turn on scheduled tasks')))
  }
  if (failed) {
    return h('div', { className: 'bt-set-card bt-task-off' },
      h('span', { className: 'bt-task-off-mark' }, h(ClockIcon)),
      h('span', { className: 'bt-task-off-title' }, t('Scheduled tasks failed to start')),
      h('span', { className: 'bt-set-hint' }, t('Restart DS Bot, or refresh status after fixing the issue.')),
      view?.error ? h('span', { className: 'bt-danger bt-set-hint', role: 'alert' }, hostText(view.error)) : null,
      h('button', { type: 'button', className: 'bt-soft bt-soft-sm', onClick: () => onRetry?.() }, t('Refresh status')))
  }
  if (lockedDisabled) {
    return h('div', { className: 'bt-set-card bt-task-off' },
      h('span', { className: 'bt-task-off-mark' }, h(ClockIcon)),
      h('span', { className: 'bt-task-off-title' }, t('Scheduled tasks are off')),
      h('span', { className: 'bt-set-hint' }, t('Scheduled tasks cannot be changed here.')))
  }
  return h('div', { className: 'bt-set-card bt-task-off' },
    h('span', { className: 'bt-task-off-mark' }, h(ClockIcon)),
    h('span', { className: 'bt-task-off-title' }, t('Turn on Automation tasks in DSH')),
    h('span', { className: 'bt-set-hint' }, t('Switch on Automation tasks on the Plugins page in Settings.')),
    h('button', { type: 'button', className: 'bt-soft bt-soft-sm', 'data-tour': 'open-plugins', onClick: () => actions.openSettings('dsh', 'plugins') }, t('Open Plugins')))
}

// A plain `start` opens the create form for that Bot or group chat; the
// `bot:<id>`/`room:<id>` form asks for just that owner's tasks, which is how a
// Bot's own view gets here.
export function SchedulesPage({ roster, actions, start }) {
  const readOnly = Boolean(roster?.readOnly)
  const { view, error: loadError, retry } = useSchedulesState(actions)
  // "Show all" lifts the owner filter here: Settings keeps one Scheduled tasks page per
  // visit, so a route back to the same page would not reach it.
  const [owner, setOwner] = useState(() => (start?.startsWith('bot:') ? start.slice(4) : start?.startsWith('room:') ? start.slice(5) : null))
  // `start` is either a Bot or group chat id (open the form for it) or a `bot:` / `room:`
  // filter; the form only ever gets a plain id, so a lifted filter leaves it unset.
  const filter = start?.startsWith('bot:') || start?.startsWith('room:')
  const [adding, setAdding] = useState(Boolean(start) && !filter && !readOnly)
  const addTarget = owner ?? (filter ? undefined : start)
  const rabiBots = actions.rabiWorkspace ? roster.bots.filter(bot => owner === null || owner === bot.id) : []
  const rabiSections = rabiBots.map(bot => h(RabiSchedules, { key: 'rabi:' + bot.id, bot, actions, roster }))
  const showAll = owner !== null ? h('button', { type: 'button', className: 'bt-soft bt-soft-sm', onClick: () => setOwner(null) }, t('Show all')) : null
  const closeForm = () => setAdding(false)
  const rabiTarget = rabiBots.find(bot => bot.id === (addTarget ?? roster.bots[0]?.id))
  const offContent = (native, key) => !rabiSections.length ? native : [
    ...rabiSections,
    adding && !readOnly && rabiTarget ? h(TaskForm, { key: 'form', roster, actions, start: rabiTarget.id, onDone: closeForm, onCancel: closeForm }) : null,
    h(Fragment, { key }, showAll, native),
  ]
  if (view === null) {
    if (loadError) {
      return offContent(h('div', { className: 'bt-set-card bt-task-off' },
        h('span', { className: 'bt-task-off-mark' }, h(ClockIcon)),
        h('span', { className: 'bt-danger bt-set-hint', role: 'alert' }, loadError),
        h('button', { type: 'button', className: 'bt-soft bt-soft-sm', onClick: retry }, t('Retry'))), 'load-error')
    }
    return offContent(h('div', { className: 'bt-set-hint' }, t('Loading…')), 'loading')
  }
  const hasAnyService = view.available === true || view.scriptAvailable === true || (view.tasks?.length ?? 0) > 0
  if (!hasAnyService) {
    if (view.pending === true) return offContent(h('div', { className: 'bt-set-hint' }, t('Starting scheduled tasks…')), 'pending')
    return offContent(h(AutomationOff, { view, actions, readOnly, onEnabled: publish, onRetry: retry }), 'off')
  }
  const shown = next => { publish(next); closeForm() }
  const byChat = [
    ...roster.bots.map(bot => [bot.id, h(BotAvatar, { bot, size: 18, badge: false, live: false }), bot.name, view.tasks.filter(task => task.botId === bot.id)]),
    ...roster.rooms.map(room => [room.id, h(RoomAvatar, { room, roster, size: 18 }), room.name, view.tasks.filter(task => task.botId === undefined && task.roomId === room.id)]),
  ].filter(([id, , , tasks]) => tasks.length > 0 && (owner === null || id === owner))
  const canCreate = view.available === true || view.scriptAvailable === true
  const addBar = adding ? null : h('div', { className: 'bt-actions' },
    canCreate ? h('button', { type: 'button', className: 'bt-soft bt-soft-sm bt-with-icon', 'data-tour': 'new-task', disabled: readOnly, onClick: () => { if (!readOnly) setAdding(true) } }, h(PlusIcon), t('New task')) : null,
    showAll)
  return [
    ...rabiSections,
    !view.available && !adding ? h(AutomationOff, { key: 'off', view, actions, readOnly, onEnabled: publish, onRetry: retry }) : null,
    adding && canCreate && !readOnly ? h(TaskForm, {
      key: 'form',
      roster,
      actions,
      start: addTarget,
      canPrompt: view.available === true,
      canScript: view.scriptAvailable === true,
      onDone: shown,
      onCancel: closeForm,
    }) : null,
    byChat.length === 0
      ? (!adding ? h('section', { key: 'none', className: 'bt-set-section' },
          h('div', { className: 'bt-la-sec-head' }, h('h3', null, t('Scheduled tasks · {count}', { count: 0 })), addBar),
          h('div', { className: 'bt-set-card' }, h('div', { className: 'bt-set-row' }, h('span', { className: 'bt-set-hint' }, t(rabiSections.length ? 'No DSH tasks yet.' : 'No scheduled tasks yet.'))))) : null)
      : byChat.map(([id, avatar, name, tasks], index) => h('section', { key: id, className: 'bt-set-section' },
          index === 0
            ? h('div', { className: 'bt-la-sec-head' }, h('h3', { className: 'bt-task-head' }, avatar, name), addBar)
            : h('h3', { className: 'bt-task-head' }, avatar, name),
          h('div', { className: 'bt-set-card' }, tasks.map(task => h(TaskRow, { key: task.id, task, actions, roster, canPause: view.canPause === true, onView: publish }))))),
  ]
}

// A Bot's tasks in its settings form, with the way to add one.
export function BotSchedules({ bot, roster, actions }) {
  const view = useSchedules(actions)
  const [enabling, setEnabling] = useState(false)
  const [enableError, setEnableError] = useState('')
  if (view === null && !actions.rabiWorkspace) return null
  const hasAnyService = view?.available === true || view?.scriptAvailable === true || (view?.tasks?.length ?? 0) > 0
  const tasks = hasAnyService ? view.tasks.filter(task => task.botId === bot.id) : []
  const readOnly = Boolean(roster?.readOnly)
  const restartRequired = view !== null && !hasAnyService && view.restartRequired === true
  const pending = view !== null && !hasAnyService && view.pending === true
  const canEnable = view !== null && !hasAnyService && !restartRequired && !pending && view.canEnable === true && typeof actions.scheduleEnable === 'function'
  const lockedDisabled = view !== null && !hasAnyService && !restartRequired && !pending && !canEnable && view.reason === 'disabled'
  const enable = () => {
    if (enabling || !canEnable || readOnly) return
    setEnabling(true)
    setEnableError('')
    void Promise.resolve(actions.scheduleEnable())
      .then((next) => {
        setEnabling(false)
        if (next?.error) setEnableError(hostText(next.error))
        if (next !== undefined) publish(next)
      }, (failure) => {
        setEnabling(false)
        setEnableError(hostText(failure?.message ?? String(failure)))
      })
  }
  return h('section', { className: 'bt-set-section' },
    h('h3', null, t('Scheduled tasks')),
    actions.rabiWorkspace ? h(RabiSchedules, { key: bot.id, bot, actions, roster }) : null,
    view === null ? null : h('div', { className: 'bt-set-card' },
      !hasAnyService
        ? [
            h('div', { key: 'off', className: 'bt-set-row bt-bs-row' },
              h('span', { className: 'bt-set-copy' }, h('span', { className: 'bt-set-hint' },
                pending ? t('Starting scheduled tasks…')
                  : restartRequired ? t('Restart DS Bot for scheduled tasks to take effect.')
                    : canEnable || lockedDisabled ? t('Scheduled tasks are off')
                      : view.reason === 'error' ? t('Scheduled tasks failed to start')
                        : t('Switch on Automation tasks on the Plugins page in Settings.'))),
              pending || restartRequired || lockedDisabled
                ? null
                : canEnable
                  ? h('button', { type: 'button', className: 'bt-send bt-soft-sm', disabled: enabling || readOnly, onClick: enable }, enabling ? t('Turning on…') : t('Turn on scheduled tasks'))
                  : view.reason === 'error'
                    ? h('button', { type: 'button', className: 'bt-soft bt-soft-sm', onClick: () => actions.openSettings('schedules', bot.id) }, t('Scheduled tasks'))
                    : h('button', { type: 'button', className: 'bt-soft bt-soft-sm', onClick: () => actions.openSettings('dsh', 'plugins') }, t('Open Plugins'))),
            enableError ? h('div', { key: 'err', className: 'bt-set-row bt-task-failed', role: 'alert' }, h('span', { className: 'bt-danger bt-set-hint' }, enableError)) : null,
          ]
        : [
            ...tasks.map(task => h(TaskRow, { key: task.id, task, actions, roster, canPause: view.canPause === true, onView: publish })),
            h('button', { key: 'new', type: 'button', className: 'bt-set-row bt-bs-row bt-gs-add', disabled: readOnly, onClick: () => { if (!readOnly) actions.openSettings('schedules', bot.id) } }, h(PlusIcon), t('New task')),
          ]))
}

// The details panel's line: the Bot's next tasks, or how to add one.
export function ScheduleSummary({ bot, actions, roster }) {
  const view = useSchedules(actions)
  const hasAnyService = view?.available === true || view?.scriptAvailable === true || (view?.tasks?.length ?? 0) > 0
  const tasks = hasAnyService ? view.tasks.filter(task => task.botId === bot.id && task.status === 'active') : []
  if (actions.rabiWorkspace) return h(RabiSchedules, { key: bot.id, bot, actions, tasks, roster, summary: true })
  const offLabel = view?.pending ? t('Starting scheduled tasks…')
    : view?.restartRequired ? t('Restart DS Bot for scheduled tasks to take effect.')
      : view?.canEnable || view?.reason === 'disabled' ? t('Scheduled tasks are off')
        : view?.reason === 'error' ? t('Scheduled tasks failed to start')
          : t('Switch on Automation tasks on the Plugins page in Settings.')
  return h('div', null,
    h('div', { className: 'bt-section-title' }, tasks.length === 0 ? t('Scheduled tasks') : t('Scheduled tasks · {count}', { count: tasks.length })),
    tasks.length === 0
      ? h('button', { type: 'button', className: 'bt-more', onClick: () => actions.openSettings('schedules', bot.id) }, view !== null && !hasAnyService ? offLabel : t('No scheduled tasks yet. Add one'))
      : h('div', { className: 'bt-task-list' }, tasks.slice(0, 3).map(task => h('button', { key: task.id, type: 'button', className: 'bt-task-line', onClick: () => actions.openSettings('schedules', `bot:${bot.id}`) },

          task.mode === 'script' ? h(CodeIcon) : h(ClockIcon), h('span', { className: 'bt-task-line-title' }, task.title), h('span', { className: 'bt-task-line-when' }, timingText(task))))))
}

export const SCHEDULE_CSS = `
.bt-task{gap:10px}
.bt-task[data-done]{opacity:.6}
.bt-task[data-busy]{opacity:.4}
.bt-task-title-line{display:flex;align-items:center;flex-wrap:wrap;gap:6px}
.bt-task-title{font-size:13px;line-height:18px;font-weight:500;overflow-wrap:anywhere}
.bt-task-badge{display:inline-flex;align-items:center;gap:4px;padding:1px 6px;border-radius:999px;border:.5px solid var(--bt-line-2);background:var(--bt-hover);color:var(--bt-ink-2);font-size:11px;line-height:15px;font-weight:500;white-space:nowrap}
.bt-task-badge svg{width:11px;height:11px;flex:none}
.bt-task-code{font-family:ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,monospace;font-size:12px;line-height:17px}
.bt-task-script-detail{flex-direction:column;align-items:stretch;gap:6px;padding-top:6px;padding-bottom:10px}
.bt-task-code-preview{margin:0;padding:8px 10px;border-radius:8px;border:.5px solid var(--bt-line);background:var(--bt-hover);color:var(--bt-ink);font-family:ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,monospace;font-size:11.5px;line-height:16px;white-space:pre-wrap;overflow-wrap:anywhere;max-height:180px;overflow:auto;user-select:text}
.bt-task-outcome{padding-top:6px;padding-bottom:8px}
.bt-task-outcome[data-kind=triggered] .bt-set-hint{color:var(--bt-ink)}
.bt-task-prompt{font-size:12px;line-height:16px;color:var(--bt-ink-2);display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.bt-task-prompt[data-open]{display:block;-webkit-line-clamp:unset;overflow:visible;overflow-wrap:anywhere;white-space:pre-wrap}
.bt-task-copy{padding:0;border:0;background:none;font:inherit;text-align:left;cursor:pointer}
.bt-task-next{flex:none;font-size:12px;line-height:16px;color:var(--bt-ink-3);font-variant-numeric:tabular-nums;white-space:nowrap}
.bt-task-next[data-state=overdue]{color:var(--bt-danger)}
.bt-task-remove{display:inline-flex;align-items:center;justify-content:center;min-width:26px;height:26px;color:var(--bt-ink-3)}
.bt-task-remove svg{width:14px;height:14px}
.bt-task-remove[data-confirm]{background:color-mix(in srgb,var(--bt-danger) 10%,transparent);color:var(--bt-danger)}
.bt-task-head{display:flex;align-items:center;gap:6px}
.bt-task-form{animation:bt-q-in .4s cubic-bezier(.22,1,.36,1),bt-veil-in .2s ease-out}
.bt-task-form .bt-bs-input:not(.bt-bs-area){flex:0 1 320px;max-width:58%}
.bt-sel.bt-task-bot{width:auto;min-width:min(220px,58%);max-width:58%}
.bt-task-when{display:flex;align-items:center;flex-wrap:wrap;gap:10px;padding-top:4px}
.bt-task-when .bt-input{width:auto;height:34px}
.bt-task-time{min-width:116px}
.bt-task-count{width:76px!important}
.bt-task-unit{width:auto;height:34px}
.bt-task-every{font-size:13px;color:var(--bt-ink-2)}
.bt-task-days{display:flex;gap:6px}
.bt-task-day{width:32px;height:32px;border-radius:50%;border:.5px solid var(--bt-line-2);background:var(--bt-hover);color:var(--bt-ink-2);font:inherit;font-size:12px;font-weight:500;cursor:pointer;transition:background-color .14s ease,color .14s ease,border-color .14s ease}
.bt-task-day:hover{background:var(--bt-active);color:var(--bt-ink)}
.bt-task-day[aria-pressed=true]{background:var(--bt-user);border-color:var(--bt-user);color:var(--bt-user-ink)}
.bt-task-foot{justify-content:flex-end;gap:8px}
.bt-task-foot .bt-send{height:28px;font-size:12px}
.bt-task-off{align-items:center;gap:8px;padding:28px 20px;text-align:center}
.bt-task-off>*+*{border-top:0}
.bt-task-off-mark{width:44px;height:44px;border-radius:50%;background:var(--bt-hover);display:flex;align-items:center;justify-content:center;color:var(--bt-ink-2)}
.bt-task-off-mark svg{width:20px;height:20px}
.bt-task-off-title{font-size:14px;line-height:20px;font-weight:600}
.bt-task-off .bt-set-hint{max-width:380px}
.bt-task-list{display:flex;flex-direction:column;gap:2px}
.bt-task-line{display:flex;align-items:center;gap:8px;width:100%;min-width:0;padding:6px 8px;border:0;border-radius:8px;background:none;color:var(--bt-ink);font:inherit;font-size:13px;text-align:left;cursor:pointer;transition:background-color .12s ease}
.bt-task-line:hover{background:var(--bt-hover)}
.bt-task-line svg{flex:none;color:var(--bt-ink-3)}
.bt-task-line-title{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.bt-task-line-when{flex:none;font-size:12px;color:var(--bt-ink-3)}
.bt-rabi-task-heading{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px}
.bt-rabi-task-heading .bt-section-title{margin:0}
.bt-rabi-task-row,.bt-rabi-task>.bt-task-line{display:grid;grid-template-columns:16px minmax(0,1fr) auto;align-items:start;gap:8px}
.bt-rabi-task>.bt-task-line{box-sizing:border-box}
.bt-rabi-task-row>svg,.bt-rabi-task>.bt-task-line>svg{width:16px;height:16px;margin-top:6px}
.bt-rabi-task-actions{display:flex;align-items:center;justify-content:flex-end;flex-wrap:wrap;gap:6px;min-width:0;max-width:100%}
.bt-rabi-task button.bt-rabi-task-delete{height:auto;min-height:28px;min-width:0;max-width:100%;white-space:normal;overflow-wrap:anywhere}
.bt-rabi-task-main{min-width:0}
.bt-rabi-task button.bt-rabi-task-copy{display:flex;width:100%;min-width:0;height:auto;min-height:36px;flex-direction:column;align-items:flex-start;text-align:left;white-space:normal;padding-block:4px}
.bt-rabi-task-copy:disabled{opacity:1}
.bt-rabi-task-copy .bt-set-hint{font-size:12px;overflow-wrap:anywhere}
.bt-rabi-task-status{display:inline-block;max-width:100%;vertical-align:top}
.bt-rabi-task button.bt-rabi-task-retry{padding-inline:14px}
.bt-rabi-task-form{display:flex;flex-direction:column;gap:12px}
.bt-rabi-task-field{display:flex;flex-direction:column;gap:6px;min-width:0;font-size:13px}
.bt-rabi-task-kinds,.bt-rabi-task-enabled{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}
.bt-rabi-task-dialog{width:min(480px,100%);max-height:100%}
.bt-rabi-task-content{min-height:0;overflow-y:auto;overscroll-behavior:contain}
.bt-rabi-pending{display:flex;flex-direction:column;gap:6px;padding:8px;font-size:13px}
@media (prefers-reduced-motion:reduce){.bt-task-form{animation:none}}
@container (max-width:440px){
  .bt-rabi-task-row>.bt-rabi-task-actions{grid-column:2/-1;justify-content:flex-start}
  .bt-task-form .bt-bs-input:not(.bt-bs-area){flex:none;width:100%;min-width:0;max-width:100%}
  .bt-sel.bt-task-bot{min-width:0;max-width:100%;width:100%}
}
@media (max-width:768px){
  .bt-task-form .bt-bs-input:not(.bt-bs-area){flex:none;width:100%;min-width:0;max-width:100%}
  .bt-sel.bt-task-bot{min-width:0;max-width:100%;width:100%}
}
/* Phone-width viewports: the form's fixed minimums would overflow; let the
   fields wrap and share the row. */
@media (max-width:640px){
  .bt-task-time{min-width:0;flex:1 1 110px}
  .bt-task-count{width:auto!important;flex:1 1 72px}
}
`
