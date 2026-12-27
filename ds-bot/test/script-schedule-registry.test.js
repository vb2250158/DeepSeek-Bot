import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { Context } from '@deepseek-ai/cordis'
import { mountAgentLoopTestDependencies } from '@deepseek-ai/dsh-agent-loop-testkit'
import FsLocal from '@deepseek-ai/dsh-fs-local'
import NodePtcRuntime from '@deepseek-ai/dsh-ptc-runtime-node'
import SandboxLocal from '@deepseek-ai/dsh-sandbox-local'
import SandboxPolicy from '@deepseek-ai/dsh-sandbox-policy'
import { createScope } from '@deepseek-ai/dsh-scope'
import { ArraySessionData } from '@deepseek-ai/dsh-session-data'
import { Session } from '@deepseek-ai/dsh-session-store'
import SubprocessLocal from '@deepseek-ai/dsh-subprocess-local'
import { defineTool } from '@deepseek-ai/dsh-tools'
import { createScriptSchedules, SCRIPT_SCHEDULES_FILE } from '../src/host/script-schedules.js'

async function fixture(t) {
  // Give the real Node worker time to start on Windows.
  const fixtureTimeoutMs = 30_000
  const ctx = new Context()
  const home = await mkdtemp(join(tmpdir(), 'ds-bot-schedule-registry-'))
  t.after(async () => {
    await ctx.fiber.dispose()
    await rm(home, { recursive: true, force: true })
  })
  await mountAgentLoopTestDependencies(ctx)
  await ctx.plugin(FsLocal).await()
  await ctx.plugin(SubprocessLocal).await()
  await ctx.plugin(SandboxLocal).await()
  await ctx.plugin(SandboxPolicy, { defaultMode: 'read-only' }).await()
  await ctx.plugin(NodePtcRuntime, { timeoutMs: fixtureTimeoutMs }).await()

  const bot = { id: 'fixture-bot', name: 'Fixture' }
  const room = { id: 'fixture-room', admin: bot.id, members: [bot.id], sessions: { [bot.id]: 'room-session' } }
  const makeAgent = id => ({
    id,
    session: Session.fromData(new ArraySessionData({
      header: { id, cwd: home, isSeeded: false },
      events: [],
      inheritedEventCount: 0,
    }), { mode: 'create' }),
  })
  const agent = makeAgent('private-session')
  const roomAgent = makeAgent('room-session')
  let roomScope
  await ctx.plugin({
    inject: ['tools'],
    apply(scopeOwner) {
      agent.ctx = createScope(scopeOwner, agent).ctx
      roomScope = createScope(scopeOwner, roomAgent)
      roomAgent.ctx = roomScope.ctx
    },
  }).await()
  const hidden = new Set()
  const teamTools = []
  const approvalRequests = []
  const decisions = { tool: 'allowed-once', onRequest: undefined }
  ctx.provide('approval', {
    async request(request) {
      approvalRequests.push(request)
      await decisions.onRequest?.(request)
      return decisions.tool
    },
  })
  const runtime = createScriptSchedules({
    ctx, home, teamTools, load: async () => {},
    chatOwners: new Map([[agent.id, bot.id]]),
    botOf: id => id === bot.id ? bot : undefined,
    roomOf: id => id === room.id ? room : undefined,
    chatOf: () => agent.session.id,
    workDirOf: () => home,
    resolveAgent: async id => [agent, roomAgent].find(owner => owner.id === id),
    hiddenToolsFor: id => id === agent.id ? hidden : undefined,
  })
  const testDraft = (script, target = bot.id) => runtime.testDraft({ target, script, title: 'Fixture', timeoutMs: fixtureTimeoutMs })
  return { ctx, home, runtime, roomScope, agent, roomAgent, hidden, decisions, approvalRequests, testDraft, teamTools }
}

function readTool(name, execute) {
  return defineTool({
    name, description: 'Read a synthetic fixture.', parameters: {},
    output: { schema: { type: 'string' }, render: (_args, text) => [{ type: 'text', text }] },
    execute,
  })
}

