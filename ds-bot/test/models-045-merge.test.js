import assert from 'node:assert/strict'
import { test } from 'node:test'
import { install } from '../src/host/models.js'

function fixture(provider = 'local-synthetic') {
  const selected = [], defaults = [], probes = []
  const rt = {
    state: { bots: { b1: { id: 'b1', model: provider + '/model' } } },
    save: async () => {}, warn: () => {},
    ctx: {
      get: name => name === 'agentDefaultModel' ? {
        currentSelection: () => ({ provider: 'ordinary', model: 'default' }),
        saveSelection: value => { defaults.push(value); throw new Error('global default must not be changed') },
      } : undefined,
      llm: {
        listProviders: () => [{ id: provider }],
        listModels: async () => [{ id: 'model' }],
        resolveModelInfo: async (...args) => { probes.push(args); return { reasoning: { efforts: [{ id: 'high' }] } } },
      },
      sessionController: {
        selectModel: async () => { throw new Error('must use session-only Core selection') },
        selectSessionModel: async value => { selected.push(value); return { selected: value } },
      },
    },
    isLocalAgentRef: ref => ref.startsWith('local-'),
  }
  install(rt)
  return { rt, selected, defaults, probes }
}

test('a no-local-reasoning listing bypasses and never poisons the full model cache', async () => {
  const {rt, probes} = fixture()
  const full = await rt.catalog()
  assert.equal(full[0].reasoning.efforts[0].id, 'high')
  assert.equal(probes.length, 1)
  const preview = await rt.catalog({localReasoning:false})
  assert.equal(preview[0].reasoning, undefined)
  assert.equal(probes.length, 1)
  assert.equal((await rt.catalog())[0].reasoning.efforts[0].id, 'high')
  assert.equal(probes.length, 1)
})

test('a failed provider remains unknown to desiredModel after a workspace preview', async () => {
  const {rt} = fixture('workbuddy')
  rt.ctx.llm.listModels = async () => { throw new Error('synthetic transient provider listing failure') }
  await rt.catalog({localReasoning:false})
  assert.equal(await rt.desiredModel({model:'workbuddy/model'}), 'workbuddy/model')
})

test('workspace validation wraps the session-only selector and releases after corruption', async () => {
  const {rt, selected, defaults} = fixture()
  let active = false
  const scoped = [{id:'model', reasoning:{efforts:[{id:'high'}]}}]
  rt.localAgentWorkspaceModels = (_provider, _model, cwd) => { assert.equal(cwd, '/synthetic/workspace'); return Promise.resolve(scoped) }
  rt.withLocalAgentWorkspaceModels = async (_provider, listing, run) => {
    assert.deepEqual(await listing, scoped);active=true
    try { return await run() } finally { active=false }
  }
  const original = rt.ctx.sessionController.selectSessionModel
  rt.ctx.sessionController.selectSessionModel = async request => { assert.equal(active,true);return original(request) }
  await rt.selectSessionModel('new-session',{provider:'local-synthetic',model:'model',reasoningEffort:'high'},{force:true,modelScope:{cwd:'/synthetic/workspace'}})
  assert.equal(active,false);assert.equal(selected.length,1);assert.equal(defaults.length,0)
  const failure = new Error('synthetic corrupt Session')
  const decorated = new Error('decorated synthetic Session')
  rt.ctx.sessionController.selectSessionModel = async () => { assert.equal(active,true);throw failure }
  rt.isCorruptSessionError = error => error === failure
  rt.decorateCorruptSessionError = async (id,error) => { assert.equal(id,'broken');assert.equal(error,failure);return decorated }
  await assert.rejects(rt.selectSessionModel('broken',{provider:'local-synthetic',model:'model'},{force:true,modelScope:{cwd:'/synthetic/workspace'}}), error=>error===decorated)
  assert.equal(active,false);assert.equal(rt.state.sessionModelSelections.broken,undefined)
})

test('a newly created WorkBuddy Session selects its remote provider without local CLI scope or default writes', async () => {
  const {rt,selected,defaults} = fixture('workbuddy')
  rt.localAgentWorkspaceModels = () => undefined
  rt.withLocalAgentWorkspaceModels = () => { throw new Error('remote provider must not enter CLI scope') }
  await rt.selectSessionModel('synthetic-created-session',{provider:'workbuddy',model:'model'},{force:true,modelScope:{cwd:'/synthetic/workspace'}})
  assert.equal(selected.length,1);assert.equal(selected[0].sessionId,'synthetic-created-session')
  assert.equal(selected[0].provider,'workbuddy');assert.equal(defaults.length,0)
  assert.equal(rt.state.sessionModelSelections['synthetic-created-session'].requested.provider,'workbuddy')
})

test('real Core create then session-only selection keeps a synthetic WorkBuddy route and the profile default', async (t) => {
  const { join } = await import('node:path')
  const { pathToFileURL } = await import('node:url')
  const core = process.env.DSH_HARNESS
  assert.ok(core, 'the test runner must bind the declared Core')
  const { SessionCommandController } = await import(pathToFileURL(join(core, 'packages/api/session-controller/lib/types/commands.js')).href)
  const {rt, defaults} = fixture('workbuddy')
  rt.ctx.effect = (setup) => { t.after(setup()) }
  const created = [], recorded = [], validated = []
  const agent = { id:'synthetic-workbuddy-created',session:{seq:1},model:{select:value=>recorded.push(value)} }
  rt.ctx.workspaceRegistry = { archivedSessionIds:[] }
  rt.ctx.llm.isModelInCatalog = async (provider,model) => provider==='workbuddy' && model==='model'
  rt.ctx.llm.resolveCallConfig = async selected => { validated.push(selected);return selected }
  const owner = {
    createSession:async request=>{created.push(request);return {agent}},
    resolveAgent:async id=>{assert.equal(id,agent.id);return {agent}},
    serializeImageAdmission:async (_agent,run)=>run(),
  }
  const commands = new SessionCommandController(rt.ctx,owner,'/synthetic/workbuddy')
  rt.ctx.sessionController = commands
  // RC4 selectModel also changes the profile default. Session-only selection resolves the created Agent.
  rt.resolveAgent = async id => (await owner.resolveAgent(id)).agent
  const result = await commands.create({cwd:'/synthetic/workbuddy'})
  assert.equal(created[0].cwd,'/synthetic/workbuddy')
  assert.equal(result.sessionId,agent.id)
  await rt.selectSessionModel(result.sessionId,{provider:'workbuddy',model:'model'},{force:true})
  assert.deepEqual(recorded,[{provider:'workbuddy',model:'model'}])
  assert.deepEqual(validated,recorded)
  assert.equal(defaults.length,0)
  assert.deepEqual(rt.ctx.get('agentDefaultModel').currentSelection(),{provider:'ordinary',model:'default'})
})