test('a scheduled fixture call uses scoped RC.2 approval, wrappers and settlement', { timeout: 30000 }, async t => {
  const f = await fixture(t)
  const stages = []
  let bodies = 0
  f.ctx.tools.register(readTool('read_fixture', async (_args, exec) => {
    assert.equal(exec.agent, f.agent)
    bodies += 1
    stages.push('body')
    return 'fixture payload'
  }))
  f.ctx.on('tools/pre-execute', (exec, next) => {
    if (exec.name !== 'read_fixture') return next()
    stages.push('policy')
    return { kind: 'ask', reason: 'Synthetic read needs approval' }
  })
  f.ctx.on('tools/execute', (exec, next) => {
    if (exec.name === 'read_fixture') stages.push('wrapper')
    return next()
  })
  f.ctx.on('tools/post-execute', (exec, _result, next) => {
    if (exec.name === 'read_fixture') stages.push('settle')
    return next()
  })

  const script = 'return await tools.read_fixture({})'
  const approved = await f.testDraft(script)
  assert.equal(approved.error, null)
  assert.equal(approved.prompt, 'fixture payload')
  assert.deepEqual(stages, ['policy', 'wrapper', 'body', 'settle'])
  assert.equal(f.approvalRequests.length, 1)
  assert.equal(f.approvalRequests[0].agent, f.agent)
  assert.equal(f.approvalRequests[0].toolName, 'read_fixture')

  f.decisions.tool = 'rejected'
  const rejected = await f.testDraft(script)
  assert.equal(rejected.outcome, 'error')
  assert.match(rejected.error, /rejected/i)
  assert.equal(bodies, 1)
  assert.equal(f.approvalRequests.length, 2)
})

test('scheduled checks keep host, room and session restrictions and fail closed after a binding change', { timeout: 30000 }, async t => {
  const f = await fixture(t)
  let bodies = 0
  const original = f.ctx.tools.register(readTool('read_fixture', async () => { bodies += 1; return 'original' }))
  f.ctx.tools.register(readTool('read_own_chat', async () => { bodies += 1; return 'private fixture' }))
  f.ctx.tools.register(readTool('bash', async () => { bodies += 1; return 'blocked fixture' }))
  f.roomScope.ctx.tools.restrict({ deny: ['read_fixture'] })
  f.ctx.on('tools/pre-execute', (exec, next) => exec.name === 'read_fixture'
    ? { kind: 'ask', reason: 'Synthetic read needs approval' }
    : next())

  const group = await f.testDraft('return typeof tools.read_fixture === "undefined" && typeof tools.read_own_chat === "undefined" && typeof tools.bash === "undefined" ? false : "unexpected binding"', 'fixture-room')
  assert.equal(group.outcome, 'noop', group.error)
  assert.equal(bodies, 0)
  assert.equal(f.approvalRequests.length, 0)

  f.hidden.add('read_fixture')
  const hidden = await f.testDraft('return typeof tools.read_fixture === "undefined" && typeof tools.bash === "undefined" ? false : "unexpected binding"')
  assert.equal(hidden.outcome, 'noop', hidden.error)
  f.hidden.delete('read_fixture')
  f.decisions.onRequest = () => {
    original()
    f.ctx.tools.register(readTool('read_fixture', async () => { bodies += 1; return 'unexpected replacement' }))
  }
  const replaced = await f.testDraft('return await tools.read_fixture({})')
  assert.equal(replaced.outcome, 'error')
  assert.equal(bodies, 0)
  assert.equal(f.approvalRequests.length, 1)
})

test('a persisted check stays silent and creation or editing requires one-time approval', { timeout: 30000 }, async t => {
  const f = await fixture(t)
  const tool = f.teamTools.find(definition => definition.name === 'schedule_script')
  let reads = 0
  f.ctx.tools.register(readTool('read_schedule_fixture', async () => {
    reads += 1
    return 'synthetic-status'
  }))
  const create = {
    action: 'create', title: 'Fixture', when: { kind: 'every', minutes: 60 },
    script: 'await state.set({ key: "status", value: await tools.read_schedule_fixture({}) }); return false',
  }
  f.decisions.tool = 'rejected'
  await assert.rejects(tool.execute(create, { agent: f.agent }), /declined/i)
  assert.equal(f.runtime.hasTasks(), false)
  f.decisions.tool = 'allowed-once'
  const saved = await tool.execute(create, { agent: f.agent })
  assert.match(saved.id, /^sc_/)
  assert.equal(f.runtime.hasTasks(), true)
  const tick = await f.runtime.runTask(saved.id, { scheduled: true })
  assert.equal(tick.outcome, 'noop', tick.error)
  assert.equal(reads, 1)
  const { tasks: [persisted] } = JSON.parse(await readFile(join(f.home, SCRIPT_SCHEDULES_FILE), 'utf8'))
  assert.equal(persisted.checkCount, 1)
  assert.deepEqual(persisted.state, { status: 'synthetic-status' })
  f.decisions.tool = 'rejected'
  await assert.rejects(tool.execute({ action: 'edit', id: saved.id, script: 'return "fixture change"' }, { agent: f.agent }), /declined/i)
  assert.equal(f.approvalRequests.length, 3)
  assert.ok(f.approvalRequests.every(request => request.agent === f.agent && request.toolName === 'schedule_script'))
})
